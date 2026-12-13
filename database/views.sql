-- =============================================================================
-- ExpenseIQ: Oracle Analytical Database Views
-- =============================================================================

CREATE OR REPLACE VIEW VW_MONTHLY_EXPENSE_SUMMARY AS
SELECT
    t.user_id,
    EXTRACT(YEAR FROM t.transaction_date)  AS tx_year,
    EXTRACT(MONTH FROM t.transaction_date) AS tx_month,
    SUM(CASE WHEN t.transaction_type = 'Income'  THEN t.amount ELSE 0 END) AS total_income,
    SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount ELSE 0 END) AS gross_expenses,
    SUM(CASE WHEN t.transaction_type = 'Refund'  THEN t.amount ELSE 0 END) AS total_refunds,
    SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
             WHEN t.transaction_type = 'Refund'  THEN -t.amount
             ELSE 0 END) AS net_expenses,
    COUNT(*) AS total_transactions
FROM TRANSACTIONS t
GROUP BY
    t.user_id,
    EXTRACT(YEAR FROM t.transaction_date),
    EXTRACT(MONTH FROM t.transaction_date);

CREATE OR REPLACE VIEW VW_MONTHLY_SAVINGS_REPORT AS
SELECT
    user_id,
    tx_year,
    tx_month,
    total_income,
    gross_expenses,
    total_refunds,
    net_expenses,
    (total_income - net_expenses) AS savings_amount,
    CASE
        WHEN total_income <= 0 THEN 0
        ELSE ROUND(((total_income - net_expenses) / total_income) * 100, 2)
    END AS savings_rate_pct,
    total_transactions
FROM VW_MONTHLY_EXPENSE_SUMMARY;

CREATE OR REPLACE VIEW VW_CATEGORY_BUDGET_VS_ACTUAL AS
SELECT
    mb.user_id,
    mb.budget_year,
    mb.budget_month,
    c.category_id,
    c.category_name,
    mb.budget_amount,
    NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount ELSE 0 END), 0) AS gross_expenses,
    NVL(SUM(CASE WHEN t.transaction_type = 'Refund'  THEN t.amount ELSE 0 END), 0) AS total_refunds,
    NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                 WHEN t.transaction_type = 'Refund'  THEN -t.amount
                 ELSE 0 END), 0) AS net_expenses,
    mb.budget_amount - NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                    WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                    ELSE 0 END), 0) AS remaining_budget,
    CASE
        WHEN mb.budget_amount = 0 THEN 0
        ELSE ROUND((NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                                 WHEN t.transaction_type = 'Refund'  THEN -t.amount
                                 ELSE 0 END), 0) / mb.budget_amount) * 100, 2)
    END AS utilisation_pct,
    CASE
        WHEN NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                          WHEN t.transaction_type = 'Refund'  THEN -t.amount
                          ELSE 0 END), 0) < mb.budget_amount THEN 'Within Budget'
        WHEN NVL(SUM(CASE WHEN t.transaction_type = 'Expense' THEN t.amount
                          WHEN t.transaction_type = 'Refund'  THEN -t.amount
                          ELSE 0 END), 0) = mb.budget_amount THEN 'Budget Fully Utilised'
        ELSE 'Budget Exceeded'
    END AS budget_status
FROM MONTHLY_BUDGET mb
JOIN CATEGORIES c ON c.category_id = mb.category_id
LEFT JOIN TRANSACTIONS t
  ON t.user_id = mb.user_id
 AND t.category_id = mb.category_id
 AND t.transaction_date >= TO_DATE(mb.budget_year || '-' || LPAD(mb.budget_month, 2, '0') || '-01', 'YYYY-MM-DD')
 AND t.transaction_date <  ADD_MONTHS(TO_DATE(mb.budget_year || '-' || LPAD(mb.budget_month, 2, '0') || '-01', 'YYYY-MM-DD'), 1)
 AND t.transaction_type IN ('Expense', 'Refund')
GROUP BY
    mb.user_id,
    mb.budget_year,
    mb.budget_month,
    c.category_id,
    c.category_name,
    mb.budget_amount;

CREATE OR REPLACE VIEW VW_ACTIVE_BUDGET_ALERTS AS
SELECT
    ba.alert_id,
    ba.user_id,
    c.category_name,
    ba.budget_month,
    ba.budget_year,
    ba.budget_amount,
    ba.actual_amount,
    (ba.actual_amount - ba.budget_amount) AS exceeded_amount,
    ba.alert_message,
    ba.alert_status,
    ba.alert_date
FROM BUDGET_ALERTS ba
JOIN CATEGORIES c ON c.category_id = ba.category_id
WHERE ba.alert_status = 'ACTIVE';

CREATE OR REPLACE VIEW VW_PAYMENT_METHOD_METRICS AS
SELECT
    user_id,
    EXTRACT(YEAR FROM transaction_date)  AS tx_year,
    EXTRACT(MONTH FROM transaction_date) AS tx_month,
    payment_method,
    COUNT(*) AS transaction_count,
    SUM(CASE WHEN transaction_type = 'Expense' THEN amount ELSE 0 END) AS gross_volume,
    SUM(CASE WHEN transaction_type = 'Refund'  THEN amount ELSE 0 END) AS refund_volume,
    SUM(CASE WHEN transaction_type = 'Expense' THEN amount
             WHEN transaction_type = 'Refund'  THEN -amount ELSE 0 END) AS net_volume
FROM TRANSACTIONS
WHERE transaction_type IN ('Expense', 'Refund')
GROUP BY
    user_id,
    EXTRACT(YEAR FROM transaction_date),
    EXTRACT(MONTH FROM transaction_date),
    payment_method;
