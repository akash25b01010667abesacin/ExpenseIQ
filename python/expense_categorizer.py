"""
ExpenseIQ — Automated Expense Categorisation & Refund Identification Engine
===========================================================================
Rule-based keyword categoriser for Indian personal finance transactions.
Assigns 'Uncategorised' whenever no deterministic rule matches—never guesses silently.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

try:
    import pandas as pd
except ImportError:  # pragma: no cover
    pd = None


CATEGORY_RULES: Dict[str, List[str]] = {
    "Food": [
        "swiggy",
        "zomato",
        "restaurant",
        "cafe",
        "starbucks",
        "dominos",
        "pizza hut",
        "mcdonald",
        "kfc",
        "burger king",
        "biryani",
        "chai",
        "bakery",
        "dhaba",
        "haldiram",
        "bigbasket",
        "blinkit",
        "zepto",
        "instamart",
        "dmart",
        "grocery",
        "supermarket",
        "milk",
        "vegetables",
    ],
    "Travel": [
        "uber",
        "ola",
        "rapido",
        "metro",
        "dmrc",
        "irctc",
        "indigo",
        "air india",
        "vistara",
        "makemytrip",
        "redbus",
        "petrol",
        "diesel",
        "indian oil",
        "hpcl",
        "bpcl",
        "fastag",
        "toll",
        "cab",
        "auto",
        "flight",
        "train",
    ],
    "Shopping": [
        "amazon",
        "flipkart",
        "myntra",
        "ajio",
        "nykaa",
        "meesho",
        "croma",
        "reliance digital",
        "decathlon",
        "ikea",
        "zara",
        "westside",
        "tanishq",
        "electronics",
        "clothing",
        "footwear",
    ],
    "Entertainment": [
        "netflix",
        "spotify",
        "prime video",
        "hotstar",
        "disney",
        "sony liv",
        "zee5",
        "bookmyshow",
        "pvr",
        "inox",
        "cinema",
        "movie",
        "playstation",
        "steam",
        "youtube premium",
        "concert",
    ],
    "Bills": [
        "electricity",
        "bescom",
        "tata power",
        "water bill",
        "bwssb",
        "gas bill",
        "indane",
        "bharat gas",
        "recharge",
        "jio",
        "airtel",
        "vi ",
        "vodafone",
        "broadband",
        "act fibernet",
        "rent",
        "maintenance",
        "emi",
        "insurance",
        "lic",
        "credit card bill",
        "wifi",
    ],
    "Healthcare": [
        "hospital",
        "pharmacy",
        "medical",
        "apollo",
        "medplus",
        "pharmeasy",
        "1mg",
        "tata 1mg",
        "clinic",
        "doctor",
        "diagnostic",
        "thyrocare",
        "lal pathlabs",
        "dental",
        "optical",
        "medicine",
    ],
    "Education": [
        "college",
        "university",
        "tuition",
        "books",
        "course",
        "udemy",
        "coursera",
        "upgrad",
        "scalar",
        "unacademy",
        "byjus",
        "exam fee",
        "stationery",
        "certification",
        "workshop",
        "crossword",
        "iit portal",
    ],
}

INCOME_CATEGORIES: Dict[str, List[str]] = {
    "Salary": ["salary", "payroll", "monthly pay", "stipend"],
    "Freelance": ["freelance", "consulting", "client invoice", "retainer"],
    "Investment": ["dividend", "interest", "mutual fund", "fd interest"],
    "Bonus": ["bonus", "incentive", "reimbursement"],
}

REFUND_KEYWORDS = (
    "refund",
    "reversal",
    "order return",
    "returned item",
    "chargeback",
    "cancelled order",
)

VALID_CATEGORIES = (
    list(CATEGORY_RULES.keys())
    + list(INCOME_CATEGORIES.keys())
    + ["Uncategorised"]
)


@dataclass
class CategorisationResult:
    category: str
    matched_keyword: Optional[str]
    confidence: str  # "rule", "existing", or "uncategorised"


def normalise_text(text: Any) -> str:
    """Normalise description or merchant name for deterministic keyword matching."""
    if text is None or (isinstance(text, float) and str(text) == "nan"):
        return ""
    cleaned = re.sub(r"[^a-zA-Z0-9\s]", " ", str(text).lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def identify_refund(
    description: str,
    transaction_type: str = "Expense",
    refund_reference: Optional[str] = None,
) -> bool:
    """
    Determine whether a record represents a Refund.
    Refunds must never be treated as regular income; they subtract from Gross Expenses.
    """
    tx_type = (transaction_type or "").strip().title()
    if tx_type == "Refund":
        return True
    if refund_reference and str(refund_reference).strip() and str(refund_reference).strip().lower() != "nan":
        return True
    norm_desc = normalise_text(description)
    return any(kw in norm_desc for kw in REFUND_KEYWORDS) and tx_type != "Income"


def categorise_transaction(
    description: str,
    merchant_name: str = "",
    transaction_type: str = "Expense",
    existing_category: Optional[str] = None,
) -> CategorisationResult:
    """
    Determine the canonical category for a transaction.

    Rules:
    - Income transactions map to Salary / Freelance / Investment / Bonus.
    - Expense & Refund transactions match CATEGORY_RULES across description + merchant_name.
    - If no rule matches and existing_category is missing/invalid/Uncategorised, return 'Uncategorised'.
    """
    combined = f"{normalise_text(description)} {normalise_text(merchant_name)}".strip()
    tx_type = (transaction_type or "Expense").strip().title()

    if tx_type == "Income":
        for cat, keywords in INCOME_CATEGORIES.items():
            for kw in keywords:
                if kw in combined:
                    return CategorisationResult(category=cat, matched_keyword=kw, confidence="rule")
        if existing_category and existing_category.strip() in INCOME_CATEGORIES:
            return CategorisationResult(
                category=existing_category.strip(),
                matched_keyword=None,
                confidence="existing",
            )
        return CategorisationResult(category="Salary", matched_keyword=None, confidence="rule")

    for cat, keywords in CATEGORY_RULES.items():
        for kw in keywords:
            kw_clean = kw.strip()
            if re.search(rf"\b{re.escape(kw_clean)}\b", combined) or kw_clean in combined:
                return CategorisationResult(category=cat, matched_keyword=kw_clean, confidence="rule")

    if existing_category:
        clean_existing = str(existing_category).strip()
        if clean_existing in CATEGORY_RULES:
            return CategorisationResult(category=clean_existing, matched_keyword=None, confidence="existing")

    return CategorisationResult(category="Uncategorised", matched_keyword=None, confidence="uncategorised")


def categorise_dataframe(df: "pd.DataFrame") -> Tuple["pd.DataFrame", Dict[str, int]]:
    """
    Apply deterministic categorisation across a cleaned pandas DataFrame.
    Returns updated DataFrame and categorisation summary metrics.
    """
    if pd is None:
        raise RuntimeError("pandas is required to run categorise_dataframe")

    result_df = df.copy()
    auto_categorised = 0
    uncategorised = 0
    preserved = 0

    assigned_categories: List[str] = []
    matched_rules: List[str] = []
    for _, row in result_df.iterrows():
        res = categorise_transaction(
            description=str(row.get("description", "")),
            merchant_name=str(row.get("merchant_name", "")),
            transaction_type=str(row.get("transaction_type", "Expense")),
            existing_category=None if pd.isna(row.get("category")) else str(row.get("category")),
        )
        assigned_categories.append(res.category)
        matched_rules.append(res.matched_keyword or res.confidence)
        if res.confidence == "rule":
            auto_categorised += 1
        elif res.confidence == "existing":
            preserved += 1
        else:
            uncategorised += 1

    result_df["category"] = assigned_categories
    summary = {
        "total_processed": len(result_df),
        "auto_categorised": auto_categorised,
        "preserved_existing": preserved,
        "uncategorised": uncategorised,
    }
    return result_df, summary


def get_uncategorised_transactions(df: "pd.DataFrame") -> "pd.DataFrame":
    """Return all rows still marked as Uncategorised for manual user review."""
    if pd is None:
        raise RuntimeError("pandas is required")
    return df[df["category"] == "Uncategorised"].copy()


def generate_uncategorised_report(rows_or_df: Any) -> Dict[str, Any]:
    """
    Build a structured report of all Uncategorised transactions so none are hidden.
    Accepts either a pandas DataFrame or a list of transaction dicts.
    """
    if pd is not None and isinstance(rows_or_df, pd.DataFrame):
        uncat_df = get_uncategorised_transactions(rows_or_df)
        records = uncat_df.to_dict(orient="records")
    else:
        records = [r for r in rows_or_df if r.get("category") == "Uncategorised"]

    total_amount = round(sum(float(r.get("amount", 0)) for r in records), 2)
    return {
        "uncategorised_count": len(records),
        "uncategorised_total_amount": total_amount,
        "transactions": [
            {
                "transaction_id": r.get("transaction_id"),
                "transaction_date": r.get("transaction_date"),
                "description": r.get("description"),
                "merchant_name": r.get("merchant_name"),
                "amount": round(float(r.get("amount", 0)), 2),
                "payment_method": r.get("payment_method"),
            }
            for r in records
        ],
    }


def update_transaction_category(
    df: "pd.DataFrame",
    transaction_id: str,
    new_category: str,
) -> "pd.DataFrame":
    """Manually override the category for an uncategorised or misclassified transaction."""
    clean_cat = new_category.strip()
    if clean_cat not in VALID_CATEGORIES:
        raise ValueError(f"Unsupported category '{new_category}'. Allowed: {VALID_CATEGORIES}")
    updated = df.copy()
    mask = updated["transaction_id"].astype(str) == str(transaction_id)
    if not mask.any():
        raise KeyError(f"Transaction ID '{transaction_id}' not found.")
    updated.loc[mask, "category"] = clean_cat
    return updated


def apply_manual_overrides(df: "pd.DataFrame", overrides: Dict[str, str]) -> "pd.DataFrame":
    """Batch-apply manual category assignments for Uncategorised transaction IDs."""
    updated = df.copy()
    for tx_id, cat in overrides.items():
        updated = update_transaction_category(updated, tx_id, cat)
    return updated
