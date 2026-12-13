# ExpenseIQ Power BI Desktop Implementation & `.pbix` Creation Guide
**Report Title:** Personal Finance & Expense Analytics (`ExpenseIQ_Analytics.pbix`)

> **Environment Note:** Power BI Desktop is a Windows desktop application and is not installed in this Linux container, so no binary `.pbix` archive can be compiled directly inside the sandbox. All star-schema CSV datasets (`powerbi/data/*.csv`), Power Query M scripts (`powerbi/power_query_m.pq`), 22 DAX measures (`powerbi/dax_measures.md`), custom JSON theme (`powerbi/ExpenseIQ_Theme.json`), and reconciliation benchmarks below are ready for direct import into Power BI Desktop.

---

## 1. Global Slicers (Synced Across Pages 1–4)
Place a clean dark-navy left or top slicer bar across **Pages 1–4** and sync via **View -> Sync Slicers**:
1. **Year Slicer** (`DimDate[Year]`, Dropdown / Tile) — Default: `2026`
2. **Month Slicer** (`DimDate[MonthName]`, Dropdown sorted by `MonthNumber`) — Default: `Dec`
3. **Date Range Slicer** (`DimDate[Date]`, Between slider)
4. **Category Slicer** (`DimCategory[category_name]`, Multi-select dropdown)
5. **Payment Method Slicer** (`FactTransactions[payment_method]`, Dropdown: `UPI`, `Cash`, `Debit Card`, `Credit Card`, `Net Banking`)
6. **Transaction Type Slicer** (`FactTransactions[transaction_type]`, Tile: `Income`, `Expense`, `Refund`) — *Note: turn off Sync on Page 1 & Page 4 KPI cards if you want KPIs to keep showing Income + Net Expenses simultaneously.*

---

## 2. Four Dashboard Pages + Custom Tooltip

### Page 1: `Financial Overview`
- **Top KPI Row (6 Cards):**
  1. `[Total Income]` (Accent Blue `#2563EB`)
  2. `[Net Expenses]` (Accent Purple `#7C3AED`)
  3. `[Remaining Budget]` (Green `#16A34A` when `>= 0`, Orange `#EA580C` when `< 0`)
  4. `[Savings]` with `[Savings Rate %]` subtitle
  5. `[Budget Utilisation %]`
  6. `[Transaction Count]` with `[Month-over-Month Change %]` callout
- **Visual A — Monthly Spending Trend (Line Chart):**
  - X-Axis: `DimDate[Date Hierarchy]` (`Year` -> `Quarter` -> `MonthName` -> `Day`) with **Drill-Down enabled**
  - Y-Axis: `[Net Expenses]` and `[Previous Month Expenses]` (dashed comparison line)
- **Visual B — Income vs Expenses (Clustered Column Chart):**
  - X-Axis: `DimDate[YearMonth]` (sorted by `YearMonthSort`)
  - Y-Axis: `[Total Income]` (`#16A34A`) and `[Net Expenses]` (`#2563EB`)
- **Visual C — Category Distribution (Donut Chart):**
  - Legend: `DimCategory[category_name]` (Visual filter: `DimCategory[category_type] = "Expense"`)
  - Values: `[Net Expenses]`
  - Tooltips: `[Gross Expenses]`, `[Total Refunds]`, `[Net Expenses]`, `[Category Share %]`

### Page 2: `Category Analysis`
- **Top Highlight KPI Cards (4 Cards):**
  1. `[Highest Spending Category]`
  2. `[Net Expenses]`
  3. `[Total Refunds]`
  4. `[Average Daily Spending]`
- **Visual A — Category Net Spend Ranking (Horizontal Bar Chart):**
  - Y-Axis: `DimCategory[category_name]`
  - X-Axis: `[Net Expenses]` sorted descending, Data colour bound to `[Budget Status Color]`
- **Visual B — Category Budget vs Actual (Clustered Bar Chart):**
  - Y-Axis: `DimCategory[category_name]` (filter `DimCategory[category_type] = "Expense"`)
  - X-Axis: `[Total Monthly Budget]` (`#94A3B8`) vs `[Net Expenses]` (`#2563EB`)
- **Visual C — Category Financial Matrix (Matrix Table):**
  - Rows: `DimCategory[category_name]`
  - Values: `[Category Spend Rank]`, `[Gross Expenses]`, `[Total Refunds]`, `[Net Expenses]`, `[Category Share %]`, `[Total Monthly Budget]`, `[Remaining Budget]`, `[Budget Utilisation %]`, `[Budget Status Label]`
  - Conditional formatting: Apply `[Budget Status Color]` background/font highlight on `[Budget Status Label]`.
- **Drill-Through Configuration (Page 2 -> Page 3):**
  - Right-clicking any category bar or matrix row lets users **Drill through -> Transaction Analysis** filtered to that category.

### Page 3: `Transaction Analysis`
- **Drill-Through Setup:**
  - Drag `DimCategory[category_name]` into **Drill-through -> Add drill-through fields here** (Keep all filters: **On**).
  - Power BI automatically inserts a **Back** arrow button in the top-left corner.
- **Visual A — Transaction Detail Ledger (Table):**
  - Columns: `FactTransactions[transaction_id]`, `FactTransactions[transaction_date]`, `FactTransactions[description]`, `FactTransactions[merchant_name]`, `DimCategory[category_name]`, `FactTransactions[transaction_type]`, `FactTransactions[payment_method]`, `FactTransactions[amount]`, `FactTransactions[refund_reference]`
  - Conditional highlight: Highlight `Refund` rows in Green (`#DCFCE7`) and `Income` rows in Blue (`#DBEAFE`).
- **Visual B — Top 10 Merchants by Net Spend (Horizontal Bar Chart):**
  - Y-Axis: `FactTransactions[merchant_name]` (Visual filter: **Top N = 10** by `[Net Expenses]`)
  - X-Axis: `[Net Expenses]`
- **Visual C — Payment Method Split (Treemap / Donut):**
  - Category: `FactTransactions[payment_method]`
  - Values: `[Net Expenses]`, Tooltip: `[Transaction Count]`, `[Gross Expenses]`, `[Total Refunds]`
- **Visual D — Expense Amount Distribution (Clustered Column Histogram):**
  - X-Axis: `FactTransactions[amount_bucket]` (Filter `transaction_type = "Expense"`): `₹0 – ₹500`, `₹501 – ₹1,500`, `₹1,501 – ₹3,000`, `₹3,000+`
  - Y-Axis: `[Expense Transaction Count]` & `[Net Expenses]`

### Page 4: `Budget Monitoring`
- **Top KPI Row (5 Cards):**
  1. `[Total Monthly Budget]`
  2. `[Net Expenses]`
  3. `[Remaining Budget]`
  4. `[Budget Utilisation %]`
  5. `[Budget Breach Count]`
- **Visual A — Overall Budget Utilisation Gauge:**
  - Value: `[Budget Utilisation %]`
  - Minimum: `0%`, Target: `100%`, Maximum: `150%`
- **Visual B — Category Budget Monitoring Table:**
  - Columns: `DimCategory[category_name]`, `[Total Monthly Budget]`, `[Gross Expenses]`, `[Total Refunds]`, `[Net Expenses]`, `[Exceeded Amount]`, `[Budget Utilisation %]`, `[Budget Status Label]`
  - Conditional formatting: Highlight rows/bars where `[Budget Status Label] = "Budget Exceeded"` in Orange (`#EA580C`).
- **Visual C — Budget Breach Alerts Register (Table):**
  - Source: `FactBudgetAlerts` (`category_name`, `budget_year`, `budget_month`, `budget_amount`, `actual_amount`, `exceeded_amount`, `alert_message`, `alert_status`)
  - Filter: `FactBudgetAlerts[alert_status] = "ACTIVE"`
- **Visual D — Monthly Budget vs Actual Trend (Line & Clustered Column Chart):**
  - X-Axis: `DimDate[YearMonth]`
  - Column Values: `[Net Expenses]`
  - Line Values: `[Total Monthly Budget]`

### Custom Report Page Tooltip: `Tooltip - Expense Breakdown`
- Create a 5th hidden page -> **Page Information -> Allow use as tooltip: On** -> **Canvas Settings: Tooltip (320 × 240 px)**.
- Add 4 compact multi-row cards: `[Gross Expenses]`, `[Total Refunds]`, `[Net Expenses]`, `[Budget Utilisation %]`.
- Bind this tooltip page on Visuals in Pages 1, 2, and 4 under **Format Visual -> General -> Tooltips -> Type: Report page**.

---

## 3. Reconciliation Benchmarks (Verify Before Saving `.pbix`)

### Benchmark A: Cleaned CSV (`powerbi/data/*.csv`) — December 2026 (`Year = 2026, MonthName = Dec`)
| Metric | Expected Power BI Value | Matches Python & App |
| :--- | ---: | :--- |
| `Total Income` | `₹96,500.00` | `100%` |
| `Gross Expenses` | `₹58,054.96` | `100%` |
| `Total Refunds` | `₹1,590.00` | `100%` |
| `Net Expenses` | `₹56,464.96` | `100%` |
| `Total Monthly Budget` | `₹62,000.00` | `100%` |
| `Remaining Budget` | `₹5,535.04` | `100%` |
| `Budget Utilisation %` | `91.1%` (`91.07%`) | `100%` |
| `Savings` | `₹40,035.04` | `100%` |
| `Savings Rate %` | `41.5%` (`41.49%`) | `100%` |
| `Previous Month Expenses` (Nov 2026) | `₹37,559.92` | `100%` |
| `Budget Breach Count` | `2` (`Food`: ₹17,593.12; `Shopping`: ₹19,312.79) | `100%` |
| `Highest Spending Category` | `Shopping` (`₹19,312.79`) | `100%` |

### Benchmark B: Oracle SQL Seed (`database/sample_data.sql`) — December 2026
| Category / Metric | Oracle `VW_MONTHLY_EXPENSE_SUMMARY` / `PKG_BUDGET_MGMT` | Expected Power BI Value |
| :--- | :--- | :--- |
| `Total Income` | `99,000.00` | `₹99,000.00` |
| `Gross Expenses` | `22,450.00` | `₹22,450.00` |
| `Total Refunds` | `1,500.00` | `₹1,500.00` |
| `Net Expenses` | `20,950.00` | `₹20,950.00` |
| `Food` (Exceeded) | Net `9,500.00` vs Budget `8,000.00` (`Budget Exceeded`) | `₹9,500.00` (`118.8%`) |
| `Bills` (Exact) | Net `5,000.00` (`5,800 - 800`) vs Budget `5,000.00` (`Budget Fully Utilised`) | `₹5,000.00` (`100.0%`) |
| `Travel` (Below) | Net `6,450.00` vs Budget `10,000.00` (`Within Budget`) | `₹6,450.00` (`64.5%`) |

---

## 4. Step-by-Step Instructions to Create and Save `ExpenseIQ_Analytics.pbix`

1. **Refresh Star-Schema CSVs (Optional if CSV changed):**
   Run `python3 python/export_powerbi_tables.py` from the project root to refresh the 5 clean CSVs inside `powerbi/data/`:
   `dim_date.csv`, `dim_category.csv`, `fact_transactions.csv`, `fact_monthly_budget.csv`, and `fact_budget_alerts.csv`.
2. **Open Power BI Desktop & Apply the Theme:**
   - Launch **Power BI Desktop** on Windows -> close the splash modal -> click **View -> Themes (dropdown) -> Browse for themes** -> select `powerbi/ExpenseIQ_Theme.json`.
3. **Create Power Query Parameters & Import Data:**
   - Click **Home -> Transform data** (Power Query Editor).
   - Click **Manage Parameters -> New Parameter** -> Name: `pDataFolder`, Type: `Text`, Current Value: full path to `<project>\powerbi\data` (or create `pOracleServer` if connecting directly to Oracle 19c+).
   - Click **New Source -> Blank Query -> Advanced Editor** and paste each of the 5 queries (`DimDate`, `DimCategory`, `FactTransactions`, `FactMonthlyBudget`, `FactBudgetAlerts`) from `powerbi/power_query_m.pq`.
   - Click **Close & Apply**.
4. **Configure Star-Schema Relationships (Model View):**
   - Switch to **Model View** (`Ctrl+3`) and verify all 6 **Many-to-One (`*:1`)**, **Single cross-filter** relationships:
     - `FactTransactions[transaction_date]` -> `DimDate[Date]`
     - `FactTransactions[category_id]` -> `DimCategory[category_id]`
     - `FactMonthlyBudget[budget_start_date]` -> `DimDate[Date]`
     - `FactMonthlyBudget[category_id]` -> `DimCategory[category_id]`
     - `FactBudgetAlerts[budget_start_date]` -> `DimDate[Date]`
     - `FactBudgetAlerts[category_id]` -> `DimCategory[category_id]`
5. **Mark Date Table, Sort Columns & Build Date Hierarchy (Table View):**
   - Select `DimDate` -> **Table tools -> Mark as date table -> Mark as date table** -> choose `Date`.
   - Select `DimDate[MonthName]` -> **Column tools -> Sort by column -> `MonthNumber`**.
   - Select `DimDate[MonthFull]` -> **Sort by column -> `MonthNumber`**.
   - Select `DimDate[YearMonth]` -> **Sort by column -> `YearMonthSort`**.
   - Select `DimDate[Quarter]` -> **Sort by column -> `QuarterNumber`**.
   - In the Data pane right-click `DimDate[Year]` -> **Create hierarchy** -> rename to `Date Hierarchy` -> drag `Quarter`, `MonthName`, and `Day` into it in that order.
6. **Create the `_Measures` Table & Add All 22 DAX Measures:**
   - Click **Home -> Enter data** -> name the table `_Measures` -> click **Load**.
   - For each formula in `powerbi/dax_measures.md`, right-click `_Measures` -> **New measure**, paste the DAX code, set its currency/percentage format (`₹#,##0.00` or `0.0%`), and assign its **Display folder** in **Model View**.
   - Hide the placeholder `Column1` in `_Measures` so `_Measures` shows the calculator icon at the top of the Data pane.
7. **Build the 4 Dashboard Pages + Custom Tooltip:**
   - Rename tabs to `Financial Overview`, `Category Analysis`, `Transaction Analysis`, `Budget Monitoring`, and create the hidden `Tooltip - Expense Breakdown` page.
   - Add the visuals specified in Section 2, add Global Slicers and link them via **View -> Sync Slicers**, configure **Drill-Through** on `Transaction Analysis` for `DimCategory[category_name]`, and apply `[Budget Status Color]` conditional formatting on budget visuals.
8. **Verify Numbers & Save the `.pbix` File:**
   - Filter slicers to **Year = 2026**, **Month = Dec**, and verify every KPI card matches **Benchmark A** (`Total Income = ₹96,500.00`, `Net Expenses = ₹56,464.96`, `Remaining Budget = ₹5,535.04`, `Budget Breach Count = 2`).
   - Click **File -> Save As**, select `powerbi\ExpenseIQ_Analytics.pbix`, and click **Save**.
