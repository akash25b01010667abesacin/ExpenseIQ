# Power BI DAX Measures — ExpenseIQ Personal Finance & Budget Analytics

All 22 measures below live inside the dedicated `_Measures` table and reproduce the exact business logic from `database/budget_procedures.sql`, `database/views.sql`, and `python/data_validation.py`.

---

## Folder 01: Core Cashflow

### 1. Total Income
```dax
Total Income =
CALCULATE(
    SUM(FactTransactions[amount]),
    FactTransactions[transaction_type] = "Income"
)
```
**Format:** `₹#,##0.00` — Sums `Income` credits only; strictly excludes `Expense` and `Refund` records.

### 2. Gross Expenses
```dax
Gross Expenses =
CALCULATE(
    SUM(FactTransactions[amount]),
    FactTransactions[transaction_type] = "Expense"
)
```
**Format:** `₹#,##0.00` — Total outgoing spending before subtracting refunds.

### 3. Total Refunds
```dax
Total Refunds =
CALCULATE(
    SUM(FactTransactions[amount]),
    FactTransactions[transaction_type] = "Refund"
)
```
**Format:** `₹#,##0.00` — Tracks `Refund` transactions separately so they never inflate income.

### 4. Net Expenses
```dax
Net Expenses =
COALESCE([Gross Expenses], 0) - COALESCE([Total Refunds], 0)
```
**Format:** `₹#,##0.00` — Canonical net spending metric used across budgets, MoM trends, and category rankings.

### 5. Savings
```dax
Savings =
COALESCE([Total Income], 0) - [Net Expenses]
```
**Format:** `₹#,##0.00` — Monthly retained surplus (`Total Income - Net Expenses`).

### 6. Savings Rate %
```dax
Savings Rate % =
DIVIDE([Savings], [Total Income], 0)
```
**Format:** `0.0%` — Percentage of monthly income saved.

---

## Folder 02: Budget Monitoring

### 7. Total Monthly Budget
```dax
Total Monthly Budget =
SUM(FactMonthlyBudget[budget_amount])
```
**Format:** `₹#,##0.00` — Allocated spending cap in the active `DimDate` / `DimCategory` filter context.

### 8. Remaining Budget
```dax
Remaining Budget =
[Total Monthly Budget] - [Net Expenses]
```
**Format:** `₹#,##0.00` — Positive values indicate remaining headroom; negative values indicate overspend.

### 9. Budget Utilisation %
```dax
Budget Utilisation % =
DIVIDE([Net Expenses], [Total Monthly Budget], 0)
```
**Format:** `0.0%` — Matches Oracle `PKG_BUDGET_MGMT.FN_BUDGET_UTILISATION`.

### 10. Exceeded Amount
```dax
Exceeded Amount =
VAR OverAmount = [Net Expenses] - [Total Monthly Budget]
RETURN
IF([Total Monthly Budget] > 0 && OverAmount > 0, OverAmount, 0)
```
**Format:** `₹#,##0.00` — Amount over budget for breached categories (`0` when within budget).

### 11. Budget Breach Count
```dax
Budget Breach Count =
COUNTROWS(
    FILTER(
        VALUES(DimCategory[category_name]),
        VAR CatBudget = CALCULATE([Total Monthly Budget])
        VAR CatNet = CALCULATE([Net Expenses])
        RETURN CatBudget > 0 && CatNet > CatBudget
    )
)
```
**Format:** Whole Number (`#,##0`) — Counts distinct categories where `Net Expenses > Total Monthly Budget`.

### 12. Active Alert Count
```dax
Active Alert Count =
CALCULATE(
    COUNTROWS(FactBudgetAlerts),
    FactBudgetAlerts[alert_status] = "ACTIVE"
)
```
**Format:** Whole Number (`#,##0`) — Reconciles with `VW_ACTIVE_BUDGET_ALERTS`.

---

## Folder 03: Time Intelligence

### 13. Previous Month Expenses
```dax
Previous Month Expenses =
CALCULATE(
    [Net Expenses],
    DATEADD(DimDate[Date], -1, MONTH)
)
```
**Format:** `₹#,##0.00` — Requires `DimDate` marked as Date Table on `DimDate[Date]`.

### 14. MoM Expense Change
```dax
MoM Expense Change =
[Net Expenses] - [Previous Month Expenses]
```
**Format:** `+₹#,##0.00;-₹#,##0.00;₹0.00`

### 15. Month-over-Month Change %
```dax
Month-over-Month Change % =
DIVIDE(
    [Net Expenses] - [Previous Month Expenses],
    [Previous Month Expenses],
    0
)
```
**Format:** `+0.0%;-0.0%;0.0%`

### 16. Average Daily Spending
```dax
Average Daily Spending =
VAR DaysInPeriod = COUNTROWS(VALUES(DimDate[Date]))
RETURN
DIVIDE([Net Expenses], DaysInPeriod, 0)
```
**Format:** `₹#,##0.00` — Divides net expenses by calendar days in the selected filter window.

---

## Folder 04: Category & Transaction Analytics

### 17. Transaction Count
```dax
Transaction Count =
COUNTROWS(FactTransactions)
```
**Format:** `#,##0`

### 18. Expense Transaction Count
```dax
Expense Transaction Count =
CALCULATE(
    COUNTROWS(FactTransactions),
    FactTransactions[transaction_type] = "Expense"
)
```
**Format:** `#,##0`

### 19. Category Share %
```dax
Category Share % =
VAR AllCatExpenses =
    CALCULATE(
        [Net Expenses],
        ALLSELECTED(DimCategory[category_name])
    )
RETURN
DIVIDE([Net Expenses], AllCatExpenses, 0)
```
**Format:** `0.0%` — Matches Oracle `RATIO_TO_REPORT` over active category selections.

### 20. Category Spend Rank
```dax
Category Spend Rank =
IF(
    ISINSCOPE(DimCategory[category_name]) && [Net Expenses] > 0,
    RANKX(
        FILTER(
            ALLSELECTED(DimCategory[category_name]),
            CALCULATE([Net Expenses]) > 0
        ),
        [Net Expenses],
        ,
        DESC,
        DENSE
    )
)
```
**Format:** `#,##0` — Matches Oracle `DENSE_RANK() OVER (ORDER BY net_spend DESC)`.

### 21. Highest Spending Category
```dax
Highest Spending Category =
VAR TopCat =
    TOPN(
        1,
        FILTER(
            VALUES(DimCategory[category_name]),
            [Net Expenses] > 0
        ),
        [Net Expenses],
        DESC
    )
RETURN
COALESCE(CONCATENATEX(TopCat, DimCategory[category_name], ", "), "None")
```
**Format:** Text — Displays the top spending category dynamically in Page 2 KPI Card.

---

## Folder 05: Conditional Formatting & Status

### 22. Budget Status Label & Colour
```dax
Budget Status Label =
VAR B = [Total Monthly Budget]
VAR N = [Net Expenses]
RETURN
SWITCH(
    TRUE(),
    B <= 0, "No Budget Configured",
    N < B, "Within Budget",
    N = B, "Budget Fully Utilised",
    "Budget Exceeded"
)

Budget Status Color =
SWITCH(
    [Budget Status Label],
    "Within Budget", "#16A34A",
    "Budget Fully Utilised", "#2563EB",
    "Budget Exceeded", "#EA580C",
    "#64748B"
)
```
**Usage:** Bind **Conditional Formatting -> Field value -> `[Budget Status Color]`** on matrix rows, bar visuals, and KPI callouts so breached categories highlight in ExpenseIQ Orange (`#EA580C`).
