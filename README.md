# ExpenseIQ — Personal Expense Tracker and Budget Dashboard

**Tagline:** *Take Control of Your Money.*

ExpenseIQ is a full-stack financial management and analytics platform integrating **React + TypeScript**, **Express / FastAPI**, **Python data cleaning & automated categorisation**, **Oracle SQL & PL/SQL budget breach validation**, **CSV import/export workflows**, and a **Power BI** reporting blueprint.

---

## Key Capabilities

- **Dynamic Financial Overview (INR ₹):** 6 live KPI cards (Monthly Income, Net Expenses, Remaining Budget, Savings, Total Transactions, Budget Utilisation %) with Month-over-Month comparisons, 6M/12M Spending Trend, interactive Category Donut, Income vs Expenses Bar Chart, Budget vs Actual progress bars, Recent 10 Transactions, and Automated Insights.
- **Refund-Aware Accounting:** Refunds are tracked separately and subtracted from Gross Expenses (`Net Expenses = Gross Expenses - Total Refunds`), never miscounted as income.
- **Python Cleaning & Auto-Categorisation:** `python/data_cleaning.py` and `python/expense_categorizer.py` remove duplicates, validate dates (`YYYY-MM-DD`, including leap-year support) and positive amounts (`> 0`), classify Indian merchants (Swiggy, Zomato, Uber, Amazon, BESCOM, Apollo, etc.), and flag unmatched items as `Uncategorised` for manual review.
- **Oracle SQL & PL/SQL Budget Validation:** Relational schema (`database/oracle_schema.sql`), views (`database/views.sql`), analytical SQL (`database/analytical_queries.sql`), and `PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET` (`database/budget_procedures.sql`) with deduplicated `BUDGET_ALERTS`.
- **Power BI Blueprint:** Complete DAX measures (`powerbi/dax_measures.md`), star-schema relationships (`powerbi/data_model.md`), and step-by-step PBIX build guide (`powerbi/dashboard_guide.md`).

---

## Project Structure

```text
expense-tracker-dashboard/
├── src/                        # React + TypeScript Frontend (Vite + Tailwind CSS)
│   ├── charts/                 # Recharts data visualizations
│   ├── components/             # Sidebar & TopBar navigation
│   ├── pages/                  # All 9 dashboard views (Overview .. Settings)
│   ├── services/               # Typed API client
│   ├── types/                  # Shared TypeScript interfaces
│   └── App.tsx
├── server.ts                   # Node/Express + Vite full-stack server (port 3000)
├── backend/                    # Python FastAPI Backend (Oracle Prod / SQLite Dev)
│   ├── main.py
│   ├── database.py
│   ├── models/schemas.py
│   ├── routes/api.py
│   ├── services/finance_service.py
│   └── requirements.txt
├── python/                     # Data Cleaning, Categorisation & Notebook
│   ├── expense_categorizer.py
│   ├── data_cleaning.py
│   ├── data_validation.py
│   ├── expense_analysis.ipynb
│   └── requirements.txt
├── database/                   # Oracle SQL & PL/SQL Scripts
│   ├── oracle_schema.sql
│   ├── sample_data.sql
│   ├── budget_procedures.sql
│   ├── views.sql
│   └── analytical_queries.sql
├── dataset/                    # 533 raw rows -> 530 cleaned INR transactions
│   ├── sample_expenses.csv
│   └── cleaned_expenses.csv
├── powerbi/                    # DAX Measures, Data Model & PBIX Guide
│   ├── dax_measures.md
│   ├── data_model.md
│   └── dashboard_guide.md
├── documentation/              # Architecture, KPIs, ER Diagram, DQ & Insights
├── tests/                      # Python unit test suite
├── .env.example
└── README.md
```

---

## Running Locally

### 1. Full-Stack Web App (React + Express on Port 3000)
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

### 2. Python Data Pipeline & Unit Tests
```bash
pip install -r python/requirements.txt
python3 python/data_cleaning.py
python3 -m unittest discover -s tests -v
```

### 3. FastAPI Backend (SQLite Dev Mode or Oracle Production Mode)
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
Open Swagger API docs at `http://localhost:8000/docs`.

### 4. Oracle Database Integration
1. Run `database/oracle_schema.sql`, `database/sample_data.sql`, `database/budget_procedures.sql`, and `database/views.sql` in Oracle SQL Developer / SQL*Plus.
2. Copy `.env.example` to `.env` and configure `DB_MODE=oracle`, `ORACLE_USER`, `ORACLE_PASSWORD`, and `ORACLE_DSN`.
