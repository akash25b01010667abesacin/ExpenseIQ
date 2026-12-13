"""
ExpenseIQ — Financial Calculation & Monthly Reconciliation Rules
================================================================
Shared deterministic business logic ensuring identical numbers across
Python analytics, Oracle SQL/PLSQL, FastAPI, and Power BI DAX.

Date Boundary Rule:
  Start date = First day of selected month, inclusive (>=)
  End date   = First day of following month, exclusive (<)
"""

from __future__ import annotations

import csv
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Tuple


def month_bounds(year: int, month: int) -> Tuple[date, date]:
    """Return [start_inclusive, end_exclusive) date boundaries for a calendar month."""
    start = date(year, month, 1)
    if month == 12:
        end = date(year + 1, 1, 1)
    else:
        end = date(year, month + 1, 1)
    return start, end


def parse_iso_date(value: str | date) -> date:
    if isinstance(value, date):
        return value
    return datetime.strptime(value[:10], "%Y-%m-%d").date()


def filter_month_transactions(
    transactions: Iterable[Dict[str, Any]],
    year: int,
    month: int,
) -> List[Dict[str, Any]]:
    """Filter transactions using [start_inclusive, end_exclusive) date boundaries."""
    start, end = month_bounds(year, month)
    result: List[Dict[str, Any]] = []
    for tx in transactions:
        tx_date = parse_iso_date(tx["transaction_date"])
        if start <= tx_date < end:
            result.append(tx)
    return result


def compute_monthly_summary(
    transactions: Iterable[Dict[str, Any]],
    budgets_by_category: Dict[str, float],
    year: int,
    month: int,
) -> Dict[str, Any]:
    """
    Compute canonical monthly KPIs:
    - Income excludes Expenses and Refunds.
    - Refunds are NOT counted as income; they subtract from Gross Expenses.
    - Net Expenses = Gross Expenses - Total Refunds.
    - Remaining Budget = Total Budget - Net Expenses.
    """
    month_txs = filter_month_transactions(transactions, year, month)

    total_income = 0.0
    gross_expenses = 0.0
    total_refunds = 0.0
    category_gross: Dict[str, float] = defaultdict(float)
    category_refunds: Dict[str, float] = defaultdict(float)

    for tx in month_txs:
        amount = float(tx["amount"])
        tx_type = tx["transaction_type"]
        category = tx["category"]
        if tx_type == "Income":
            total_income += amount
        elif tx_type == "Expense":
            gross_expenses += amount
            category_gross[category] += amount
        elif tx_type == "Refund":
            total_refunds += amount
            category_refunds[category] += amount

    net_expenses = round(gross_expenses - total_refunds, 2)
    total_budget = round(sum(budgets_by_category.values()), 2)
    remaining_budget = round(total_budget - net_expenses, 2)
    savings_amount = round(total_income - net_expenses, 2)
    savings_rate_pct = round((savings_amount / total_income) * 100, 2) if total_income > 0 else 0.0
    budget_utilisation_pct = round((net_expenses / total_budget) * 100, 2) if total_budget > 0 else 0.0

    category_breakdown = []
    all_cats = sorted(set(budgets_by_category.keys()) | set(category_gross.keys()) | set(category_refunds.keys()))
    for cat in all_cats:
        g = round(category_gross[cat], 2)
        r = round(category_refunds[cat], 2)
        net = round(g - r, 2)
        budget = round(budgets_by_category.get(cat, 0.0), 2)
        status = evaluate_budget_status(budget, net)
        category_breakdown.append(
            {
                "category": cat,
                "gross_expenses": g,
                "refunds": r,
                "net_expenses": net,
                "budget_amount": budget,
                "remaining_budget": round(budget - net, 2),
                "utilisation_pct": round((net / budget) * 100, 2) if budget > 0 else 0.0,
                "status": status,
                "exceeded_amount": round(max(0.0, net - budget), 2) if budget > 0 else 0.0,
            }
        )

    return {
        "year": year,
        "month": month,
        "total_income": round(total_income, 2),
        "gross_expenses": round(gross_expenses, 2),
        "total_refunds": round(total_refunds, 2),
        "net_expenses": net_expenses,
        "total_budget": total_budget,
        "remaining_budget": remaining_budget,
        "savings_amount": savings_amount,
        "savings_rate_pct": savings_rate_pct,
        "budget_utilisation_pct": budget_utilisation_pct,
        "transaction_count": len(month_txs),
        "category_breakdown": category_breakdown,
    }


def evaluate_budget_status(budget_amount: float, actual_net_expense: float) -> str:
    """Matches Oracle PL/SQL CHECK_MONTHLY_BUDGET status output."""
    if budget_amount <= 0:
        return "No Budget Set"
    if actual_net_expense < budget_amount:
        return "Within Budget"
    if actual_net_expense == budget_amount:
        return "Budget Fully Utilised"
    return "Budget Exceeded"


def reconcile_monthly_totals(
    source_csv_path: str | Path,
    cleaned_csv_path: str | Path,
) -> Dict[str, Any]:
    """
    Independently compute monthly Income, Gross Expenses, Refunds, and Net Expenses
    from valid deduplicated source records in source_csv_path and assert 100%
    reconciliation against cleaned_csv_path.
    """
    from data_cleaning import clean_expenses_csv

    source_valid_rows, dq_report = clean_expenses_csv(source_csv_path)

    with Path(cleaned_csv_path).open("r", encoding="utf-8", newline="") as f:
        cleaned_rows = list(csv.DictReader(f))

    def aggregate_by_month(rows: List[Dict[str, Any]]) -> Dict[str, Dict[str, float]]:
        agg: Dict[str, Dict[str, float]] = defaultdict(
            lambda: {"income": 0.0, "gross_expenses": 0.0, "refunds": 0.0, "net_expenses": 0.0, "count": 0}
        )
        for r in rows:
            ym = str(r["transaction_date"])[:7]
            amt = float(r["amount"])
            t = r["transaction_type"]
            agg[ym]["count"] += 1
            if t == "Income":
                agg[ym]["income"] = round(agg[ym]["income"] + amt, 2)
            elif t == "Expense":
                agg[ym]["gross_expenses"] = round(agg[ym]["gross_expenses"] + amt, 2)
            elif t == "Refund":
                agg[ym]["refunds"] = round(agg[ym]["refunds"] + amt, 2)
            agg[ym]["net_expenses"] = round(agg[ym]["gross_expenses"] - agg[ym]["refunds"], 2)
        return dict(sorted(agg.items()))

    source_monthly = aggregate_by_month(source_valid_rows)
    cleaned_monthly = aggregate_by_month(cleaned_rows)

    mismatches = []
    all_months = sorted(set(source_monthly.keys()) | set(cleaned_monthly.keys()))
    for ym in all_months:
        s = source_monthly.get(ym, {})
        c = cleaned_monthly.get(ym, {})
        if s != c:
            mismatches.append({"month": ym, "source": s, "cleaned": c})

    return {
        "reconciled": len(mismatches) == 0,
        "months_checked": len(all_months),
        "mismatches": mismatches,
        "monthly_totals": cleaned_monthly,
        "valid_records": dq_report.valid_records,
    }
