from __future__ import annotations

import csv
import io
from typing import Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse

from backend.database import get_db_mode, get_sqlite_connection
from backend.models.schemas import BudgetUpsert, TransactionCreate, TransactionUpdate
from backend.services.finance_service import (
    build_dashboard_payload,
    fetch_all_transactions,
    import_csv_content,
    run_budget_validation,
)

router = APIRouter(prefix="/api", tags=["ExpenseIQ API"])


@router.get("/health")
def health_check():
    mode, message = get_db_mode()
    return {"status": "ok", "database_mode": mode, "database_notice": message}


@router.get("/dashboard")
def get_dashboard(year: int = Query(2026, ge=2000, le=2100), month: int = Query(12, ge=1, le=12)):
    conn = get_sqlite_connection()
    try:
        mode, notice = get_db_mode()
        payload = build_dashboard_payload(conn, year, month)
        payload["database_mode"] = mode
        payload["database_notice"] = notice
        return payload
    finally:
        conn.close()


@router.get("/transactions")
def list_transactions(
    search: Optional[str] = None,
    category: Optional[str] = None,
    payment_method: Optional[str] = None,
    transaction_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
):
    conn = get_sqlite_connection()
    try:
        query = "SELECT * FROM transactions WHERE 1=1"
        params: list = []
        if search:
            query += " AND (LOWER(description) LIKE ? OR LOWER(merchant_name) LIKE ? OR LOWER(transaction_id) LIKE ?)"
            pat = f"%{search.strip().lower()}%"
            params.extend([pat, pat, pat])
        if category and category != "All":
            query += " AND category = ?"
            params.append(category)
        if payment_method and payment_method != "All":
            query += " AND payment_method = ?"
            params.append(payment_method)
        if transaction_type and transaction_type != "All":
            query += " AND transaction_type = ?"
            params.append(transaction_type)
        if start_date:
            query += " AND transaction_date >= ?"
            params.append(start_date)
        if end_date:
            query += " AND transaction_date < ?"
            params.append(end_date)
        query += " ORDER BY transaction_date DESC, transaction_id DESC"
        rows = conn.execute(query, params).fetchall()
        return {"transactions": [dict(r) for r in rows], "count": len(rows)}
    finally:
        conn.close()


@router.post("/transactions", status_code=201)
def create_transaction(payload: TransactionCreate):
    conn = get_sqlite_connection()
    try:
        count = conn.execute("SELECT COUNT(*) FROM transactions").fetchone()[0] + 1
        tx_id = f"TXN-{count:05d}"
        with conn:
            conn.execute(
                """
                INSERT INTO transactions
                (transaction_id, user_id, category, transaction_date, description, amount,
                 transaction_type, payment_method, merchant_name, refund_reference, notes)
                VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    tx_id,
                    payload.category,
                    payload.transaction_date.isoformat(),
                    payload.description,
                    round(payload.amount, 2),
                    payload.transaction_type,
                    payload.payment_method,
                    payload.merchant_name or payload.description.split(" ")[0],
                    payload.refund_reference,
                    payload.notes or "",
                ),
            )
        alerts = run_budget_validation(conn, payload.transaction_date.year, payload.transaction_date.month)
        row = conn.execute("SELECT * FROM transactions WHERE transaction_id = ?", (tx_id,)).fetchone()
        return {"transaction": dict(row), "alerts": alerts}
    finally:
        conn.close()


@router.put("/transactions/{tx_id}")
def update_transaction(tx_id: str, payload: TransactionUpdate):
    conn = get_sqlite_connection()
    try:
        existing = conn.execute("SELECT * FROM transactions WHERE transaction_id = ?", (tx_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Transaction not found")
        updates = payload.model_dump(exclude_unset=True)
        if "transaction_date" in updates and updates["transaction_date"] is not None:
            updates["transaction_date"] = updates["transaction_date"].isoformat()
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
            with conn:
                conn.execute(
                    f"UPDATE transactions SET {set_clause} WHERE transaction_id = ?",
                    (*updates.values(), tx_id),
                )
        updated = dict(conn.execute("SELECT * FROM transactions WHERE transaction_id = ?", (tx_id,)).fetchone())
        yr, mo, _ = updated["transaction_date"].split("-")
        alerts = run_budget_validation(conn, int(yr), int(mo))
        return {"transaction": updated, "alerts": alerts}
    finally:
        conn.close()


@router.delete("/transactions/{tx_id}")
def delete_transaction(tx_id: str):
    conn = get_sqlite_connection()
    try:
        existing = conn.execute("SELECT * FROM transactions WHERE transaction_id = ?", (tx_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Transaction not found")
        with conn:
            conn.execute("DELETE FROM transactions WHERE transaction_id = ?", (tx_id,))
        yr, mo, _ = existing["transaction_date"].split("-")
        run_budget_validation(conn, int(yr), int(mo))
        return {"deleted": tx_id}
    finally:
        conn.close()


@router.get("/categories")
def get_categories():
    conn = get_sqlite_connection()
    try:
        rows = conn.execute("SELECT * FROM categories ORDER BY category_name").fetchall()
        return {"categories": [dict(r) for r in rows]}
    finally:
        conn.close()


@router.get("/budgets")
def get_budgets(year: int = Query(2026), month: int = Query(12)):
    conn = get_sqlite_connection()
    try:
        payload = build_dashboard_payload(conn, year, month)
        return {
            "year": year,
            "month": month,
            "budgets": payload["current"]["category_breakdown"],
            "alerts": payload["alerts"],
        }
    finally:
        conn.close()


@router.post("/budgets")
def upsert_budget(payload: BudgetUpsert):
    conn = get_sqlite_connection()
    try:
        with conn:
            conn.execute(
                """
                INSERT INTO monthly_budget (user_id, category, budget_month, budget_year, budget_amount)
                VALUES (1, ?, ?, ?, ?)
                ON CONFLICT(user_id, category, budget_month, budget_year)
                DO UPDATE SET budget_amount = excluded.budget_amount
                """,
                (payload.category, payload.budget_month, payload.budget_year, round(payload.budget_amount, 2)),
            )
        alerts = run_budget_validation(conn, payload.budget_year, payload.budget_month)
        return {"status": "updated", "alerts": alerts}
    finally:
        conn.close()


@router.get("/analytics/monthly")
def analytics_monthly(year: int = Query(2026), month: int = Query(12)):
    conn = get_sqlite_connection()
    try:
        payload = build_dashboard_payload(conn, year, month)
        return {"monthly_trend": payload["monthly_trend"]}
    finally:
        conn.close()


@router.get("/analytics/categories")
def analytics_categories(year: int = Query(2026), month: int = Query(12)):
    conn = get_sqlite_connection()
    try:
        payload = build_dashboard_payload(conn, year, month)
        return {"categories": payload["current"]["category_breakdown"]}
    finally:
        conn.close()


@router.post("/import/csv")
async def import_csv(file: UploadFile = File(...)):
    content = (await file.read()).decode("utf-8-sig")
    conn = get_sqlite_connection()
    try:
        result = import_csv_content(conn, content)
        return result
    finally:
        conn.close()


@router.get("/reports/monthly")
def export_monthly_report(year: int = Query(2026), month: int = Query(12)):
    conn = get_sqlite_connection()
    try:
        payload = build_dashboard_payload(conn, year, month)
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Category", "Budget (INR)", "Gross Expenses (INR)", "Refunds (INR)", "Net Expenses (INR)", "Remaining Budget (INR)", "Utilisation (%)", "Status"])
        for row in payload["current"]["category_breakdown"]:
            writer.writerow([
                row["category"],
                row["budget_amount"],
                row["gross_expenses"],
                row["refunds"],
                row["net_expenses"],
                row["remaining_budget"],
                row["utilisation_pct"],
                row["status"],
            ])
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=expenseiq_monthly_report_{year}_{month:02d}.csv"},
        )
    finally:
        conn.close()
