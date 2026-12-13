"""
ExpenseIQ — Database Adapter (Oracle Production + SQLite Dev Fallback)
=====================================================================
Uses Oracle Database (oracledb) when DB_MODE=oracle and credentials are set.
Automatically falls back to a local SQLite database seeded from
dataset/cleaned_expenses.csv when Oracle is unavailable.
"""

from __future__ import annotations

import csv
import os
import sqlite3
from pathlib import Path
from typing import Dict, Tuple

try:
    import oracledb  # type: ignore
except ImportError:
    oracledb = None

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
SQLITE_PATH = ROOT_DIR / "backend" / "expenseiq_dev.db"
CLEANED_CSV_PATH = ROOT_DIR / "dataset" / "cleaned_expenses.csv"

DEFAULT_CATEGORIES = [
    ("Food", "Expense", "Dining, delivery apps, groceries and provisions"),
    ("Travel", "Expense", "Cabs, metro, fuel, train and air travel"),
    ("Shopping", "Expense", "Online retail, apparel, electronics and home goods"),
    ("Entertainment", "Expense", "Streaming subscriptions, movies and events"),
    ("Bills", "Expense", "Electricity, water, gas, broadband and mobile recharges"),
    ("Healthcare", "Expense", "Pharmacy, diagnostics and medical consultations"),
    ("Education", "Expense", "Tuition, courses, books and certifications"),
    ("Uncategorised", "Expense", "Pending manual classification"),
    ("Salary", "Income", "Monthly primary employment payroll"),
    ("Freelance", "Income", "Consulting and independent project payouts"),
]

DEFAULT_BUDGETS: Dict[str, float] = {
    "Food": 15000.0,
    "Travel": 10000.0,
    "Shopping": 8500.0,
    "Entertainment": 5000.0,
    "Bills": 11000.0,
    "Healthcare": 6500.0,
    "Education": 6000.0,
}


def get_db_mode() -> Tuple[str, str]:
    requested = os.getenv("DB_MODE", "auto").lower()
    dsn = os.getenv("ORACLE_DSN", "").strip()
    user = os.getenv("ORACLE_USER", "").strip()
    password = os.getenv("ORACLE_PASSWORD", "").strip()

    if requested == "oracle" or (requested == "auto" and dsn and user and password):
        if oracledb is not None and dsn and user and password:
            return "oracle", "Connected to Oracle Database"
        return "sqlite_dev", "Oracle integration pending: credentials or oracledb driver not configured; running local SQLite dev adapter"
    return "sqlite_dev", "Development mode active (SQLite adapter seeded from dataset/cleaned_expenses.csv; Oracle integration pending)"


def get_sqlite_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(SQLITE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_sqlite_db() -> None:
    conn = get_sqlite_connection()
    with conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS categories (
                category_id INTEGER PRIMARY KEY AUTOINCREMENT,
                category_name TEXT NOT NULL UNIQUE,
                category_type TEXT NOT NULL CHECK (category_type IN ('Income', 'Expense', 'Both')),
                description TEXT
            );
            CREATE TABLE IF NOT EXISTS transactions (
                transaction_id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL DEFAULT 1,
                category TEXT NOT NULL,
                transaction_date TEXT NOT NULL,
                description TEXT NOT NULL,
                amount REAL NOT NULL CHECK (amount > 0),
                transaction_type TEXT NOT NULL CHECK (transaction_type IN ('Income', 'Expense', 'Refund')),
                payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking')),
                merchant_name TEXT,
                refund_reference TEXT,
                notes TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS monthly_budget (
                budget_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL DEFAULT 1,
                category TEXT NOT NULL,
                budget_month INTEGER NOT NULL CHECK (budget_month BETWEEN 1 AND 12),
                budget_year INTEGER NOT NULL,
                budget_amount REAL NOT NULL CHECK (budget_amount >= 0),
                UNIQUE(user_id, category, budget_month, budget_year)
            );
            CREATE TABLE IF NOT EXISTS budget_alerts (
                alert_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL DEFAULT 1,
                category TEXT NOT NULL,
                budget_month INTEGER NOT NULL,
                budget_year INTEGER NOT NULL,
                alert_date TEXT DEFAULT CURRENT_TIMESTAMP,
                budget_amount REAL NOT NULL,
                actual_amount REAL NOT NULL,
                alert_message TEXT NOT NULL,
                alert_status TEXT NOT NULL DEFAULT 'ACTIVE',
                UNIQUE(user_id, category, budget_month, budget_year)
            );
            """
        )

        existing_user = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if existing_user == 0:
            conn.execute(
                "INSERT INTO users (user_id, user_name, email) VALUES (1, ?, ?)",
                ("Aarav Sharma", "aarav.sharma@expenseiq.in"),
            )

        for name, ctype, desc in DEFAULT_CATEGORIES:
            conn.execute(
                "INSERT OR IGNORE INTO categories (category_name, category_type, description) VALUES (?, ?, ?)",
                (name, ctype, desc),
            )

        tx_count = conn.execute("SELECT COUNT(*) FROM transactions").fetchone()[0]
        if tx_count == 0 and CLEANED_CSV_PATH.exists():
            with CLEANED_CSV_PATH.open("r", encoding="utf-8", newline="") as f:
                reader = csv.DictReader(f)
                rows = [
                    (
                        r["transaction_id"],
                        1,
                        r["category"],
                        r["transaction_date"],
                        r["description"],
                        float(r["amount"]),
                        r["transaction_type"],
                        r["payment_method"],
                        r["merchant_name"],
                        r.get("refund_reference") or None,
                        r.get("notes") or "",
                    )
                    for r in reader
                ]
            conn.executemany(
                """
                INSERT OR IGNORE INTO transactions
                (transaction_id, user_id, category, transaction_date, description, amount,
                 transaction_type, payment_method, merchant_name, refund_reference, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows,
            )

        # Seed budgets for 2026
        for month in range(1, 13):
            for cat, amt in DEFAULT_BUDGETS.items():
                conn.execute(
                    """
                    INSERT OR IGNORE INTO monthly_budget (user_id, category, budget_month, budget_year, budget_amount)
                    VALUES (1, ?, ?, 2026, ?)
                    """,
                    (cat, month, amt),
                )
    conn.close()
