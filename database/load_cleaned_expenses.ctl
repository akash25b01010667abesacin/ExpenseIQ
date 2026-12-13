-- =============================================================================
-- ExpenseIQ: Oracle SQL*Loader Control File for dataset/cleaned_expenses.csv
-- Usage: sqlldr userid=user/pass@dsn control=database/load_cleaned_expenses.ctl
-- =============================================================================
OPTIONS (SKIP=1)
LOAD DATA
INFILE 'dataset/cleaned_expenses.csv'
APPEND
INTO TABLE TRANSACTIONS
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
    transaction_id    CHAR(32),
    transaction_date  DATE "YYYY-MM-DD",
    description       CHAR(255),
    amount            DECIMAL EXTERNAL,
    transaction_type  CHAR(20),
    category_id       "SELECT category_id FROM CATEGORIES WHERE category_name = :category_id",
    payment_method    CHAR(30),
    merchant_name     CHAR(120),
    refund_reference  CHAR(32),
    notes             CHAR(500),
    user_id           CONSTANT 1
)
