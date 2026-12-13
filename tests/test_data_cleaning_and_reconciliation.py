import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from data_cleaning import clean_expenses_csv
from data_validation import reconcile_monthly_totals


class TestDataCleaningAndReconciliation(unittest.TestCase):
    def setUp(self):
        self.root = Path(__file__).resolve().parent.parent
        self.sample_csv = self.root / "dataset" / "sample_expenses.csv"
        self.cleaned_csv = self.root / "dataset" / "cleaned_expenses.csv"

    def test_sample_dataset_has_over_500_expense_records(self):
        with self.cleaned_csv.open("r", encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        expense_rows = [r for r in rows if r["transaction_type"] == "Expense"]
        self.assertGreaterEqual(len(expense_rows), 500)
        self.assertGreaterEqual(len(rows), 550)

    def test_cleaning_pipeline_catches_duplicates_invalid_amounts_and_dates(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            raw_path = Path(tmpdir) / "raw.csv"
            out_path = Path(tmpdir) / "cleaned.csv"
            uncat_path = Path(tmpdir) / "uncat.csv"
            raw_path.write_text(
                "\n".join(
                    [
                        "transaction_id,transaction_date,description,amount,transaction_type,category,payment_method,merchant_name,refund_reference,notes",
                        "T1,2026-12-01,Swiggy Lunch,420.00,Expense,,UPI,Swiggy,,missing category",
                        "T2,2026-12-01,Swiggy Lunch,420.00,Expense,Food,UPI,Swiggy,,exact duplicate",
                        "T3,2026-12-02,Amazon Order Return Refund,300.00,Expense,Shopping,UPI,Amazon,T1,refund identified via keyword & ref",
                        "T4,2026-12-03,Local Kirana Store,250.00,Expense,,,Local Kirana,,uncategorised",
                        "T5,2026-12-04,Invalid Negative,-99.00,Expense,Food,UPI,Swiggy,,bad amount",
                        "T6,2026-13-40,Invalid Date,150.00,Expense,Food,UPI,Swiggy,,bad date",
                    ]
                ),
                encoding="utf-8",
            )

            cleaned, report = clean_expenses_csv(raw_path, out_path, uncat_path)
            self.assertEqual(report.total_imported_records, 6)
            self.assertEqual(report.valid_records, 3)
            self.assertEqual(report.duplicate_records, 1)
            self.assertEqual(report.invalid_amounts, 1)
            self.assertEqual(report.invalid_dates, 1)
            self.assertEqual(report.refund_transactions, 1)
            self.assertEqual(report.uncategorised_transactions, 1)
            self.assertEqual(report.uncategorised_report["uncategorised_count"], 1)

            by_id = {r["transaction_id"]: r for r in cleaned}
            self.assertEqual(by_id["T1"]["category"], "Food")
            self.assertEqual(by_id["T3"]["transaction_type"], "Refund")
            self.assertEqual(by_id["T4"]["category"], "Uncategorised")
            self.assertTrue(uncat_path.exists())

    def test_monthly_totals_reconcile_with_source_csv(self):
        result = reconcile_monthly_totals(self.sample_csv, self.cleaned_csv)
        self.assertTrue(result["reconciled"], f"Mismatches found: {result['mismatches']}")
        self.assertGreaterEqual(result["months_checked"], 13)
        self.assertEqual(result["mismatches"], [])


if __name__ == "__main__":
    unittest.main()
