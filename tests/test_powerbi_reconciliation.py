from __future__ import annotations

import csv
import json
import sqlite3
import unittest
from pathlib import Path

from python.data_validation import compute_monthly_summary
from python.export_powerbi_tables import (
    DEFAULT_MONTHLY_BUDGETS,
    export_powerbi_star_schema,
)
from tests.test_oracle_sql_parity import create_sqlite_parity_db

ROOT_DIR = Path(__file__).resolve().parent.parent
CLEANED_CSV = ROOT_DIR / "dataset" / "cleaned_expenses.csv"
POWERBI_DIR = ROOT_DIR / "powerbi"
POWERBI_DATA_DIR = POWERBI_DIR / "data"


def load_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


class TestPowerBIReconciliation(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        export_powerbi_star_schema(CLEANED_CSV, POWERBI_DATA_DIR)
        cls.dim_date = load_csv(POWERBI_DATA_DIR / "dim_date.csv")
        cls.dim_category = load_csv(POWERBI_DATA_DIR / "dim_category.csv")
        cls.fact_tx = load_csv(POWERBI_DATA_DIR / "fact_transactions.csv")
        cls.fact_budget = load_csv(POWERBI_DATA_DIR / "fact_monthly_budget.csv")
        cls.fact_alerts = load_csv(POWERBI_DATA_DIR / "fact_budget_alerts.csv")
        cls.cleaned_rows = load_csv(CLEANED_CSV)

    def test_star_schema_referential_integrity(self) -> None:
        date_keys = {r["Date"] for r in self.dim_date}
        cat_keys = {int(r["category_id"]) for r in self.dim_category}

        self.assertEqual(len(date_keys), len(self.dim_date), "DimDate[Date] must be unique")
        self.assertEqual(len(cat_keys), len(self.dim_category), "DimCategory[category_id] must be unique")

        for tx in self.fact_tx:
            self.assertIn(tx["transaction_date"], date_keys)
            self.assertIn(int(tx["category_id"]), cat_keys)

        for b in self.fact_budget:
            self.assertIn(b["budget_start_date"], date_keys)
            self.assertIn(int(b["category_id"]), cat_keys)

        for a in self.fact_alerts:
            self.assertIn(a["budget_start_date"], date_keys)
            self.assertIn(int(a["category_id"]), cat_keys)

    def test_powerbi_sqlite_dax_parity_matches_cleaned_csv_all_months(self) -> None:
        conn = sqlite3.connect(":memory:")
        conn.row_factory = sqlite3.Row
        conn.executescript(
            """
            CREATE TABLE DimDate (
                Date TEXT PRIMARY KEY,
                Year INTEGER,
                Quarter TEXT,
                MonthNumber INTEGER,
                MonthName TEXT,
                YearMonth TEXT,
                Day INTEGER
            );
            CREATE TABLE DimCategory (
                category_id INTEGER PRIMARY KEY,
                category_name TEXT UNIQUE,
                category_type TEXT
            );
            CREATE TABLE FactTransactions (
                transaction_id TEXT PRIMARY KEY,
                transaction_date TEXT REFERENCES DimDate(Date),
                amount REAL,
                transaction_type TEXT,
                category_id INTEGER REFERENCES DimCategory(category_id),
                payment_method TEXT,
                merchant_name TEXT,
                amount_bucket TEXT
            );
            CREATE TABLE FactMonthlyBudget (
                budget_id INTEGER PRIMARY KEY,
                category_id INTEGER REFERENCES DimCategory(category_id),
                budget_month INTEGER,
                budget_year INTEGER,
                budget_start_date TEXT REFERENCES DimDate(Date),
                budget_amount REAL
            );
            """
        )
        conn.executemany(
            "INSERT INTO DimDate VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                (r["Date"], int(r["Year"]), r["Quarter"], int(r["MonthNumber"]), r["MonthName"], r["YearMonth"], int(r["Day"]))
                for r in self.dim_date
            ],
        )
        conn.executemany(
            "INSERT INTO DimCategory VALUES (?, ?, ?)",
            [(int(r["category_id"]), r["category_name"], r["category_type"]) for r in self.dim_category],
        )
        conn.executemany(
            "INSERT INTO FactTransactions VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
                (
                    r["transaction_id"],
                    r["transaction_date"],
                    float(r["amount"]),
                    r["transaction_type"],
                    int(r["category_id"]),
                    r["payment_method"],
                    r["merchant_name"],
                    r["amount_bucket"],
                )
                for r in self.fact_tx
            ],
        )
        conn.executemany(
            "INSERT INTO FactMonthlyBudget VALUES (?, ?, ?, ?, ?, ?)",
            [
                (
                    int(r["budget_id"]),
                    int(r["category_id"]),
                    int(r["budget_month"]),
                    int(r["budget_year"]),
                    r["budget_start_date"],
                    float(r["budget_amount"]),
                )
                for r in self.fact_budget
            ],
        )

        # Verify every month across the entire Power BI model reconciles with cleaned_expenses.csv
        periods = conn.execute(
            "SELECT DISTINCT budget_year, budget_month, budget_start_date FROM FactMonthlyBudget ORDER BY budget_year, budget_month"
        ).fetchall()
        self.assertEqual(len(periods), 14)

        for p in periods:
            year, month = p["budget_year"], p["budget_month"]
            ym = f"{year:04d}-{month:02d}"
            tx_agg = conn.execute(
                """
                SELECT
                    ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Income' THEN t.amount ELSE 0 END), 0), 2) AS total_income,
                    ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount ELSE 0 END), 0), 2) AS gross_expenses,
                    ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Refund' THEN t.amount ELSE 0 END), 0), 2) AS total_refunds,
                    ROUND(COALESCE(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                            WHEN t.transaction_type = 'Refund' THEN -t.amount ELSE 0 END), 0), 2) AS net_expenses,
                    COUNT(*) AS tx_count
                FROM FactTransactions t
                JOIN DimDate d ON d.Date = t.transaction_date
                WHERE d.YearMonth = ?
                """,
                (ym,),
            ).fetchone()
            budget_total = conn.execute(
                """
                SELECT ROUND(COALESCE(SUM(b.budget_amount), 0), 2)
                FROM FactMonthlyBudget b
                JOIN DimDate d ON d.Date = b.budget_start_date
                WHERE d.YearMonth = ?
                """,
                (ym,),
            ).fetchone()[0]

            expected = compute_monthly_summary(self.cleaned_rows, DEFAULT_MONTHLY_BUDGETS, year, month)
            self.assertAlmostEqual(tx_agg["total_income"], expected["total_income"], places=2)
            self.assertAlmostEqual(tx_agg["gross_expenses"], expected["gross_expenses"], places=2)
            self.assertAlmostEqual(tx_agg["total_refunds"], expected["total_refunds"], places=2)
            self.assertAlmostEqual(tx_agg["net_expenses"], expected["net_expenses"], places=2)
            self.assertAlmostEqual(budget_total, expected["total_budget"], places=2)
            self.assertEqual(tx_agg["tx_count"], expected["transaction_count"])

        # Specifically assert December 2026 benchmark values & breach alerts
        dec_breaches = [a for a in self.fact_alerts if a["budget_year"] == "2026" and a["budget_month"] == "12"]
        self.assertEqual(sorted(b["category_name"] for b in dec_breaches), ["Food", "Shopping"])
        conn.close()

    def test_powerbi_dax_logic_matches_oracle_seed_results(self) -> None:
        # Run the exact DAX aggregation rules against the Oracle seed DB from test_oracle_sql_parity.py
        oracle_conn = create_sqlite_parity_db()
        txs = [
            dict(r)
            for r in oracle_conn.execute(
                """
                SELECT t.transaction_date, t.amount, t.transaction_type, c.category_name AS category
                FROM TRANSACTIONS t
                JOIN CATEGORIES c ON c.category_id = t.category_id
                """
            ).fetchall()
        ]
        oracle_budgets = {
            r["category_name"]: float(r["budget_amount"])
            for r in oracle_conn.execute(
                """
                SELECT c.category_name, mb.budget_amount
                FROM MONTHLY_BUDGET mb
                JOIN CATEGORIES c ON c.category_id = mb.category_id
                WHERE mb.budget_year = 2026 AND mb.budget_month = 12
                """
            ).fetchall()
        }
        oracle_view_summary = oracle_conn.execute(
            "SELECT * FROM VW_MONTHLY_EXPENSE_SUMMARY WHERE user_id = 1 AND tx_year = 2026 AND tx_month = 12"
        ).fetchone()

        pbi_eval = compute_monthly_summary(txs, oracle_budgets, 2026, 12)
        self.assertAlmostEqual(pbi_eval["total_income"], oracle_view_summary["total_income"], places=2)
        self.assertAlmostEqual(pbi_eval["gross_expenses"], oracle_view_summary["gross_expenses"], places=2)
        self.assertAlmostEqual(pbi_eval["total_refunds"], oracle_view_summary["total_refunds"], places=2)
        self.assertAlmostEqual(pbi_eval["net_expenses"], oracle_view_summary["net_expenses"], places=2)

        cat_map = {c["category"]: c for c in pbi_eval["category_breakdown"]}
        self.assertEqual((cat_map["Food"]["net_expenses"], cat_map["Food"]["status"]), (9500.0, "Budget Exceeded"))
        self.assertEqual((cat_map["Bills"]["net_expenses"], cat_map["Bills"]["status"]), (5000.0, "Budget Fully Utilised"))
        self.assertEqual((cat_map["Travel"]["net_expenses"], cat_map["Travel"]["status"]), (6450.0, "Within Budget"))
        oracle_conn.close()

    def test_powerbi_artifacts_and_theme_json_are_complete(self) -> None:
        theme = json.loads((POWERBI_DIR / "ExpenseIQ_Theme.json").read_text(encoding="utf-8"))
        self.assertIn("dataColors", theme)
        self.assertIn("#2563EB", theme["dataColors"])
        self.assertIn("#EA580C", theme["dataColors"])

        dax_md = (POWERBI_DIR / "dax_measures.md").read_text(encoding="utf-8")
        for measure in (
            "Total Income =",
            "Gross Expenses =",
            "Total Refunds =",
            "Net Expenses =",
            "Remaining Budget =",
            "Budget Utilisation % =",
            "Savings =",
            "Savings Rate % =",
            "Previous Month Expenses =",
            "Month-over-Month Change % =",
            "Average Daily Spending =",
            "Budget Breach Count =",
            "Category Share % =",
            "Category Spend Rank =",
            "Highest Spending Category =",
            "Budget Status Label =",
        ):
            self.assertIn(measure, dax_md)

        model_md = (POWERBI_DIR / "data_model.md").read_text(encoding="utf-8")
        for item in ("DimDate", "DimCategory", "FactTransactions", "FactMonthlyBudget", "FactBudgetAlerts", "Date Hierarchy"):
            self.assertIn(item, model_md)

        guide_md = (POWERBI_DIR / "dashboard_guide.md").read_text(encoding="utf-8")
        for page in ("Financial Overview", "Category Analysis", "Transaction Analysis", "Budget Monitoring", "Drill-Through", "ExpenseIQ_Analytics.pbix"):
            self.assertIn(page, guide_md)

        pq_script = (POWERBI_DIR / "power_query_m.pq").read_text(encoding="utf-8")
        for token in ("pDataFolder", "dim_date.csv", "fact_transactions.csv", "fact_monthly_budget.csv", "Oracle.Database"):
            self.assertIn(token, pq_script)


if __name__ == "__main__":
    unittest.main()
