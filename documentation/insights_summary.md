# Financial Insights Summary & Demo Recording Script

## December 2026 Automated Insights (Derived from `cleaned_expenses.csv`)
- **Monthly Income:** ₹99,000.00 (Salary ₹84,000.00 + Freelance ₹15,000.00)
- **Gross Expenses:** ₹53,189.26
- **Total Refunds:** ₹1,590.00 (Amazon ₹1,250.00 + Swiggy ₹340.00)
- **Net Expenses:** ₹51,599.26 (`Gross - Refunds`)
- **Total Allocated Budget:** ₹62,000.00 · **Remaining Budget:** ₹10,400.74 (**83.2%** utilised)
- **Net Savings:** ₹47,400.74 (**47.9%** savings rate)
- **Highest Spending Category:** Food (₹17,531.64 net after ₹340.00 Swiggy refund)
- **Active Budget Breaches (`CHECK_MONTHLY_BUDGET`):**
  - **Food:** Exceeded ₹15,000.00 budget by **₹2,531.64**
  - **Shopping:** Exceeded ₹8,500.00 budget by **₹2,099.42**

---

## Demo Video Recording Script (3–4 Minutes)

1. **0:00–0:30 · Problem & Architecture Overview:** Introduce **ExpenseIQ — Take Control of Your Money**, highlighting the React + TypeScript UI, Python cleaning/categorisation pipeline, Oracle SQL/PLSQL budget validation, FastAPI backend, and Power BI analytics model.
2. **0:30–1:20 · Financial Overview Dashboard:** Walk through the 6 dynamically computed KPI cards (Income, Net Expenses with Gross/Refund breakdown, Remaining Budget, Savings, Transactions, Utilisation %), toggle the 6M/12M Spending Trend, click a slice on the Category Donut chart, and review automated Financial Insights.
3. **1:20–2:05 · Transactions & Refund Logic:** Open the Transactions ledger, filter by type `Refund`, show how refunds subtract from Gross Expenses rather than inflating Income, and add/edit a transaction using live keyword auto-categorisation.
4. **2:05–2:45 · Categories & PL/SQL Budget Breach Detection:** Open Categories to resolve an `Uncategorised` transaction, then open Monthly Budget and trigger **Run Budget Breach Check** to demonstrate deduplicated `BUDGET_ALERTS` for Food and Shopping.
5. **2:45–3:30 · CSV Pipeline, Data Quality & Reports:** Open Import CSV, run the validation test batch showing quarantined duplicates/invalid amounts, and export the Monthly Budget vs Actual CSV report alongside the Power BI DAX documentation.
