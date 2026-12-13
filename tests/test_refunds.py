import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from data_validation import compute_monthly_summary


class TestRefundCalculations(unittest.TestCase):
    def test_refund_subtracted_from_expenses_not_added_to_income(self):
        txs = [
            {"transaction_date": "2026-12-01", "amount": 50000.0, "transaction_type": "Income", "category": "Salary"},
            {"transaction_date": "2026-12-05", "amount": 4000.0, "transaction_type": "Expense", "category": "Shopping"},
            {"transaction_date": "2026-12-08", "amount": 1200.0, "transaction_type": "Refund", "category": "Shopping"},
        ]
        budgets = {"Shopping": 5000.0}
        summary = compute_monthly_summary(txs, budgets, 2026, 12)

        self.assertEqual(summary["total_income"], 50000.0)
        self.assertEqual(summary["gross_expenses"], 4000.0)
        self.assertEqual(summary["total_refunds"], 1200.0)
        self.assertEqual(summary["net_expenses"], 2800.0)
        self.assertEqual(summary["remaining_budget"], 2200.0)
        self.assertEqual(summary["savings_amount"], 47200.0)


if __name__ == "__main__":
    unittest.main()
