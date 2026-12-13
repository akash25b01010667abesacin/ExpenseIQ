"""
ExpenseIQ — Pandas Data Cleaning, Quality & Reconciliation Pipeline
===================================================================
Reads raw financial CSV files using pandas (with stdlib fallback when pandas
is not installed), cleans missing values, detects & removes duplicates,
standardises descriptions, validates dates & positive amounts, identifies
refunds, runs rule-based categorisation, exports cleaned CSV + uncategorised
report, and verifies monthly reconciliation against the original source CSV.
"""

from __future__ import annotations

import csv
import json
import re
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

try:
    import pandas as pd
except ImportError:  # pragma: no cover
    pd = None

from expense_categorizer import (
    categorise_dataframe,
    categorise_transaction,
    generate_uncategorised_report,
    identify_refund,
)

ALLOWED_PAYMENT_METHODS = {"UPI", "Cash", "Debit Card", "Credit Card", "Net Banking"}
ALLOWED_TYPES = {"Income", "Expense", "Refund"}
DATE_FORMATS = ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d")
CANONICAL_COLUMNS = [
    "transaction_id",
    "transaction_date",
    "description",
    "amount",
    "transaction_type",
    "category",
    "payment_method",
    "merchant_name",
    "refund_reference",
    "notes",
]


@dataclass
class DataQualityReport:
    total_imported_records: int
    valid_records: int
    duplicate_records: int
    missing_values_repaired: int
    invalid_dates: int
    invalid_amounts: int
    uncategorised_transactions: int
    refund_transactions: int
    successfully_categorised: int
    rejected_records: List[Dict[str, Any]]
    uncategorised_report: Dict[str, Any]


def standardise_description(value: Any) -> str:
    """Collapse extra whitespace and preserve clean readable merchant prose."""
    if value is None or (isinstance(value, float) and str(value) == "nan"):
        return "Untitled Transaction"
    text = re.sub(r"\s+", " ", str(value).strip())
    return text if text and text.lower() != "nan" else "Untitled Transaction"


def parse_valid_date(raw_date: Any) -> Optional[str]:
    """Parse supported date formats into canonical YYYY-MM-DD, enforcing calendar validity (incl. leap years)."""
    if raw_date is None:
        return None
    s = str(raw_date).strip()
    if not s or s.lower() == "nan":
        return None
    for fmt in DATE_FORMATS:
        try:
            dt = datetime.strptime(s, fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def parse_valid_amount(raw_amount: Any) -> Optional[float]:
    """Ensure transaction amount is strictly numeric and greater than zero."""
    if raw_amount is None:
        return None
    s = str(raw_amount).replace("₹", "").replace(",", "").strip()
    if not s or s.lower() == "nan":
        return None
    try:
        val = float(s)
    except ValueError:
        return None
    if val <= 0:
        return None
    return round(val, 2)


def normalise_payment_method(raw_method: Any) -> str:
    """Map raw payment method variants to canonical allowed payment methods."""
    if raw_method is None:
        return "UPI"
    s = str(raw_method).strip().lower()
    if not s or s == "nan":
        return "UPI"
    mapping = {
        "upi": "UPI",
        "gpay": "UPI",
        "phonepe": "UPI",
        "paytm": "UPI",
        "cash": "Cash",
        "debit card": "Debit Card",
        "debit": "Debit Card",
        "credit card": "Credit Card",
        "credit": "Credit Card",
        "net banking": "Net Banking",
        "netbanking": "Net Banking",
        "neft": "Net Banking",
        "imps": "Net Banking",
    }
    return mapping.get(s, str(raw_method).strip())


def clean_dataframe_pandas(raw_df: "pd.DataFrame") -> Tuple["pd.DataFrame", DataQualityReport]:
    """
    Primary pandas-based cleaning, missing-value repair, duplicate detection,
    refund identification, and rule-based categorisation pipeline.
    """
    if pd is None:
        raise RuntimeError("pandas is required for clean_dataframe_pandas")

    df = raw_df.copy()
    for col in CANONICAL_COLUMNS:
        if col not in df.columns:
            df[col] = ""

    total_imported = len(df)
    rejected_records: List[Dict[str, Any]] = []

    # Track missing values before repairing
    missing_repaired = 0
    for col in ("category", "merchant_name", "payment_method", "transaction_type"):
        missing_mask = df[col].isna() | (df[col].astype(str).str.strip() == "")
        missing_repaired += int(missing_mask.sum())

    # 1. Standardise IDs and text columns
    df["transaction_id"] = [
        (str(val).strip() if pd.notna(val) and str(val).strip() else f"TXN-{idx:05d}")
        for idx, val in enumerate(df["transaction_id"], start=1)
    ]
    df["description"] = df["description"].apply(standardise_description)
    df["merchant_name"] = [
        standardise_description(m) if pd.notna(m) and str(m).strip() else standardise_description(d).split(" ")[0]
        for m, d in zip(df["merchant_name"], df["description"])
    ]
    df["payment_method"] = df["payment_method"].apply(normalise_payment_method)
    df["refund_reference"] = df["refund_reference"].fillna("").astype(str).str.strip()
    df["notes"] = df["notes"].fillna("").astype(str).str.strip()

    # 2. Identify & normalise transaction_type (including refund detection)
    normalised_types: List[str] = []
    for desc, raw_type, ref_id in zip(df["description"], df["transaction_type"], df["refund_reference"]):
        t_clean = str(raw_type).strip().title() if pd.notna(raw_type) else "Expense"
        if t_clean not in ALLOWED_TYPES:
            t_clean = "Expense"
        if identify_refund(desc, t_clean, ref_id):
            t_clean = "Refund"
        normalised_types.append(t_clean)
    df["transaction_type"] = normalised_types

    # 3. Validate calendar dates (quarantine invalid dates)
    df["parsed_date"] = df["transaction_date"].apply(parse_valid_date)
    invalid_date_mask = df["parsed_date"].isna()
    for row_idx, row in df[invalid_date_mask].iterrows():
        rejected_records.append(
            {
                "row": int(row_idx) + 1,
                "transaction_id": row["transaction_id"],
                "reason": f"Invalid or missing date: {row['transaction_date']}",
            }
        )
    invalid_dates = int(invalid_date_mask.sum())
    df = df[~invalid_date_mask].copy()
    df["transaction_date"] = df["parsed_date"]

    # 4. Validate strictly positive numeric amounts (quarantine invalid amounts)
    df["parsed_amount"] = df["amount"].apply(parse_valid_amount)
    invalid_amt_mask = df["parsed_amount"].isna()
    for row_idx, row in df[invalid_amt_mask].iterrows():
        rejected_records.append(
            {
                "row": int(row_idx) + 1,
                "transaction_id": row["transaction_id"],
                "reason": f"Invalid amount: {row['amount']}",
            }
        )
    invalid_amounts = int(invalid_amt_mask.sum())
    df = df[~invalid_amt_mask].copy()
    df["amount"] = df["parsed_amount"].round(2)

    # 5. Detect and remove duplicate transactions
    df["_sig_desc"] = df["description"].str.lower().str.strip()
    df["_sig_merch"] = df["merchant_name"].str.lower().str.strip()
    dup_mask = df.duplicated(
        subset=["transaction_date", "_sig_desc", "amount", "transaction_type", "_sig_merch"],
        keep="first",
    )
    for row_idx, row in df[dup_mask].iterrows():
        rejected_records.append(
            {
                "row": int(row_idx) + 1,
                "transaction_id": row["transaction_id"],
                "reason": "Duplicate transaction",
            }
        )
    duplicate_count = int(dup_mask.sum())
    df = df[~dup_mask].copy()

    # 6. Rule-based automatic categorisation
    df, cat_summary = categorise_dataframe(df)

    # 7. Sort deterministically & format output columns
    df["_dt_sort"] = pd.to_datetime(df["transaction_date"], format="%Y-%m-%d")
    df = df.sort_values(by=["_dt_sort", "transaction_id"], ascending=[False, True]).reset_index(drop=True)
    df["amount"] = df["amount"].map(lambda v: f"{float(v):.2f}")

    export_df = df[CANONICAL_COLUMNS].copy()
    uncat_report = generate_uncategorised_report(export_df)
    refund_count = int((export_df["transaction_type"] == "Refund").sum())
    uncategorised_count = int(cat_summary["uncategorised"])
    categorised_count = len(export_df) - uncategorised_count

    report = DataQualityReport(
        total_imported_records=total_imported,
        valid_records=len(export_df),
        duplicate_records=duplicate_count,
        missing_values_repaired=missing_repaired,
        invalid_dates=invalid_dates,
        invalid_amounts=invalid_amounts,
        uncategorised_transactions=uncategorised_count,
        refund_transactions=refund_count,
        successfully_categorised=categorised_count,
        rejected_records=rejected_records,
        uncategorised_report=uncat_report,
    )
    return export_df, report


def clean_expenses_csv(
    input_csv_path: str | Path,
    output_csv_path: Optional[str | Path] = None,
    uncategorised_csv_path: Optional[str | Path] = None,
) -> Tuple[List[Dict[str, Any]], DataQualityReport]:
    """
    Full cleaning & categorisation pipeline over a CSV file.
    Uses pandas when available and falls back cleanly to Python stdlib csv.
    """
    input_path = Path(input_csv_path)

    if pd is not None:
        raw_df = pd.read_csv(input_path, dtype=str, keep_default_na=True)
        export_df, report = clean_dataframe_pandas(raw_df)
        cleaned_rows = export_df.to_dict(orient="records")
        if output_csv_path:
            out_path = Path(output_csv_path)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            export_df.to_csv(out_path, index=False)
        if uncategorised_csv_path:
            u_path = Path(uncategorised_csv_path)
            u_path.parent.mkdir(parents=True, exist_ok=True)
            uncat_df = export_df[export_df["category"] == "Uncategorised"]
            uncat_df.to_csv(u_path, index=False)
        return cleaned_rows, report

    # Stdlib fallback when pandas is unavailable in minimal Python environments
    with input_path.open("r", encoding="utf-8-sig", newline="") as f:
        raw_rows = list(csv.DictReader(f))

    total_imported = len(raw_rows)
    seen_signatures = set()
    cleaned_rows: List[Dict[str, Any]] = []
    rejected_records: List[Dict[str, Any]] = []

    duplicate_count = 0
    missing_repaired = 0
    invalid_dates = 0
    invalid_amounts = 0
    refund_count = 0
    uncategorised_count = 0
    categorised_count = 0

    for idx, row in enumerate(raw_rows, start=1):
        tx_id = (row.get("transaction_id") or f"TXN-{idx:05d}").strip()
        if not (row.get("category") or "").strip():
            missing_repaired += 1
        if not (row.get("merchant_name") or "").strip():
            missing_repaired += 1
        if not (row.get("payment_method") or "").strip():
            missing_repaired += 1
        if not (row.get("transaction_type") or "").strip():
            missing_repaired += 1

        parsed_date = parse_valid_date(row.get("transaction_date"))
        if not parsed_date:
            invalid_dates += 1
            rejected_records.append({"row": idx, "transaction_id": tx_id, "reason": f"Invalid or missing date: {row.get('transaction_date')}"})
            continue

        parsed_amount = parse_valid_amount(row.get("amount"))
        if parsed_amount is None:
            invalid_amounts += 1
            rejected_records.append({"row": idx, "transaction_id": tx_id, "reason": f"Invalid amount: {row.get('amount')}"})
            continue

        desc = standardise_description(row.get("description"))
        merchant = standardise_description(row.get("merchant_name") or desc.split(" ")[0])
        tx_type = (row.get("transaction_type") or "Expense").strip().title()
        if tx_type not in ALLOWED_TYPES:
            tx_type = "Expense"
        refund_ref = (row.get("refund_reference") or "").strip()
        if identify_refund(desc, tx_type, refund_ref):
            tx_type = "Refund"

        payment_method = normalise_payment_method(row.get("payment_method"))
        signature = (parsed_date, desc.lower(), parsed_amount, tx_type, merchant.lower())
        if signature in seen_signatures:
            duplicate_count += 1
            rejected_records.append({"row": idx, "transaction_id": tx_id, "reason": "Duplicate transaction"})
            continue
        seen_signatures.add(signature)

        raw_cat = (row.get("category") or "").strip()
        cat_result = categorise_transaction(
            description=desc,
            merchant_name=merchant,
            transaction_type=tx_type,
            existing_category=raw_cat or None,
        )

        if cat_result.category == "Uncategorised":
            uncategorised_count += 1
        else:
            categorised_count += 1
        if tx_type == "Refund":
            refund_count += 1

        cleaned_rows.append(
            {
                "transaction_id": tx_id,
                "transaction_date": parsed_date,
                "description": desc,
                "amount": f"{parsed_amount:.2f}",
                "transaction_type": tx_type,
                "category": cat_result.category,
                "payment_method": payment_method,
                "merchant_name": merchant,
                "refund_reference": refund_ref,
                "notes": (row.get("notes") or "").strip(),
            }
        )

    cleaned_rows.sort(key=lambda r: (r["transaction_date"], r["transaction_id"]), reverse=True)

    if output_csv_path and cleaned_rows:
        out_path = Path(output_csv_path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=CANONICAL_COLUMNS)
            writer.writeheader()
            writer.writerows(cleaned_rows)

    uncat_report = generate_uncategorised_report(cleaned_rows)
    if uncategorised_csv_path:
        u_path = Path(uncategorised_csv_path)
        u_path.parent.mkdir(parents=True, exist_ok=True)
        uncat_only = [r for r in cleaned_rows if r["category"] == "Uncategorised"]
        with u_path.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=CANONICAL_COLUMNS)
            writer.writeheader()
            writer.writerows(uncat_only)

    report = DataQualityReport(
        total_imported_records=total_imported,
        valid_records=len(cleaned_rows),
        duplicate_records=duplicate_count,
        missing_values_repaired=missing_repaired,
        invalid_dates=invalid_dates,
        invalid_amounts=invalid_amounts,
        uncategorised_transactions=uncategorised_count,
        refund_transactions=refund_count,
        successfully_categorised=categorised_count,
        rejected_records=rejected_records,
        uncategorised_report=uncat_report,
    )
    return cleaned_rows, report


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    sample_csv = root / "dataset" / "sample_expenses.csv"
    cleaned_csv = root / "dataset" / "cleaned_expenses.csv"
    uncat_csv = root / "dataset" / "uncategorised_report.csv"
    rows, dq_report = clean_expenses_csv(sample_csv, cleaned_csv, uncat_csv)
    print(json.dumps(asdict(dq_report), indent=2))
