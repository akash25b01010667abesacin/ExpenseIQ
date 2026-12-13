"""
ExpenseIQ — Realistic Indian Personal Finance Dataset Generator
=================================================================
Generates 550+ realistic INR transactions across 13 months (2025-12 to 2026-12)
plus all 10 special data-quality & financial-logic test cases:
  1. Missing category (auto-categorised via rules)
  2. Duplicate transaction (detected & deduplicated)
  3. Refund transaction (subtracted from Gross Expenses, never Income)
  4. Uncategorised transaction (preserved visibly for manual assignment)
  5. Month-end transaction (2026-11-30, 2026-12-31)
  6. Leap-year date (2024-02-29)
  7. Invalid amounts (-450.00, 0.00) & invalid date (2026-13-45)
  8. Budget exceeding transaction (Dec 2026 Food & Shopping breaches)
  9. First day of month transaction (2026-12-01)
  10. Last day of month transaction (2026-11-30, 2026-12-31)
"""

from __future__ import annotations

import csv
import random
from pathlib import Path


MERCHANTS = {
    "Food": [
        ("Swiggy", "Swiggy Food Delivery", (180, 720)),
        ("Zomato", "Zomato Dinner Order", (210, 890)),
        ("BigBasket", "BigBasket Weekly Groceries", (650, 2400)),
        ("Blinkit", "Blinkit Express Grocery", (140, 620)),
        ("DMart", "DMart Household & Provisions", (950, 3200)),
        ("Haldiram", "Haldiram Snacks & Sweets", (240, 680)),
        ("Starbucks", "Starbucks Coffee", (290, 560)),
    ],
    "Travel": [
        ("Uber", "Uber Cab Ride", (120, 480)),
        ("Ola", "Ola Auto & Cab", (90, 390)),
        ("Rapido", "Rapido Bike Taxi", (45, 160)),
        ("Delhi Metro", "DMRC Metro Smart Card Recharge", (200, 600)),
        ("Indian Oil", "Indian Oil Petrol Refill", (500, 2200)),
        ("IRCTC", "IRCTC Train Ticket Booking", (450, 2400)),
    ],
    "Shopping": [
        ("Amazon", "Amazon India Order", (450, 3800)),
        ("Flipkart", "Flipkart Marketplace Purchase", (399, 3200)),
        ("Myntra", "Myntra Apparel Purchase", (699, 2900)),
        ("Croma", "Croma Electronics Accessories", (899, 4500)),
        ("Nykaa", "Nykaa Personal Care", (350, 1450)),
    ],
    "Entertainment": [
        ("Netflix", "Netflix Monthly Subscription", (499, 649)),
        ("Spotify", "Spotify Premium Plan", (119, 179)),
        ("Prime Video", "Amazon Prime Membership", (299, 299)),
        ("BookMyShow", "BookMyShow Movie Tickets", (380, 980)),
        ("PVR Cinemas", "PVR IMAX Tickets & Popcorn", (480, 1250)),
    ],
    "Bills": [
        ("BESCOM", "BESCOM Electricity Bill Payment", (1150, 2850)),
        ("Jio", "Jio Mobile & Fiber Recharge", (599, 999)),
        ("Airtel", "Airtel Postpaid Bill", (499, 899)),
        ("BWSSB", "Water Bill Payment", (320, 680)),
        ("Indane Gas", "Indane LPG Cylinder Booking", (850, 950)),
    ],
    "Healthcare": [
        ("Apollo Pharmacy", "Apollo Pharmacy Medicines", (240, 1450)),
        ("Tata 1mg", "Tata 1mg Prescription Order", (320, 1680)),
        ("Thyrocare", "Thyrocare Preventive Health Check", (899, 2200)),
        ("City Medical Store", "Medical Store First Aid", (150, 640)),
    ],
    "Education": [
        ("Udemy", "Udemy Technical Course", (449, 1299)),
        ("Coursera", "Coursera Certification Fee", (1499, 3200)),
        ("Crossword", "Crossword Technical Books", (380, 1250)),
        ("IIT Portal", "College Exam & Semester Fee", (1800, 4500)),
    ],
}

NOTES_POOL = ["", "Monthly recurring", "Verified receipt", "Personal spend", "Work commute", "Weekend order"]


def generate_dataset(output_path: Path) -> int:
    random.seed(42)
    rows = []
    txn_counter = 1

    def add_row(dt_str, desc, amt, tx_type, cat, pm, merch, refund_ref="", notes=""):
        nonlocal txn_counter
        rows.append(
            {
                "transaction_id": f"TXN-{txn_counter:05d}",
                "transaction_date": dt_str,
                "description": desc,
                "amount": amt,
                "transaction_type": tx_type,
                "category": cat,
                "payment_method": pm,
                "merchant_name": merch,
                "refund_reference": refund_ref,
                "notes": notes,
            }
        )
        txn_counter += 1

    months = [(2025, 12)] + [(2026, m) for m in range(1, 13)]
    cat_weights = (
        ["Food"] * 12
        + ["Travel"] * 8
        + ["Shopping"] * 6
        + ["Bills"] * 5
        + ["Entertainment"] * 4
        + ["Healthcare"] * 3
        + ["Education"] * 2
    )

    for yr, mo in months:
        # 1st day of month: Primary salary
        add_row(
            f"{yr}-{mo:02d}-01",
            "Monthly Salary Credit - TechCorp India",
            78000 if mo < 7 else 84000,
            "Income",
            "Salary",
            "Net Banking",
            "TechCorp Payroll",
            "",
            "Primary monthly income",
        )
        if mo % 2 == 0:
            add_row(
                f"{yr}-{mo:02d}-14",
                "Freelance Analytics Consulting Payout",
                random.choice([12500, 15000, 18500]),
                "Income",
                "Freelance",
                "Net Banking",
                "Client Retainer",
                "",
                "Analytics deliverable",
            )

        max_day = 31 if mo in (1, 3, 5, 7, 8, 10, 12) else (28 if mo == 2 else 30)

        # 40 realistic expense transactions per month -> 520+ pure expense rows
        for _ in range(40):
            cat = random.choice(cat_weights)
            merch, desc_base, (lo, hi) = random.choice(MERCHANTS[cat])
            day = random.randint(1, max_day)
            dt_str = f"{yr}-{mo:02d}-{day:02d}"
            amt = round(random.uniform(lo, hi), 2)
            pm = random.choice(["UPI", "UPI", "Credit Card", "Debit Card", "Net Banking", "Cash"])
            add_row(dt_str, desc_base, amt, "Expense", cat, pm, merch, "", random.choice(NOTES_POOL))

        if mo % 2 == 0 or (yr == 2026 and mo == 12):
            add_row(
                f"{yr}-{mo:02d}-18",
                "Amazon Order Return Refund",
                1250.00,
                "Refund",
                "Shopping",
                "UPI",
                "Amazon",
                f"TXN-{max(1, txn_counter - 10):05d}",
                "Returned damaged item",
            )

    # Special test cases
    add_row("2026-12-01", "Swiggy Team Lunch Order", 1850.00, "Expense", "", "UPI", "Swiggy", "", "Test Case 1 & 9: Missing category + 1st day of month")
    add_row("2026-12-10", "Amazon Laptop Ergonomic Stand & Hub", 4890.00, "Expense", "Shopping", "Credit Card", "Amazon", "", "Test Case 8: Budget exceeding transaction")
    add_row("2026-12-11", "Swiggy Family Dinner Feast", 2450.00, "Expense", "Food", "UPI", "Swiggy", "", "Test Case 8: Food budget breach")
    add_row("2026-12-11", "Swiggy Order Item Missing Refund", 340.00, "Refund", "Food", "UPI", "Swiggy", f"TXN-{txn_counter - 1:05d}", "Test Case 3: Refund subtracted from Food")
    add_row("2026-12-08", "Local Kirana Cash Settlement", 620.00, "Expense", "", "Cash", "Neighborhood Kirana", "", "Test Case 4: Uncategorised transaction")
    add_row("2026-12-09", "Society Miscellaneous Repair Token", 450.00, "Expense", "", "UPI", "RWA Office", "", "Test Case 4: Uncategorised transaction")
    add_row("2026-12-12", "Neighborhood Tailor Alteration", 380.00, "Expense", "", "Cash", "Master Tailor", "", "Test Case 4: Uncategorised transaction")
    add_row("2026-11-30", "Zomato Month-End Celebration Dinner", 1340.00, "Expense", "Food", "Credit Card", "Zomato", "", "Test Case 5 & 10: Last day of November")
    add_row("2026-12-31", "BESCOM Year-End Electricity Settlement", 1620.00, "Expense", "Bills", "Net Banking", "BESCOM", "", "Test Case 5 & 10: Last day of December")
    add_row("2024-02-29", "Leap Year Medical Pharmacy Purchase", 780.00, "Expense", "Healthcare", "UPI", "Apollo Pharmacy", "", "Test Case 6: Leap-year date")

    # Duplicate record (exact match of Amazon Laptop Ergonomic Stand & Hub)
    add_row("2026-12-10", "Amazon Laptop Ergonomic Stand & Hub", 4890.00, "Expense", "Shopping", "Credit Card", "Amazon", "", "Test Case 2: Duplicate record")

    # Invalid amounts & invalid date (quarantined by data_cleaning.py)
    add_row("2026-12-05", "Corrupted Negative Amount Entry", -450.00, "Expense", "Food", "UPI", "Swiggy", "", "Test Case 7: Invalid negative amount")
    add_row("2026-12-06", "Corrupted Zero Amount Entry", 0.00, "Expense", "Travel", "Cash", "Ola", "", "Test Case 7: Invalid zero amount")
    add_row("2026-13-45", "Corrupted Month Date Entry", 299.00, "Expense", "Bills", "UPI", "Jio", "", "Test Case 7: Invalid calendar date")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    return len(rows)


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    count = generate_dataset(root / "dataset" / "sample_expenses.csv")
    print(f"Generated {count} total rows in dataset/sample_expenses.csv")
