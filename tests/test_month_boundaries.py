import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from data_cleaning import parse_valid_date
from data_validation import filter_month_transactions


class TestMonthBoundaries(unittest.TestCase):
    def test_first_and_last_day_boundaries(self):
        txs = [
            {"transaction_id": "1", "transaction_date": "2026-10-31", "amount": 500, "transaction_type": "Expense", "category": "Food"},
            {"transaction_id": "2", "transaction_date": "2026-11-01", "amount": 600, "transaction_type": "Expense", "category": "Food"},
            {"transaction_id": "3", "transaction_date": "2026-11-30", "amount": 700, "transaction_type": "Expense", "category": "Food"},
            {"transaction_id": "4", "transaction_date": "2026-12-01", "amount": 800, "transaction_type": "Expense", "category": "Food"},
        ]
        nov = filter_month_transactions(txs, 2026, 11)
        self.assertEqual([t["transaction_id"] for t in nov], ["2", "3"])

    def test_leap_year_date_validation(self):
        self.assertEqual(parse_valid_date("2024-02-29"), "2024-02-29")
        self.assertIsNone(parse_valid_date("2025-02-29"))


if __name__ == "__main__":
    unittest.main()
