import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))

from expense_categorizer import (
    categorise_transaction,
    generate_uncategorised_report,
    identify_refund,
)


class TestCategorisation(unittest.TestCase):
    def test_food_merchants(self):
        res = categorise_transaction("Swiggy Dinner Order", "Swiggy", "Expense")
        self.assertEqual(res.category, "Food")
        self.assertEqual(res.confidence, "rule")

    def test_travel_merchants(self):
        res = categorise_transaction("Uber Cab to Airport", "Uber", "Expense")
        self.assertEqual(res.category, "Travel")

    def test_shopping_merchants(self):
        res = categorise_transaction("Amazon India Electronics", "Amazon", "Expense")
        self.assertEqual(res.category, "Shopping")

    def test_bills_and_healthcare(self):
        self.assertEqual(categorise_transaction("BESCOM Electricity Bill", "BESCOM", "Expense").category, "Bills")
        self.assertEqual(categorise_transaction("Apollo Pharmacy Prescription", "Apollo", "Expense").category, "Healthcare")

    def test_uncategorised_stays_explicit(self):
        res = categorise_transaction("Local Kirana Cash Settlement", "Neighborhood Kirana", "Expense")
        self.assertEqual(res.category, "Uncategorised")
        self.assertEqual(res.confidence, "uncategorised")

    def test_income_categorisation(self):
        res = categorise_transaction("Monthly Salary Credit", "TechCorp Payroll", "Income")
        self.assertEqual(res.category, "Salary")

    def test_refund_identification_and_uncategorised_report(self):
        self.assertTrue(identify_refund("Amazon Order Return Refund", "Expense", "TXN-00100"))
        self.assertFalse(identify_refund("Monthly Salary Credit", "Income", None))

        report = generate_uncategorised_report(
            [
                {"transaction_id": "1", "transaction_date": "2026-12-08", "description": "Kirana", "merchant_name": "Kirana", "amount": 620.0, "category": "Uncategorised", "payment_method": "Cash"},
                {"transaction_id": "2", "transaction_date": "2026-12-09", "description": "Swiggy", "merchant_name": "Swiggy", "amount": 320.0, "category": "Food", "payment_method": "UPI"},
            ]
        )
        self.assertEqual(report["uncategorised_count"], 1)
        self.assertEqual(report["uncategorised_total_amount"], 620.0)


if __name__ == "__main__":
    unittest.main()
