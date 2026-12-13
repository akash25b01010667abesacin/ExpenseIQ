-- =============================================================================
-- ExpenseIQ: PL/SQL Budget Validation & Breach Detection Engine
-- Package: PKG_BUDGET_MGMT
--   - FN_MONTHLY_NET_EXPENSE      : Calculates Gross Expenses - Refunds (excludes Income)
--   - FN_BUDGET_UTILISATION       : Returns Net Expense / Budget * 100
--   - CHECK_MONTHLY_BUDGET        : Evaluates Within / Fully Utilised / Exceeded & manages BUDGET_ALERTS
--   - CHECK_ALL_CATEGORIES_BUDGET : Iterates every configured budget for a user & month
-- Standalone Procedure:
--   - CHECK_MONTHLY_BUDGET(P_USER_ID, P_CATEGORY_ID, P_MONTH, P_YEAR)
-- =============================================================================

CREATE OR REPLACE PACKAGE PKG_BUDGET_MGMT AS
    FUNCTION FN_MONTHLY_NET_EXPENSE (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER
    ) RETURN NUMBER;

    FUNCTION FN_BUDGET_UTILISATION (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER
    ) RETURN NUMBER;

    PROCEDURE CHECK_MONTHLY_BUDGET (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER,
        P_STATUS      OUT VARCHAR2,
        P_MESSAGE     OUT VARCHAR2
    );

    PROCEDURE CHECK_ALL_CATEGORIES_BUDGET (
        P_USER_ID IN NUMBER,
        P_MONTH   IN NUMBER,
        P_YEAR    IN NUMBER
    );
END PKG_BUDGET_MGMT;
/

CREATE OR REPLACE PACKAGE BODY PKG_BUDGET_MGMT AS

    PROCEDURE VALIDATE_PERIOD (
        P_MONTH IN NUMBER,
        P_YEAR  IN NUMBER
    ) IS
    BEGIN
        IF P_MONTH IS NULL OR P_MONTH NOT BETWEEN 1 AND 12 THEN
            RAISE_APPLICATION_ERROR(-20001, 'Invalid month parameter. Must be between 1 and 12.');
        END IF;
        IF P_YEAR IS NULL OR P_YEAR NOT BETWEEN 2000 AND 2100 THEN
            RAISE_APPLICATION_ERROR(-20002, 'Invalid year parameter. Must be between 2000 and 2100.');
        END IF;
    END VALIDATE_PERIOD;

    PROCEDURE GET_NET_EXPENSE_AND_BUDGET (
        P_USER_ID     IN  NUMBER,
        P_CATEGORY_ID IN  NUMBER,
        P_MONTH       IN  NUMBER,
        P_YEAR        IN  NUMBER,
        P_BUDGET_AMT  OUT NUMBER,
        P_NET_EXPENSE OUT NUMBER
    ) IS
        v_start_date DATE;
        v_end_date   DATE;
        v_gross      NUMBER(12, 2) := 0;
        v_refunds    NUMBER(12, 2) := 0;
    BEGIN
        VALIDATE_PERIOD(P_MONTH, P_YEAR);

        -- Canonical Month Boundary: [First day inclusive, First day of following month exclusive)
        v_start_date := TO_DATE(P_YEAR || '-' || LPAD(P_MONTH, 2, '0') || '-01', 'YYYY-MM-DD');
        v_end_date   := ADD_MONTHS(v_start_date, 1);

        SELECT budget_amount
          INTO P_BUDGET_AMT
          FROM MONTHLY_BUDGET
         WHERE user_id = P_USER_ID
           AND category_id = P_CATEGORY_ID
           AND budget_month = P_MONTH
           AND budget_year = P_YEAR;

        -- Exclude Income; subtract Refunds from Gross Expenses
        SELECT NVL(SUM(CASE WHEN transaction_type = 'Expense' THEN amount ELSE 0 END), 0),
               NVL(SUM(CASE WHEN transaction_type = 'Refund'  THEN amount ELSE 0 END), 0)
          INTO v_gross, v_refunds
          FROM TRANSACTIONS
         WHERE user_id = P_USER_ID
           AND category_id = P_CATEGORY_ID
           AND transaction_date >= v_start_date
           AND transaction_date <  v_end_date
           AND transaction_type IN ('Expense', 'Refund');

        P_NET_EXPENSE := v_gross - v_refunds;
    END GET_NET_EXPENSE_AND_BUDGET;

    FUNCTION FN_MONTHLY_NET_EXPENSE (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER
    ) RETURN NUMBER IS
        v_start_date DATE;
        v_end_date   DATE;
        v_gross      NUMBER(12, 2) := 0;
        v_refunds    NUMBER(12, 2) := 0;
    BEGIN
        VALIDATE_PERIOD(P_MONTH, P_YEAR);
        v_start_date := TO_DATE(P_YEAR || '-' || LPAD(P_MONTH, 2, '0') || '-01', 'YYYY-MM-DD');
        v_end_date   := ADD_MONTHS(v_start_date, 1);

        SELECT NVL(SUM(CASE WHEN transaction_type = 'Expense' THEN amount ELSE 0 END), 0),
               NVL(SUM(CASE WHEN transaction_type = 'Refund'  THEN amount ELSE 0 END), 0)
          INTO v_gross, v_refunds
          FROM TRANSACTIONS
         WHERE user_id = P_USER_ID
           AND category_id = P_CATEGORY_ID
           AND transaction_date >= v_start_date
           AND transaction_date <  v_end_date
           AND transaction_type IN ('Expense', 'Refund');

        RETURN v_gross - v_refunds;
    END FN_MONTHLY_NET_EXPENSE;

    FUNCTION FN_BUDGET_UTILISATION (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER
    ) RETURN NUMBER IS
        v_budget NUMBER(12, 2);
        v_net    NUMBER(12, 2);
    BEGIN
        GET_NET_EXPENSE_AND_BUDGET(P_USER_ID, P_CATEGORY_ID, P_MONTH, P_YEAR, v_budget, v_net);
        IF v_budget <= 0 THEN
            RETURN 0;
        END IF;
        RETURN ROUND((v_net / v_budget) * 100, 2);
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN 0;
    END FN_BUDGET_UTILISATION;

    PROCEDURE CHECK_MONTHLY_BUDGET (
        P_USER_ID     IN NUMBER,
        P_CATEGORY_ID IN NUMBER,
        P_MONTH       IN NUMBER,
        P_YEAR        IN NUMBER,
        P_STATUS      OUT VARCHAR2,
        P_MESSAGE     OUT VARCHAR2
    ) IS
        v_budget_amt  NUMBER(12, 2);
        v_net_expense NUMBER(12, 2);
        v_exceeded    NUMBER(12, 2);
        v_cat_name    VARCHAR2(60);
    BEGIN
        VALIDATE_PERIOD(P_MONTH, P_YEAR);

        SELECT category_name
          INTO v_cat_name
          FROM CATEGORIES
         WHERE category_id = P_CATEGORY_ID;

        GET_NET_EXPENSE_AND_BUDGET(P_USER_ID, P_CATEGORY_ID, P_MONTH, P_YEAR, v_budget_amt, v_net_expense);

        IF v_net_expense < v_budget_amt THEN
            P_STATUS  := 'Within Budget';
            P_MESSAGE := v_cat_name || ': Within Budget. Spent INR ' || TO_CHAR(v_net_expense, 'FM999,999,990.00') ||
                         ' of INR ' || TO_CHAR(v_budget_amt, 'FM999,999,990.00') || '.';

            -- Resolve prior active alert if refunds brought spend back within budget
            UPDATE BUDGET_ALERTS
               SET alert_status  = 'RESOLVED',
                   actual_amount = v_net_expense,
                   alert_date    = SYSTIMESTAMP
             WHERE user_id = P_USER_ID
               AND category_id = P_CATEGORY_ID
               AND budget_month = P_MONTH
               AND budget_year = P_YEAR
               AND alert_status = 'ACTIVE';

        ELSIF v_net_expense = v_budget_amt THEN
            P_STATUS  := 'Budget Fully Utilised';
            P_MESSAGE := v_cat_name || ': Budget Fully Utilised (100% of INR ' ||
                         TO_CHAR(v_budget_amt, 'FM999,999,990.00') || ').';

            UPDATE BUDGET_ALERTS
               SET alert_status  = 'RESOLVED',
                   actual_amount = v_net_expense,
                   alert_date    = SYSTIMESTAMP
             WHERE user_id = P_USER_ID
               AND category_id = P_CATEGORY_ID
               AND budget_month = P_MONTH
               AND budget_year = P_YEAR
               AND alert_status = 'ACTIVE';

        ELSE
            v_exceeded := v_net_expense - v_budget_amt;
            P_STATUS   := 'Budget Exceeded';
            P_MESSAGE  := v_cat_name || ': Budget Exceeded. Exceeded Amount = INR ' ||
                          TO_CHAR(v_exceeded, 'FM999,999,990.00') || '.';

            -- MERGE guarantees zero duplicate alerts when procedure executes repeatedly
            MERGE INTO BUDGET_ALERTS tgt
            USING (
                SELECT P_USER_ID     AS user_id,
                       P_CATEGORY_ID AS category_id,
                       P_MONTH       AS budget_month,
                       P_YEAR        AS budget_year
                  FROM DUAL
            ) src
            ON (
                tgt.user_id = src.user_id
                AND tgt.category_id = src.category_id
                AND tgt.budget_month = src.budget_month
                AND tgt.budget_year = src.budget_year
            )
            WHEN MATCHED THEN
                UPDATE SET tgt.budget_amount = v_budget_amt,
                           tgt.actual_amount = v_net_expense,
                           tgt.alert_message = P_MESSAGE,
                           tgt.alert_status  = 'ACTIVE',
                           tgt.alert_date    = SYSTIMESTAMP
            WHEN NOT MATCHED THEN
                INSERT (user_id, category_id, budget_month, budget_year, budget_amount, actual_amount, alert_message, alert_status)
                VALUES (P_USER_ID, P_CATEGORY_ID, P_MONTH, P_YEAR, v_budget_amt, v_net_expense, P_MESSAGE, 'ACTIVE');
        END IF;

    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            P_STATUS  := 'No Budget Configured';
            P_MESSAGE := 'No monthly budget or category entry found for user ' || P_USER_ID || ', category ' || P_CATEGORY_ID || '.';
        WHEN OTHERS THEN
            P_STATUS  := 'Error';
            P_MESSAGE := 'Budget validation failed: ' || SQLERRM;
            RAISE;
    END CHECK_MONTHLY_BUDGET;

    PROCEDURE CHECK_ALL_CATEGORIES_BUDGET (
        P_USER_ID IN NUMBER,
        P_MONTH   IN NUMBER,
        P_YEAR    IN NUMBER
    ) IS
        v_status  VARCHAR2(50);
        v_message VARCHAR2(500);
    BEGIN
        VALIDATE_PERIOD(P_MONTH, P_YEAR);
        FOR rec IN (
            SELECT category_id
              FROM MONTHLY_BUDGET
             WHERE user_id = P_USER_ID
               AND budget_month = P_MONTH
               AND budget_year = P_YEAR
             ORDER BY category_id
        ) LOOP
            CHECK_MONTHLY_BUDGET(P_USER_ID, rec.category_id, P_MONTH, P_YEAR, v_status, v_message);
            DBMS_OUTPUT.PUT_LINE(v_status || ' -> ' || v_message);
        END LOOP;
        COMMIT;
    END CHECK_ALL_CATEGORIES_BUDGET;

END PKG_BUDGET_MGMT;
/

-- Standalone wrapper matching exact required signature CHECK_MONTHLY_BUDGET
CREATE OR REPLACE PROCEDURE CHECK_MONTHLY_BUDGET (
    P_USER_ID     IN NUMBER,
    P_CATEGORY_ID IN NUMBER,
    P_MONTH       IN NUMBER,
    P_YEAR        IN NUMBER
) IS
    v_status  VARCHAR2(50);
    v_message VARCHAR2(500);
BEGIN
    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(P_USER_ID, P_CATEGORY_ID, P_MONTH, P_YEAR, v_status, v_message);
    DBMS_OUTPUT.PUT_LINE(v_status || ' | ' || v_message);
END CHECK_MONTHLY_BUDGET;
/
