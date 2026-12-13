import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from data_validation import compute_monthly_summary, evaluate_budget_status


class TestBudgetValidation(unittest.TestCase):
    def test_within_budget(self):
        self.assertEqual(evaluate_budget_status(8000.0, 6500.0), "Within Budget")

    def test_fully_utilised(self):
        self.assertEqual(evaluate_budget_status(8000.0, 8000.0), "Budget Fully Utilised")

    def test_budget_exceeded(self):
        self.assertEqual(evaluate_budget_status(8000.0, 9500.0), "Budget Exceeded")

    def test_monthly_summary_flags_exceeded_amount(self):
        txs = [
            {"transaction_date": "2026-12-10", "amount": 9500.0, "transaction_type": "Expense", "category": "Food"},
        ]
        summary = compute_monthly_summary(txs, {"Food": 8000.0}, 2026, 12)
        food = summary["category_breakdown"][0]
        self.assertEqual(food["status"], "Budget Exceeded")
        self.assertEqual(food["exceeded_amount"], 1500.0)


if __name__ == "__main__":
    unittest.main()
