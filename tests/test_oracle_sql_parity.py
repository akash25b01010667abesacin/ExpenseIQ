from __future__ import annotations

import sqlite3
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATABASE_DIR = ROOT_DIR / "database"


def create_sqlite_parity_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")

    conn.executescript(
        """
        CREATE TABLE USERS (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
        );

        CREATE TABLE CATEGORIES (
            category_id INTEGER PRIMARY KEY AUTOINCREMENT,
            category_name TEXT NOT NULL UNIQUE,
            category_type TEXT NOT NULL CHECK (category_type IN ('Income', 'Expense', 'Both')),
            description TEXT
        );

        CREATE TABLE TRANSACTIONS (
            transaction_id TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES USERS(user_id),
            category_id INTEGER NOT NULL REFERENCES CATEGORIES(category_id),
            transaction_date TEXT NOT NULL,
            description TEXT NOT NULL,
            amount REAL NOT NULL CHECK (amount > 0),
            transaction_type TEXT NOT NULL CHECK (transaction_type IN ('Income', 'Expense', 'Refund')),
            payment_method TEXT NOT NULL CHECK (payment_method IN ('UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking')),
            merchant_name TEXT NOT NULL,
            refund_reference TEXT,
            notes TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
            CHECK (refund_reference IS NULL OR transaction_type = 'Refund')
        );

        CREATE TABLE MONTHLY_BUDGET (
            budget_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES USERS(user_id),
            category_id INTEGER NOT NULL REFERENCES CATEGORIES(category_id),
            budget_month INTEGER NOT NULL CHECK (budget_month BETWEEN 1 AND 12),
            budget_year INTEGER NOT NULL CHECK (budget_year BETWEEN 2000 AND 2100),
            budget_amount REAL NOT NULL CHECK (budget_amount >= 0),
            UNIQUE (user_id, category_id, budget_month, budget_year)
        );

        CREATE TABLE BUDGET_ALERTS (
            alert_id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES USERS(user_id),
            category_id INTEGER NOT NULL REFERENCES CATEGORIES(category_id),
            budget_month INTEGER NOT NULL CHECK (budget_month BETWEEN 1 AND 12),
            budget_year INTEGER NOT NULL CHECK (budget_year BETWEEN 2000 AND 2100),
            alert_date TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
            budget_amount REAL NOT NULL CHECK (budget_amount >= 0),
            actual_amount REAL NOT NULL CHECK (actual_amount >= 0),
            alert_message TEXT NOT NULL,
            alert_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (alert_status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED')),
            UNIQUE (user_id, category_id, budget_month, budget_year)
        );

        CREATE VIEW VW_MONTHLY_EXPENSE_SUMMARY AS
        SELECT
            t.user_id,
            CAST(strftime('%Y', t.transaction_date) AS INTEGER) AS tx_year,
            CAST(strftime('%m', t.transaction_date) AS INTEGER) AS tx_month,
            SUM(CASE WHEN t.transaction_type = 'Income'  THEN t.amount ELSE 0 END) AS total_income,
            SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount ELSE 0 END) AS gross_expenses,
            SUM(CASE WHEN t.transaction_type = 'Refund'  THEN t.amount ELSE 0 END) AS total_refunds,
            ROUND(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                           WHEN t.transaction_type = 'Refund'  THEN -t.amount
                           ELSE 0 END), 2) AS net_expenses,
            COUNT(*) AS total_transactions
        FROM TRANSACTIONS t
        GROUP BY t.user_id, tx_year, tx_month;

        CREATE VIEW VW_CATEGORY_BUDGET_VS_ACTUAL AS
        SELECT
            mb.user_id,
            mb.budget_year,
            mb.budget_month,
            c.category_id,
            c.category_name,
            mb.budget_amount,
            COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount ELSE 0 END), 0) AS gross_expenses,
            COALESCE(SUM(CASE WHEN t.transaction_type = 'Refund'  THEN t.amount ELSE 0 END), 0) AS total_refunds,
            ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                    WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                    ELSE 0 END), 0), 2) AS net_expenses,
            CASE
                WHEN ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                             WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                             ELSE 0 END), 0), 2) < mb.budget_amount THEN 'Within Budget'
                WHEN ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                             WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                             ELSE 0 END), 0), 2) = mb.budget_amount THEN 'Budget Fully Utilised'
                ELSE 'Budget Exceeded'
            END AS budget_status
        FROM MONTHLY_BUDGET mb
        JOIN CATEGORIES c ON c.category_id = mb.category_id
        LEFT JOIN TRANSACTIONS t
          ON t.user_id = mb.user_id
         AND t.category_id = mb.category_id
         AND t.transaction_date >= printf('%04d-%02d-01', mb.budget_year, mb.budget_month)
         AND t.transaction_date < date(printf('%04d-%02d-01', mb.budget_year, mb.budget_month), '+1 month')
         AND t.transaction_type IN ('Expense', 'Refund')
        GROUP BY mb.user_id, mb.budget_year, mb.budget_month, c.category_id, c.category_name, mb.budget_amount;

        CREATE VIEW VW_ACTIVE_BUDGET_ALERTS AS
        SELECT
            ba.alert_id,
            ba.user_id,
            c.category_name,
            ba.budget_month,
            ba.budget_year,
            ba.budget_amount,
            ba.actual_amount,
            ROUND(ba.actual_amount - ba.budget_amount, 2) AS exceeded_amount,
            ba.alert_message,
            ba.alert_status
        FROM BUDGET_ALERTS ba
        JOIN CATEGORIES c ON c.category_id = ba.category_id
        WHERE ba.alert_status = 'ACTIVE';
        """
    )

    conn.execute(
        "INSERT INTO USERS (user_id, user_name, email) VALUES (1, 'Aarav Sharma', 'aarav.sharma@expenseiq.in')"
    )
    categories = [
        (1, "Food", "Expense"),
        (2, "Travel", "Expense"),
        (3, "Shopping", "Expense"),
        (4, "Entertainment", "Expense"),
        (5, "Bills", "Expense"),
        (6, "Healthcare", "Expense"),
        (7, "Education", "Expense"),
        (8, "Uncategorised", "Expense"),
        (9, "Salary", "Income"),
        (10, "Freelance", "Income"),
    ]
    conn.executemany(
        "INSERT INTO CATEGORIES (category_id, category_name, category_type) VALUES (?, ?, ?)",
        categories,
    )

    budgets = [
        (1, 1, 12, 2026, 8000.00),
        (1, 2, 12, 2026, 10000.00),
        (1, 3, 12, 2026, 8500.00),
        (1, 4, 12, 2026, 5000.00),
        (1, 5, 12, 2026, 5000.00),
        (1, 6, 12, 2026, 6500.00),
        (1, 7, 12, 2026, 6000.00),
    ]
    conn.executemany(
        "INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (?, ?, ?, ?, ?)",
        budgets,
    )

    transactions = [
        ("TXN-SEED-001", 1, 9, "2026-12-01", "Monthly Salary Credit - TechCorp India", 84000.00, "Income", "Net Banking", "TechCorp Payroll", None),
        ("TXN-SEED-002", 1, 10, "2026-12-14", "Freelance Analytics Consulting Payout", 15000.00, "Income", "Net Banking", "Client Retainer", None),
        ("TXN-SEED-003", 1, 1, "2026-12-01", "Swiggy Team Lunch Order", 3850.00, "Expense", "UPI", "Swiggy", None),
        ("TXN-SEED-004", 1, 1, "2026-12-08", "BigBasket Monthly Grocery Restock", 3900.00, "Expense", "Credit Card", "BigBasket", None),
        ("TXN-SEED-005", 1, 1, "2026-12-11", "Swiggy Family Dinner Feast", 2450.00, "Expense", "UPI", "Swiggy", None),
        ("TXN-SEED-006", 1, 1, "2026-12-12", "Swiggy Missing Item Refund", 700.00, "Refund", "UPI", "Swiggy", "TXN-SEED-005"),
        ("TXN-SEED-007", 1, 5, "2026-12-05", "BESCOM Electricity Bill Payment", 3200.00, "Expense", "Net Banking", "BESCOM", None),
        ("TXN-SEED-008", 1, 5, "2026-12-31", "Jio Fiber Annual Recharge", 2600.00, "Expense", "UPI", "Jio", None),
        ("TXN-SEED-009", 1, 5, "2026-12-31", "Jio Duplicate Billing Refund", 800.00, "Refund", "UPI", "Jio", "TXN-SEED-008"),
        ("TXN-SEED-010", 1, 2, "2026-12-04", "IndiGo Domestic Flight Booking", 4850.00, "Expense", "Credit Card", "IndiGo", None),
        ("TXN-SEED-011", 1, 2, "2026-12-16", "Indian Oil Petrol Refill", 1600.00, "Expense", "Debit Card", "Indian Oil", None),
        ("TXN-SEED-012", 1, 1, "2026-11-30", "Zomato Month-End Celebration Dinner", 1340.00, "Expense", "Credit Card", "Zomato", None),
        ("TXN-SEED-013", 1, 2, "2027-01-01", "Uber New Year Airport Cab", 920.00, "Expense", "UPI", "Uber", None),
    ]
    conn.executemany(
        """
        INSERT INTO TRANSACTIONS (
            transaction_id, user_id, category_id, transaction_date, description,
            amount, transaction_type, payment_method, merchant_name, refund_reference
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        transactions,
    )
    conn.commit()
    return conn


def run_check_monthly_budget_sql(
    conn: sqlite3.Connection, user_id: int, category_id: int, month: int, year: int
) -> tuple[str, str]:
    row = conn.execute(
        """
        SELECT
            c.category_name,
            mb.budget_amount,
            ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                    WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                    ELSE 0 END), 0), 2) AS net_expense
        FROM MONTHLY_BUDGET mb
        JOIN CATEGORIES c ON c.category_id = mb.category_id
        LEFT JOIN TRANSACTIONS t
          ON t.user_id = mb.user_id
         AND t.category_id = mb.category_id
         AND t.transaction_date >= printf('%04d-%02d-01', mb.budget_year, mb.budget_month)
         AND t.transaction_date < date(printf('%04d-%02d-01', mb.budget_year, mb.budget_month), '+1 month')
         AND t.transaction_type IN ('Expense', 'Refund')
        WHERE mb.user_id = ?
          AND mb.category_id = ?
          AND mb.budget_month = ?
          AND mb.budget_year = ?
        GROUP BY c.category_name, mb.budget_amount
        """,
        (user_id, category_id, month, year),
    ).fetchone()

    if row is None:
        return "No Budget Configured", "No monthly budget configured."

    cat_name = row["category_name"]
    budget_amt = float(row["budget_amount"])
    net_expense = float(row["net_expense"])

    if net_expense < budget_amt:
        status = "Within Budget"
        msg = f"{cat_name}: Within Budget. Spent INR {net_expense:,.2f} of INR {budget_amt:,.2f}."
        conn.execute(
            """
            UPDATE BUDGET_ALERTS
               SET alert_status = 'RESOLVED',
                   actual_amount = ?
             WHERE user_id = ? AND category_id = ? AND budget_month = ? AND budget_year = ? AND alert_status = 'ACTIVE'
            """,
            (net_expense, user_id, category_id, month, year),
        )
    elif net_expense == budget_amt:
        status = "Budget Fully Utilised"
        msg = f"{cat_name}: Budget Fully Utilised (100% of INR {budget_amt:,.2f})."
        conn.execute(
            """
            UPDATE BUDGET_ALERTS
               SET alert_status = 'RESOLVED',
                   actual_amount = ?
             WHERE user_id = ? AND category_id = ? AND budget_month = ? AND budget_year = ? AND alert_status = 'ACTIVE'
            """,
            (net_expense, user_id, category_id, month, year),
        )
    else:
        exceeded = round(net_expense - budget_amt, 2)
        status = "Budget Exceeded"
        msg = f"{cat_name}: Budget Exceeded. Exceeded Amount = INR {exceeded:,.2f}."
        conn.execute(
            """
            INSERT INTO BUDGET_ALERTS (
                user_id, category_id, budget_month, budget_year,
                budget_amount, actual_amount, alert_message, alert_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
            ON CONFLICT (user_id, category_id, budget_month, budget_year) DO UPDATE SET
                budget_amount = excluded.budget_amount,
                actual_amount = excluded.actual_amount,
                alert_message = excluded.alert_message,
                alert_status = 'ACTIVE'
            """,
            (user_id, category_id, month, year, budget_amt, net_expense, msg),
        )

    conn.commit()
    return status, msg


class OracleSqlParityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.conn = create_sqlite_parity_db()

    def tearDown(self) -> None:
        self.conn.close()

    def test_below_exact_and_exceeded_budget_cases(self) -> None:
        # Case A: Below Budget (Travel = 6,450 / 10,000)
        travel_status, _ = run_check_monthly_budget_sql(self.conn, 1, 2, 12, 2026)
        self.assertEqual(travel_status, "Within Budget")

        # Case B: Exact Budget + Refund Subtraction (Bills = 5,800 - 800 = 5,000 == 5,000)
        bills_status, _ = run_check_monthly_budget_sql(self.conn, 1, 5, 12, 2026)
        self.assertEqual(bills_status, "Budget Fully Utilised")

        # Case C: Exceeded Budget + Refund Subtraction (Food = 10,200 - 700 = 9,500 > 8,000)
        food_status, food_msg = run_check_monthly_budget_sql(self.conn, 1, 1, 12, 2026)
        self.assertEqual(food_status, "Budget Exceeded")
        self.assertIn("1,500.00", food_msg)

        alerts = self.conn.execute("SELECT * FROM VW_ACTIVE_BUDGET_ALERTS").fetchall()
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]["category_name"], "Food")
        self.assertAlmostEqual(alerts[0]["actual_amount"], 9500.00, places=2)
        self.assertAlmostEqual(alerts[0]["exceeded_amount"], 1500.00, places=2)

    def test_duplicate_alert_prevention_and_refund_resolution(self) -> None:
        run_check_monthly_budget_sql(self.conn, 1, 1, 12, 2026)
        run_check_monthly_budget_sql(self.conn, 1, 1, 12, 2026)

        count = self.conn.execute(
            "SELECT COUNT(*) FROM BUDGET_ALERTS WHERE user_id = 1 AND category_id = 1 AND budget_month = 12 AND budget_year = 2026"
        ).fetchone()[0]
        self.assertEqual(count, 1)

        # Insert refund bringing Food net spend from 9,500 down to 7,500 (< 8,000 budget)
        self.conn.execute(
            """
            INSERT INTO TRANSACTIONS (
                transaction_id, user_id, category_id, transaction_date, description,
                amount, transaction_type, payment_method, merchant_name, refund_reference
            ) VALUES ('TXN-TEST-REF-999', 1, 1, '2026-12-20', 'Grocery Bulk Refund', 2000.00, 'Refund', 'Credit Card', 'BigBasket', 'TXN-SEED-004')
            """
        )
        new_status, _ = run_check_monthly_budget_sql(self.conn, 1, 1, 12, 2026)
        self.assertEqual(new_status, "Within Budget")

        alert = self.conn.execute(
            "SELECT alert_status, actual_amount FROM BUDGET_ALERTS WHERE user_id = 1 AND category_id = 1"
        ).fetchone()
        self.assertEqual(alert["alert_status"], "RESOLVED")
        self.assertAlmostEqual(alert["actual_amount"], 7500.00, places=2)

    def test_views_reconcile_income_refunds_and_month_boundaries(self) -> None:
        dec = self.conn.execute(
            "SELECT * FROM VW_MONTHLY_EXPENSE_SUMMARY WHERE user_id = 1 AND tx_year = 2026 AND tx_month = 12"
        ).fetchone()
        self.assertAlmostEqual(dec["total_income"], 99000.00, places=2)
        self.assertAlmostEqual(dec["gross_expenses"], 22450.00, places=2)
        self.assertAlmostEqual(dec["total_refunds"], 1500.00, places=2)
        self.assertAlmostEqual(dec["net_expenses"], 20950.00, places=2)
        self.assertEqual(dec["total_transactions"], 11)

        # Verify VW_CATEGORY_BUDGET_VS_ACTUAL statuses match PL/SQL calculations
        statuses = {
            r["category_name"]: (r["net_expenses"], r["budget_status"])
            for r in self.conn.execute("SELECT category_name, net_expenses, budget_status FROM VW_CATEGORY_BUDGET_VS_ACTUAL").fetchall()
        }
        self.assertEqual(statuses["Food"], (9500.00, "Budget Exceeded"))
        self.assertEqual(statuses["Bills"], (5000.00, "Budget Fully Utilised"))
        self.assertEqual(statuses["Travel"], (6450.00, "Within Budget"))

    def test_schema_constraints_reject_invalid_rows(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.conn.execute(
                """
                INSERT INTO TRANSACTIONS (
                    transaction_id, user_id, category_id, transaction_date, description,
                    amount, transaction_type, payment_method, merchant_name, refund_reference
                ) VALUES ('TXN-BAD-AMT', 1, 1, '2026-12-05', 'Invalid Zero', 0, 'Expense', 'UPI', 'Swiggy', NULL)
                """
            )

        with self.assertRaises(sqlite3.IntegrityError):
            self.conn.execute(
                """
                INSERT INTO TRANSACTIONS (
                    transaction_id, user_id, category_id, transaction_date, description,
                    amount, transaction_type, payment_method, merchant_name, refund_reference
                ) VALUES ('TXN-BAD-REF', 1, 1, '2026-12-05', 'Expense cannot carry refund_reference', 100, 'Expense', 'UPI', 'Swiggy', 'TXN-SEED-003')
                """
            )

    def test_oracle_sql_artifacts_contain_required_objects(self) -> None:
        schema_sql = (DATABASE_DIR / "oracle_schema.sql").read_text(encoding="utf-8")
        for obj in ("CREATE TABLE USERS", "CREATE TABLE CATEGORIES", "CREATE TABLE TRANSACTIONS",
                    "CREATE TABLE MONTHLY_BUDGET", "CREATE TABLE BUDGET_ALERTS",
                    "CONSTRAINT pk_transactions", "CONSTRAINT fk_tx_category", "CONSTRAINT uq_alert_period",
                    "CREATE INDEX idx_tx_budget_lookup"):
            self.assertIn(obj, schema_sql)

        proc_sql = (DATABASE_DIR / "budget_procedures.sql").read_text(encoding="utf-8")
        for obj in ("CREATE OR REPLACE PACKAGE PKG_BUDGET_MGMT", "FUNCTION FN_MONTHLY_NET_EXPENSE",
                    "FUNCTION FN_BUDGET_UTILISATION", "PROCEDURE CHECK_MONTHLY_BUDGET",
                    "PROCEDURE CHECK_ALL_CATEGORIES_BUDGET", "MERGE INTO BUDGET_ALERTS",
                    "CREATE OR REPLACE PROCEDURE CHECK_MONTHLY_BUDGET"):
            self.assertIn(obj, proc_sql)

        views_sql = (DATABASE_DIR / "views.sql").read_text(encoding="utf-8")
        for obj in ("VW_MONTHLY_EXPENSE_SUMMARY", "VW_MONTHLY_SAVINGS_REPORT",
                    "VW_CATEGORY_BUDGET_VS_ACTUAL", "VW_ACTIVE_BUDGET_ALERTS",
                    "VW_PAYMENT_METHOD_METRICS"):
            self.assertIn(obj, views_sql)

        self.assertTrue((DATABASE_DIR / "test_budget_procedures.sql").exists())
        self.assertTrue((DATABASE_DIR / "load_cleaned_expenses.ctl").exists())


if __name__ == "__main__":
    unittest.main()
