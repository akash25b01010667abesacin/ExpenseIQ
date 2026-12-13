from __future__ import annotations

import csv
import io
import sqlite3
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.append(str(ROOT_DIR / "python"))

from data_cleaning import normalise_payment_method, parse_valid_amount, parse_valid_date, standardise_description
from data_validation import compute_monthly_summary, evaluate_budget_status, month_bounds
from expense_categorizer import categorise_transaction


def fetch_all_transactions(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM transactions ORDER BY transaction_date DESC, transaction_id DESC"
    ).fetchall()
    return [dict(r) for r in rows]


def fetch_budgets_map(conn: sqlite3.Connection, year: int, month: int) -> Dict[str, float]:
    rows = conn.execute(
        "SELECT category, budget_amount FROM monthly_budget WHERE user_id = 1 AND budget_year = ? AND budget_month = ?",
        (year, month),
    ).fetchall()
    return {r["category"]: float(r["budget_amount"]) for r in rows}


def run_budget_validation(conn: sqlite3.Connection, year: int, month: int) -> List[Dict[str, Any]]:
    """
    Mirrors Oracle PL/SQL PKG_BUDGET_MGMT.CHECK_ALL_CATEGORIES_BUDGET
    with duplicate-alert prevention via ON CONFLICT DO UPDATE.
    """
    txs = fetch_all_transactions(conn)
    budgets = fetch_budgets_map(conn, year, month)
    summary = compute_monthly_summary(txs, budgets, year, month)
    results = []

    with conn:
        for item in summary["category_breakdown"]:
            if item["budget_amount"] <= 0:
                continue
            status = item["status"]
            if status == "Budget Exceeded":
                msg = (
                    f"{item['category']}: Budget Exceeded. "
                    f"Exceeded Amount = INR {item['exceeded_amount']:,.2f}."
                )
                conn.execute(
                    """
                    INSERT INTO budget_alerts (user_id, category, budget_month, budget_year, budget_amount, actual_amount, alert_message, alert_status)
                    VALUES (1, ?, ?, ?, ?, ?, ?, 'ACTIVE')
                    ON CONFLICT(user_id, category, budget_month, budget_year)
                    DO UPDATE SET budget_amount = excluded.budget_amount,
                                  actual_amount = excluded.actual_amount,
                                  alert_message = excluded.alert_message,
                                  alert_status  = 'ACTIVE',
                                  alert_date    = CURRENT_TIMESTAMP
                    """,
                    (item["category"], month, year, item["budget_amount"], item["net_expenses"], msg),
                )
            elif status == "Within Budget":
                conn.execute(
                    """
                    UPDATE budget_alerts
                       SET alert_status = 'RESOLVED',
                           actual_amount = ?,
                           alert_date = CURRENT_TIMESTAMP
                     WHERE user_id = 1 AND category = ? AND budget_month = ? AND budget_year = ? AND alert_status = 'ACTIVE'
                    """,
                    (item["net_expenses"], item["category"], month, year),
                )
            results.append(item)

    alerts = conn.execute(
        """
        SELECT * FROM budget_alerts
         WHERE user_id = 1 AND budget_month = ? AND budget_year = ? AND alert_status = 'ACTIVE'
         ORDER BY (actual_amount - budget_amount) DESC
        """,
        (month, year),
    ).fetchall()
    return [dict(a) for a in alerts]


def build_dashboard_payload(conn: sqlite3.Connection, year: int, month: int) -> Dict[str, Any]:
    txs = fetch_all_transactions(conn)
    budgets = fetch_budgets_map(conn, year, month)
    current = compute_monthly_summary(txs, budgets, year, month)

    prev_year, prev_month = (year - 1, 12) if month == 1 else (year, month - 1)
    prev_budgets = fetch_budgets_map(conn, prev_year, prev_month)
    previous = compute_monthly_summary(txs, prev_budgets, prev_year, prev_month)

    alerts = run_budget_validation(conn, year, month)

    # 12-month trend ending at selected month
    trend = []
    cur_y, cur_m = year, month
    periods = []
    for _ in range(12):
        periods.append((cur_y, cur_m))
        cur_y, cur_m = (cur_y - 1, 12) if cur_m == 1 else (cur_y, cur_m - 1)
    periods.reverse()

    for py, pm in periods:
        b = fetch_budgets_map(conn, py, pm)
        s = compute_monthly_summary(txs, b, py, pm)
        trend.append(
            {
                "period": f"{py}-{pm:02d}",
                "year": py,
                "month": pm,
                "income": s["total_income"],
                "gross_expenses": s["gross_expenses"],
                "refunds": s["total_refunds"],
                "net_expenses": s["net_expenses"],
            }
        )

    start_d, end_d = month_bounds(year, month)
    recent = [
        t for t in txs if start_d.isoformat() <= t["transaction_date"] < end_d.isoformat()
    ][:10]

    return {
        "current": current,
        "previous": previous,
        "alerts": alerts,
        "monthly_trend": trend,
        "recent_transactions": recent,
    }


def import_csv_content(conn: sqlite3.Connection, csv_text: str) -> Dict[str, Any]:
    reader = csv.DictReader(io.StringIO(csv_text))
    raw_rows = list(reader)
    existing = conn.execute(
        "SELECT transaction_date, description, amount, transaction_type, merchant_name FROM transactions"
    ).fetchall()
    seen = {
        (r["transaction_date"], r["description"].lower(), round(float(r["amount"]), 2), r["transaction_type"], (r["merchant_name"] or "").lower())
        for r in existing
    }

    inserted = 0
    duplicates = 0
    invalid_dates = 0
    invalid_amounts = 0
    uncategorised = 0
    rejected = []

    next_num = conn.execute("SELECT COUNT(*) FROM transactions").fetchone()[0] + 1
    with conn:
        for idx, row in enumerate(raw_rows, start=1):
            parsed_date = parse_valid_date(row.get("transaction_date"))
            if not parsed_date:
                invalid_dates += 1
                rejected.append({"row": idx, "reason": "Invalid date"})
                continue
            parsed_amount = parse_valid_amount(row.get("amount"))
            if parsed_amount is None:
                invalid_amounts += 1
                rejected.append({"row": idx, "reason": "Invalid amount"})
                continue
            desc = standardise_description(row.get("description"))
            merchant = standardise_description(row.get("merchant_name") or desc.split(" ")[0])
            tx_type = (row.get("transaction_type") or "Expense").strip().title()
            if tx_type not in {"Income", "Expense", "Refund"}:
                tx_type = "Expense"
            pm = normalise_payment_method(row.get("payment_method"))
            sig = (parsed_date, desc.lower(), parsed_amount, tx_type, merchant.lower())
            if sig in seen:
                duplicates += 1
                rejected.append({"row": idx, "reason": "Duplicate transaction"})
                continue
            seen.add(sig)

            cat_res = categorise_transaction(desc, merchant, tx_type, row.get("category"))
            if cat_res.category == "Uncategorised":
                uncategorised += 1

            tx_id = (row.get("transaction_id") or "").strip() or f"TXN-IMP-{next_num:05d}"
            next_num += 1
            conn.execute(
                """
                INSERT OR IGNORE INTO transactions
                (transaction_id, user_id, category, transaction_date, description, amount,
                 transaction_type, payment_method, merchant_name, refund_reference, notes)
                VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tx_id,
                    cat_res.category,
                    parsed_date,
                    desc,
                    parsed_amount,
                    tx_type,
                    pm,
                    merchant,
                    (row.get("refund_reference") or "").strip() or None,
                    (row.get("notes") or "").strip(),
                ),
            )
            inserted += 1

    return {
        "total_rows": len(raw_rows),
        "inserted": inserted,
        "duplicates_skipped": duplicates,
        "invalid_dates": invalid_dates,
        "invalid_amounts": invalid_amounts,
        "uncategorised": uncategorised,
        "rejected": rejected,
    }
