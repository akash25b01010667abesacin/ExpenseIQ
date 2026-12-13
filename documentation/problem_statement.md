# Problem Statement — ExpenseIQ

## Background
Individuals managing daily digital payments across UPI, credit cards, debit cards, and net banking frequently struggle with fragmented bank statements, uncategorised merchant descriptions, miscalculated refunds, and delayed awareness of monthly budget overruns.

## Objectives
1. **Automate Data Preparation & Categorisation:** Clean raw CSV transaction exports, remove duplicates, validate dates and positive amounts, and classify Indian merchants accurately via deterministic Python rules while keeping unmatched rows visible as `Uncategorised`.
2. **Enforce Relational Integrity & PL/SQL Budget Validation:** Store users, categories, transactions, budgets, and alerts in an Oracle relational schema (`USERS`, `CATEGORIES`, `TRANSACTIONS`, `MONTHLY_BUDGET`, `BUDGET_ALERTS`) with a reusable `CHECK_MONTHLY_BUDGET` PL/SQL engine that detects budget breaches without duplicate alerts.
3. **Guarantee Consistent Financial Arithmetic:** Apply strict `[start_inclusive, end_exclusive)` month boundaries and subtract `Refund` transactions from `Gross Expenses` (`Net Expenses = Gross Expenses - Refunds`) identically across Python, Oracle SQL, FastAPI, Express, and Power BI DAX.
4. **Deliver Actionable Analytics:** Provide an interactive React + TypeScript SaaS dashboard (`ExpenseIQ`) and a 4-page Power BI Desktop specification.
