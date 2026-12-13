-- =============================================================================
-- ExpenseIQ: Oracle SQL Analytical Queries
-- =============================================================================

-- 1. Monthly Spending Trend with Month-over-Month Growth (%) using LAG()
WITH monthly_net AS (
    SELECT
        tx_year,
        tx_month,
        total_income,
        gross_expenses,
        total_refunds,
        net_expenses
    FROM VW_MONTHLY_EXPENSE_SUMMARY
    WHERE user_id = 1
)
SELECT
    tx_year,
    tx_month,
    total_income,
    net_expenses,
    LAG(net_expenses) OVER (ORDER BY tx_year, tx_month) AS prev_month_expenses,
    ROUND(
        CASE
            WHEN LAG(net_expenses) OVER (ORDER BY tx_year, tx_month) > 0 THEN
                ((net_expenses - LAG(net_expenses) OVER (ORDER BY tx_year, tx_month)) /
                 LAG(net_expenses) OVER (ORDER BY tx_year, tx_month)) * 100
            ELSE 0
        END, 2
    ) AS mom_change_pct
FROM monthly_net
ORDER BY tx_year, tx_month;

-- 2. Category Spending Rank & Share for Selected Month (December 2026)
SELECT
    c.category_name,
    SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
             WHEN t.transaction_type = 'Refund'  THEN -t.amount ELSE 0 END) AS net_spend,
    ROUND(RATIO_TO_REPORT(
        SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                 WHEN t.transaction_type = 'Refund'  THEN -t.amount ELSE 0 END)
    ) OVER () * 100, 2) AS spend_share_pct,
    DENSE_RANK() OVER (
        ORDER BY SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                          WHEN t.transaction_type = 'Refund'  THEN -t.amount ELSE 0 END) DESC
    ) AS spend_rank
FROM TRANSACTIONS t
JOIN CATEGORIES c ON c.category_id = t.category_id
WHERE t.user_id = 1
  AND t.transaction_date >= DATE '2026-12-01'
  AND t.transaction_date <  DATE '2027-01-01'
  AND t.transaction_type IN ('Expense', 'Refund')
GROUP BY c.category_name
ORDER BY net_spend DESC;

-- 3. Top 10 Merchants by Net Expenditure
SELECT
    merchant_name,
    COUNT(*) AS tx_count,
    SUM(CASE WHEN transaction_type = 'Expense' THEN amount
             WHEN transaction_type = 'Refund'  THEN -amount ELSE 0 END) AS net_spent
FROM TRANSACTIONS
WHERE user_id = 1
  AND transaction_type IN ('Expense', 'Refund')
GROUP BY merchant_name
ORDER BY net_spent DESC
FETCH FIRST 10 ROWS ONLY;

-- 4. Payment Method Distribution
SELECT
    payment_method,
    COUNT(*) AS tx_count,
    SUM(amount) AS total_volume
FROM TRANSACTIONS
WHERE user_id = 1
  AND transaction_type = 'Expense'
  AND transaction_date >= DATE '2026-12-01'
  AND transaction_date <  DATE '2027-01-01'
GROUP BY payment_method
ORDER BY total_volume DESC;

-- 5. Uncategorised Transactions Pending Manual Classification
SELECT
    t.transaction_id,
    t.transaction_date,
    t.description,
    t.merchant_name,
    t.amount,
    t.payment_method
FROM TRANSACTIONS t
JOIN CATEGORIES c ON c.category_id = t.category_id
WHERE c.category_name = 'Uncategorised'
ORDER BY t.transaction_date DESC;
