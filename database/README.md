# ExpenseIQ Oracle Database Layer

This directory contains the normalised 3NF Oracle SQL schema, views, PL/SQL budget validation engine, sample seed data, analytical queries, SQL*Loader control file, and executable PL/SQL verification script.

## Execution Order (Oracle 19c / 21c / 23ai)

1. `@database/oracle_schema.sql` — Creates `USERS`, `CATEGORIES`, `TRANSACTIONS`, `MONTHLY_BUDGET`, `BUDGET_ALERTS`, constraints, and composite indexes.
2. `@database/sample_data.sql` — Seeds canonical categories, December 2026 budgets, and deterministic test cases (below-budget, exact-budget, exceeded-budget, refunds, income, and month-boundary rows).
3. `@database/views.sql` — Creates `VW_MONTHLY_EXPENSE_SUMMARY`, `VW_MONTHLY_SAVINGS_REPORT`, `VW_CATEGORY_BUDGET_VS_ACTUAL`, `VW_ACTIVE_BUDGET_ALERTS`, and `VW_PAYMENT_METHOD_METRICS`.
4. `@database/budget_procedures.sql` — Compiles `PKG_BUDGET_MGMT` and standalone `CHECK_MONTHLY_BUDGET`.
5. `@database/test_budget_procedures.sql` — Runs automated PL/SQL assertions for below-budget, exact-budget, exceeded-budget, refund subtraction, duplicate alert prevention, alert resolution, and period validation.
6. `@database/analytical_queries.sql` — Runs MoM trend, category ranking, top merchants, payment method split, and uncategorised transaction audit queries.

## Bulk Loading Cleaned CSV Data

```bash
sqlldr userid=expenseiq/password@orclpdb1 control=database/load_cleaned_expenses.ctl
```
