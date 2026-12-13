# Power BI Star-Schema Data Model — ExpenseIQ

## Dual Data Source Parity (Oracle SQL & Cleaned CSV)
Power BI Desktop connects cleanly to either source using `powerbi/power_query_m.pq`:
1. **Cleaned Star-Schema CSVs** (pre-generated in `powerbi/data/` via `python3 python/export_powerbi_tables.py` from `dataset/cleaned_expenses.csv`).
2. **Oracle Database 19c+** (`USERS`, `CATEGORIES`, `TRANSACTIONS`, `MONTHLY_BUDGET`, `BUDGET_ALERTS`, and `VW_CATEGORY_BUDGET_VS_ACTUAL`).

Because both pipelines share the exact same key columns, date boundaries (`[YYYY-MM-01, ADD_MONTHS(start, 1))`), and refund deduction rules, every DAX visual reconciles 100% with Oracle SQL and Python totals.

---

## Tables & Schema

### 1. `DimDate` (Mark as Date Table on `[Date]`)
Loaded from `powerbi/data/dim_date.csv` (continuous daily calendar `2024-01-01` – `2026-12-31`, 1,065 rows) or generated via DAX:
```dax
DimDate =
ADDCOLUMNS(
    CALENDAR(DATE(2024, 1, 1), DATE(2026, 12, 31)),
    "Year", YEAR([Date]),
    "Quarter", "Q" & FORMAT([Date], "Q"),
    "QuarterNumber", QUARTER([Date]),
    "MonthNumber", MONTH([Date]),
    "MonthName", FORMAT([Date], "MMM"),
    "MonthFull", FORMAT([Date], "MMMM"),
    "YearMonth", FORMAT([Date], "YYYY-MM"),
    "YearMonthSort", YEAR([Date]) * 100 + MONTH([Date]),
    "Day", DAY([Date]),
    "DayOfWeek", FORMAT([Date], "ddd"),
    "IsWeekend", IF(WEEKDAY([Date], 2) >= 6, "Yes", "No")
)
```
**Required Column Properties & Date Hierarchy:**
- Mark `DimDate` as the model **Date Table** using `DimDate[Date]`.
- Set **Sort by Column**:
  - `DimDate[MonthName]` sorted by `DimDate[MonthNumber]`
  - `DimDate[MonthFull]` sorted by `DimDate[MonthNumber]`
  - `DimDate[YearMonth]` sorted by `DimDate[YearMonthSort]`
  - `DimDate[Quarter]` sorted by `DimDate[QuarterNumber]`
- Create Date Hierarchy **`Date Hierarchy`** on `DimDate`:
  1. `Year`
  2. `Quarter`
  3. `MonthName`
  4. `Day`

### 2. `DimCategory` (10 Rows)
| Column | Data Type | Role |
| :--- | :--- | :--- |
| `category_id` | Whole Number | Primary Key (`1`–`10`) |
| `category_name` | Text | Unique Category Display Name (used in slicers & Drill-Through) |
| `category_type` | Text | `Income` or `Expense` |
| `description` | Text | Category scope description |

### 3. `FactTransactions` (557 Rows from `cleaned_expenses.csv`)
| Column | Data Type | Format / Notes |
| :--- | :--- | :--- |
| `transaction_id` | Text | Primary Key (`TXN-00001`…) |
| `user_id` | Whole Number | User key (`1`) |
| `transaction_date` | Date | Foreign Key -> `DimDate[Date]` |
| `description` | Text | Merchant / spend description |
| `amount` | Fixed Decimal (`Currency`) | `₹#,##0.00` (`> 0`) |
| `transaction_type` | Text | `Income`, `Expense`, or `Refund` |
| `category` | Text | Category name |
| `category_id` | Whole Number | Foreign Key -> `DimCategory[category_id]` |
| `payment_method` | Text | `UPI`, `Cash`, `Debit Card`, `Credit Card`, `Net Banking` |
| `merchant_name` | Text | Merchant / counterparty |
| `refund_reference` | Text | Linked original expense ID when `transaction_type = "Refund"` |
| `notes` | Text | Audit / receipt notes |
| `amount_bucket` | Text | `₹0 – ₹500`, `₹501 – ₹1,500`, `₹1,501 – ₹3,000`, `₹3,000+` |

### 4. `FactMonthlyBudget` (98 Rows across 14 Active Months)
| Column | Data Type | Format / Notes |
| :--- | :--- | :--- |
| `budget_id` | Whole Number | Primary Key |
| `user_id` | Whole Number | User key (`1`) |
| `category_id` | Whole Number | Foreign Key -> `DimCategory[category_id]` |
| `category` | Text | Category label |
| `budget_month` | Whole Number | `1`–`12` |
| `budget_year` | Whole Number | `2025`–`2026` |
| `budget_start_date` | Date | `YYYY-MM-01`, Foreign Key -> `DimDate[Date]` |
| `budget_amount` | Fixed Decimal (`Currency`) | `₹#,##0.00` |

### 5. `FactBudgetAlerts` (12 Breach Rows across Active Months)
| Column | Data Type | Format / Notes |
| :--- | :--- | :--- |
| `alert_id` | Whole Number | Primary Key |
| `user_id` | Whole Number | User key (`1`) |
| `category_id` | Whole Number | Foreign Key -> `DimCategory[category_id]` |
| `category_name` | Text | Category display label |
| `budget_month` | Whole Number | `1`–`12` |
| `budget_year` | Whole Number | `2025`–`2026` |
| `budget_start_date` | Date | `YYYY-MM-01`, Foreign Key -> `DimDate[Date]` |
| `budget_amount` | Fixed Decimal (`Currency`) | `₹#,##0.00` |
| `actual_amount` | Fixed Decimal (`Currency`) | Net actual spend (`₹#,##0.00`) |
| `exceeded_amount` | Fixed Decimal (`Currency`) | `actual_amount - budget_amount` |
| `alert_message` | Text | Standardised breach summary |
| `alert_status` | Text | `ACTIVE` / `RESOLVED` |

### 6. `_Measures` (Dedicated Measure Table)
Create a blank table `_Measures` (via **Enter Data**) to store all 22 DAX measures cleanly in display folders (`01 Core Cashflow`, `02 Budget Monitoring`, `03 Time Intelligence`, `04 Category & Transaction Analytics`, `05 Formatting & Status`).

---

## Star-Schema Relationships
| From Table (Many) | To Table (One) | Column Mapping | Cardinality | Cross-Filter | Active |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `FactTransactions` | `DimDate` | `transaction_date -> Date` | Many-to-One (`*:1`) | Single | Yes |
| `FactTransactions` | `DimCategory` | `category_id -> category_id` | Many-to-One (`*:1`) | Single | Yes |
| `FactMonthlyBudget` | `DimDate` | `budget_start_date -> Date` | Many-to-One (`*:1`) | Single | Yes |
| `FactMonthlyBudget` | `DimCategory` | `category_id -> category_id` | Many-to-One (`*:1`) | Single | Yes |
| `FactBudgetAlerts` | `DimDate` | `budget_start_date -> Date` | Many-to-One (`*:1`) | Single | Yes |
| `FactBudgetAlerts` | `DimCategory` | `category_id -> category_id` | Many-to-One (`*:1`) | Single | Yes |

> **Why `category_id` joins instead of text joins:** Joining `Fact*` to `DimCategory` on integer `category_id` mirrors the exact Oracle foreign keys (`fk_tx_category`, `fk_budget_cat`, `fk_alert_cat`) and prevents ambiguity across `Income` and `Expense` categories.
