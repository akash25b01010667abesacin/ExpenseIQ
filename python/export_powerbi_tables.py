"""
ExpenseIQ — Power BI Star-Schema Table Exporter
================================================
Generates clean, Power BI Desktop-ready star-schema CSV files from
dataset/cleaned_expenses.csv inside powerbi/data/:
  - dim_date.csv
  - dim_category.csv
  - fact_transactions.csv
  - fact_monthly_budget.csv
  - fact_budget_alerts.csv

All financial numbers follow the canonical rules in python/data_validation.py
and database/budget_procedures.sql so Power BI DAX visuals match Oracle SQL
and cleaned CSV totals 100%.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from typing import Dict, List

try:
    from python.data_validation import compute_monthly_summary, parse_iso_date
except ImportError:
    from data_validation import compute_monthly_summary, parse_iso_date  # type: ignore

ROOT_DIR = Path(__file__).resolve().parent.parent
CLEANED_CSV = ROOT_DIR / "dataset" / "cleaned_expenses.csv"
POWERBI_DATA_DIR = ROOT_DIR / "powerbi" / "data"

CATEGORIES_SEED = [
    (1, "Food", "Expense", "Dining, delivery apps, groceries and provisions"),
    (2, "Travel", "Expense", "Cabs, metro, fuel, train and air travel"),
    (3, "Shopping", "Expense", "Online retail, apparel, electronics and home goods"),
    (4, "Entertainment", "Expense", "Streaming subscriptions, movies and events"),
    (5, "Bills", "Expense", "Electricity, water, gas, broadband and mobile recharges"),
    (6, "Healthcare", "Expense", "Pharmacy, diagnostics and medical consultations"),
    (7, "Education", "Expense", "Tuition, courses, books and certifications"),
    (8, "Uncategorised", "Expense", "Pending manual classification"),
    (9, "Salary", "Income", "Monthly primary employment payroll"),
    (10, "Freelance", "Income", "Consulting and independent project payouts"),
]

DEFAULT_MONTHLY_BUDGETS: Dict[str, float] = {
    "Food": 15000.00,
    "Travel": 10000.00,
    "Shopping": 8500.00,
    "Entertainment": 5000.00,
    "Bills": 11000.00,
    "Healthcare": 6500.00,
    "Education": 6000.00,
}


def classify_amount_bucket(amount: float, tx_type: str) -> str:
    if tx_type != "Expense":
        return tx_type
    if amount <= 500:
        return "₹0 – ₹500"
    if amount <= 1500:
        return "₹501 – ₹1,500"
    if amount <= 3000:
        return "₹1,501 – ₹3,000"
    return "₹3,000+"


def export_powerbi_star_schema(
    cleaned_csv_path: str | Path = CLEANED_CSV,
    output_dir: str | Path = POWERBI_DATA_DIR,
) -> Dict[str, int]:
    cleaned_path = Path(cleaned_csv_path)
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    with cleaned_path.open("r", encoding="utf-8", newline="") as f:
        rows: List[Dict[str, str]] = list(csv.DictReader(f))

    if not rows:
        raise ValueError(f"No rows found in {cleaned_path}")

    category_id_map = {name: cid for cid, name, _, _ in CATEGORIES_SEED}

    # 1. dim_category.csv
    dim_category_path = out_dir / "dim_category.csv"
    with dim_category_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["category_id", "category_name", "category_type", "description"])
        for cid, name, ctype, desc in CATEGORIES_SEED:
            writer.writerow([cid, name, ctype, desc])

    # Determine full date span and distinct active YYYY-MM periods
    parsed_dates = [parse_iso_date(r["transaction_date"]) for r in rows]
    min_date = date(min(parsed_dates).year, min(parsed_dates).month, 1)
    max_raw = max(parsed_dates)
    if max_raw.month == 12:
        max_date = date(max_raw.year, 12, 31)
    else:
        max_date = date(max_raw.year, max_raw.month + 1, 1) - timedelta(days=1)

    # 2. dim_date.csv (continuous daily calendar for DAX DATEADD time intelligence)
    dim_date_path = out_dir / "dim_date.csv"
    date_count = 0
    with dim_date_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "Date",
                "Year",
                "Quarter",
                "QuarterNumber",
                "MonthNumber",
                "MonthName",
                "MonthFull",
                "YearMonth",
                "YearMonthSort",
                "Day",
                "DayOfWeek",
                "IsWeekend",
            ]
        )
        cur = min_date
        while cur <= max_date:
            q_num = ((cur.month - 1) // 3) + 1
            writer.writerow(
                [
                    cur.isoformat(),
                    cur.year,
                    f"Q{q_num}",
                    q_num,
                    cur.month,
                    cur.strftime("%b"),
                    cur.strftime("%B"),
                    cur.strftime("%Y-%m"),
                    cur.year * 100 + cur.month,
                    cur.day,
                    cur.strftime("%a"),
                    "Yes" if cur.weekday() >= 5 else "No",
                ]
            )
            cur += timedelta(days=1)
            date_count += 1

    # 3. fact_transactions.csv
    fact_tx_path = out_dir / "fact_transactions.csv"
    active_months = sorted({(d.year, d.month) for d in parsed_dates})
    with fact_tx_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "transaction_id",
                "user_id",
                "transaction_date",
                "description",
                "amount",
                "transaction_type",
                "category",
                "category_id",
                "payment_method",
                "merchant_name",
                "refund_reference",
                "notes",
                "amount_bucket",
            ]
        )
        for r in rows:
            cat = r["category"]
            amt = float(r["amount"])
            tx_type = r["transaction_type"]
            writer.writerow(
                [
                    r["transaction_id"],
                    1,
                    r["transaction_date"],
                    r["description"],
                    f"{amt:.2f}",
                    tx_type,
                    cat,
                    category_id_map.get(cat, 8),
                    r["payment_method"],
                    r["merchant_name"],
                    r.get("refund_reference", ""),
                    r.get("notes", ""),
                    classify_amount_bucket(amt, tx_type),
                ]
            )

    # 4. fact_monthly_budget.csv & 5. fact_budget_alerts.csv
    fact_budget_path = out_dir / "fact_monthly_budget.csv"
    fact_alerts_path = out_dir / "fact_budget_alerts.csv"
    budget_id = 1
    alert_id = 1

    with fact_budget_path.open("w", encoding="utf-8", newline="") as bf, fact_alerts_path.open(
        "w", encoding="utf-8", newline=""
    ) as af:
        b_writer = csv.writer(bf)
        a_writer = csv.writer(af)
        b_writer.writerow(
            [
                "budget_id",
                "user_id",
                "category_id",
                "category",
                "budget_month",
                "budget_year",
                "budget_start_date",
                "budget_amount",
            ]
        )
        a_writer.writerow(
            [
                "alert_id",
                "user_id",
                "category_id",
                "category_name",
                "budget_month",
                "budget_year",
                "budget_start_date",
                "budget_amount",
                "actual_amount",
                "exceeded_amount",
                "alert_message",
                "alert_status",
            ]
        )

        for year, month in active_months:
            start_date = f"{year:04d}-{month:02d}-01"
            summary = compute_monthly_summary(rows, DEFAULT_MONTHLY_BUDGETS, year, month)
            breakdown_by_cat = {item["category"]: item for item in summary["category_breakdown"]}

            for cat, budget_amt in DEFAULT_MONTHLY_BUDGETS.items():
                cid = category_id_map[cat]
                b_writer.writerow(
                    [budget_id, 1, cid, cat, month, year, start_date, f"{budget_amt:.2f}"]
                )
                budget_id += 1

                item = breakdown_by_cat.get(cat)
                if item and item["status"] == "Budget Exceeded":
                    exceeded = item["exceeded_amount"]
                    actual = item["net_expenses"]
                    msg = f"{cat}: Budget Exceeded. Exceeded Amount = INR {exceeded:,.2f}."
                    a_writer.writerow(
                        [
                            alert_id,
                            1,
                            cid,
                            cat,
                            month,
                            year,
                            start_date,
                            f"{budget_amt:.2f}",
                            f"{actual:.2f}",
                            f"{exceeded:.2f}",
                            msg,
                            "ACTIVE",
                        ]
                    )
                    alert_id += 1

    return {
        "dim_date_rows": date_count,
        "dim_category_rows": len(CATEGORIES_SEED),
        "fact_transactions_rows": len(rows),
        "fact_monthly_budget_rows": budget_id - 1,
        "fact_budget_alerts_rows": alert_id - 1,
    }


if __name__ == "__main__":
    counts = export_powerbi_star_schema()
    print("Exported Power BI Star-Schema CSVs:", counts)
