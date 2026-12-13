# KPI Definitions & Canonical Formulas

All metrics follow identical arithmetic across Python, Oracle SQL/PLSQL, FastAPI/Express APIs, and Power BI DAX.

| KPI | Formula | Notes |
| :--- | :--- | :--- |
| **Total Monthly Income** | `SUM(amount WHERE type = 'Income')` | Excludes `Expense` and `Refund` records. |
| **Gross Expenses** | `SUM(amount WHERE type = 'Expense')` | Total outgoing spend before refund deductions. |
| **Total Refunds** | `SUM(amount WHERE type = 'Refund')` | Never counted as Income. |
| **Net Expenses** | `Gross Expenses - Total Refunds` | Canonical spend used for budgets and trends. |
| **Remaining Budget** | `Total Monthly Budget - Net Expenses` | Negative values indicate an overall overrun. |
| **Budget Utilisation %** | `(Net Expenses / Total Monthly Budget) * 100` | Returns `0%` when budget is `0`. |
| **Savings Amount** | `Total Income - Net Expenses` | Net monthly cashflow retained. |
| **Savings Rate %** | `(Savings Amount / Total Income) * 100` | Share of income saved in the selected month. |
| **Month-over-Month Change %** | `((Current Net - Prev Net) / Prev Net) * 100` | Compares selected month `[start, end)` against prior month. |
| **Date Boundary Rule** | `transaction_date >= YYYY-MM-01 AND transaction_date < next_month-01` | Prevents month-end & leap-year boundary errors. |
