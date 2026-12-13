-- =============================================================================
-- ExpenseIQ: Automated PL/SQL Test Suite for PKG_BUDGET_MGMT & CHECK_MONTHLY_BUDGET
-- Prerequisites:
--   1. @database/oracle_schema.sql
--   2. @database/sample_data.sql
--   3. @database/views.sql
--   4. @database/budget_procedures.sql
-- Usage:
--   SET SERVEROUTPUT ON;
--   @database/test_budget_procedures.sql
-- =============================================================================

SET SERVEROUTPUT ON;
WHENEVER SQLERROR EXIT SQL.SQLCODE;

DECLARE
    v_status      VARCHAR2(50);
    v_message     VARCHAR2(500);
    v_net         NUMBER(12, 2);
    v_util        NUMBER(12, 2);
    v_alert_cnt   NUMBER;
    v_alert_stat  VARCHAR2(30);
    v_actual_amt  NUMBER(12, 2);
    v_income      NUMBER(12, 2);
    v_gross       NUMBER(12, 2);
    v_refunds     NUMBER(12, 2);
    v_net_summary NUMBER(12, 2);
    v_err_caught  BOOLEAN;

    PROCEDURE ASSERT_TRUE(p_cond IN BOOLEAN, p_msg IN VARCHAR2) IS
    BEGIN
        IF NOT NVL(p_cond, FALSE) THEN
            RAISE_APPLICATION_ERROR(-20900, 'TEST ASSERTION FAILED: ' || p_msg);
        END IF;
    END ASSERT_TRUE;
BEGIN
    DBMS_OUTPUT.PUT_LINE('=== Starting ExpenseIQ PL/SQL Budget Validation Tests ===');

    -- Clear alerts before deterministic test execution
    DELETE FROM BUDGET_ALERTS WHERE user_id = 1 AND budget_month = 12 AND budget_year = 2026;
    COMMIT;

    -- -------------------------------------------------------------------------
    -- TEST 1: Below-Budget Case (Travel: Category 2, Budget 10,000, Net 6,450)
    -- -------------------------------------------------------------------------
    v_net  := PKG_BUDGET_MGMT.FN_MONTHLY_NET_EXPENSE(1, 2, 12, 2026);
    v_util := PKG_BUDGET_MGMT.FN_BUDGET_UTILISATION(1, 2, 12, 2026);
    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(1, 2, 12, 2026, v_status, v_message);

    ASSERT_TRUE(v_net = 6450.00, 'Travel net expense expected 6450.00, got ' || v_net);
    ASSERT_TRUE(v_util = 64.50, 'Travel utilisation expected 64.50, got ' || v_util);
    ASSERT_TRUE(v_status = 'Within Budget', 'Travel status expected Within Budget, got ' || v_status);

    SELECT COUNT(*) INTO v_alert_cnt
      FROM BUDGET_ALERTS
     WHERE user_id = 1 AND category_id = 2 AND budget_month = 12 AND budget_year = 2026;
    ASSERT_TRUE(v_alert_cnt = 0, 'Travel below-budget should not create an alert.');
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 1 (Below Budget): ' || v_message);

    -- -------------------------------------------------------------------------
    -- TEST 2: Exact-Budget + Refund Subtraction (Bills: Category 5)
    -- Gross 5,800.00 - Refund 800.00 = Net 5,000.00 == Budget 5,000.00
    -- -------------------------------------------------------------------------
    v_net  := PKG_BUDGET_MGMT.FN_MONTHLY_NET_EXPENSE(1, 5, 12, 2026);
    v_util := PKG_BUDGET_MGMT.FN_BUDGET_UTILISATION(1, 5, 12, 2026);
    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(1, 5, 12, 2026, v_status, v_message);

    ASSERT_TRUE(v_net = 5000.00, 'Bills net expense expected 5000.00 after refund, got ' || v_net);
    ASSERT_TRUE(v_util = 100.00, 'Bills utilisation expected 100.00, got ' || v_util);
    ASSERT_TRUE(v_status = 'Budget Fully Utilised', 'Bills status expected Budget Fully Utilised, got ' || v_status);

    SELECT COUNT(*) INTO v_alert_cnt
      FROM BUDGET_ALERTS
     WHERE user_id = 1 AND category_id = 5 AND budget_month = 12 AND budget_year = 2026;
    ASSERT_TRUE(v_alert_cnt = 0, 'Bills exact-budget should not trigger breach alert.');
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 2 (Exact Budget + Refund Subtraction): ' || v_message);

    -- -------------------------------------------------------------------------
    -- TEST 3: Exceeded-Budget + Refund Subtraction (Food: Category 1)
    -- Gross 10,200.00 - Refund 700.00 = Net 9,500.00 > Budget 8,000.00 (Over by 1,500.00)
    -- -------------------------------------------------------------------------
    v_net  := PKG_BUDGET_MGMT.FN_MONTHLY_NET_EXPENSE(1, 1, 12, 2026);
    v_util := PKG_BUDGET_MGMT.FN_BUDGET_UTILISATION(1, 1, 12, 2026);
    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(1, 1, 12, 2026, v_status, v_message);

    ASSERT_TRUE(v_net = 9500.00, 'Food net expense expected 9500.00 after refund, got ' || v_net);
    ASSERT_TRUE(v_util = 118.75, 'Food utilisation expected 118.75, got ' || v_util);
    ASSERT_TRUE(v_status = 'Budget Exceeded', 'Food status expected Budget Exceeded, got ' || v_status);
    ASSERT_TRUE(INSTR(v_message, '1,500.00') > 0, 'Food alert message must report exceeded amount 1,500.00');

    SELECT COUNT(*), MAX(alert_status), MAX(actual_amount)
      INTO v_alert_cnt, v_alert_stat, v_actual_amt
      FROM BUDGET_ALERTS
     WHERE user_id = 1 AND category_id = 1 AND budget_month = 12 AND budget_year = 2026;

    ASSERT_TRUE(v_alert_cnt = 1, 'Expected 1 alert row for Food breach.');
    ASSERT_TRUE(v_alert_stat = 'ACTIVE', 'Expected ACTIVE status for Food alert.');
    ASSERT_TRUE(v_actual_amt = 9500.00, 'Expected alert actual_amount = 9500.00.');
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 3 (Exceeded Budget + Refund Subtraction): ' || v_message);

    -- -------------------------------------------------------------------------
    -- TEST 4: Duplicate Alert Prevention (Idempotent Repeated Execution)
    -- -------------------------------------------------------------------------
    CHECK_MONTHLY_BUDGET(1, 1, 12, 2026);
    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(1, 1, 12, 2026, v_status, v_message);

    SELECT COUNT(*) INTO v_alert_cnt
      FROM BUDGET_ALERTS
     WHERE user_id = 1 AND category_id = 1 AND budget_month = 12 AND budget_year = 2026;
    ASSERT_TRUE(v_alert_cnt = 1, 'Repeated budget checks must merge rather than insert duplicate alerts.');
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 4 (Duplicate Alert Prevention): single alert row maintained.');

    -- -------------------------------------------------------------------------
    -- TEST 5: Refund Bringing Exceeded Category Back Within Budget Resolves Alert
    -- -------------------------------------------------------------------------
    SAVEPOINT sp_before_refund;

    INSERT INTO TRANSACTIONS (
        transaction_id, user_id, category_id, transaction_date, description,
        amount, transaction_type, payment_method, merchant_name, refund_reference, notes
    ) VALUES (
        'TXN-TEST-REF-999', 1, 1, DATE '2026-12-20', 'BigBasket Bulk Order Cancellation Refund',
        2000.00, 'Refund', 'Credit Card', 'BigBasket', 'TXN-SEED-004', 'Temporary PL/SQL test refund'
    );

    PKG_BUDGET_MGMT.CHECK_MONTHLY_BUDGET(1, 1, 12, 2026, v_status, v_message);
    ASSERT_TRUE(v_status = 'Within Budget', 'Refund of 2000 should reduce Food net to 7500 (Within Budget).');

    SELECT alert_status, actual_amount INTO v_alert_stat, v_actual_amt
      FROM BUDGET_ALERTS
     WHERE user_id = 1 AND category_id = 1 AND budget_month = 12 AND budget_year = 2026;
    ASSERT_TRUE(v_alert_stat = 'RESOLVED', 'Alert status must flip to RESOLVED after refund.');
    ASSERT_TRUE(v_actual_amt = 7500.00, 'Resolved alert actual_amount expected 7500.00.');

    ROLLBACK TO sp_before_refund;
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 5 (Refund Resolves Active Alert): alert resolved cleanly and rolled back.');

    -- -------------------------------------------------------------------------
    -- TEST 6: Income Exclusion & Month Boundary Isolation via Views
    -- Dec 2026 Income = 99,000 | Gross = 22,450 | Refunds = 1,500 | Net = 20,950
    -- Nov 30 (1,340) and Jan 1 (920) must be excluded.
    -- -------------------------------------------------------------------------
    SELECT total_income, gross_expenses, total_refunds, net_expenses
      INTO v_income, v_gross, v_refunds, v_net_summary
      FROM VW_MONTHLY_EXPENSE_SUMMARY
     WHERE user_id = 1 AND tx_year = 2026 AND tx_month = 12;

    ASSERT_TRUE(v_income = 99000.00, 'Dec 2026 income expected 99000.00, got ' || v_income);
    ASSERT_TRUE(v_gross = 22450.00, 'Dec 2026 gross expenses expected 22450.00, got ' || v_gross);
    ASSERT_TRUE(v_refunds = 1500.00, 'Dec 2026 refunds expected 1500.00, got ' || v_refunds);
    ASSERT_TRUE(v_net_summary = 20950.00, 'Dec 2026 net expenses expected 20950.00, got ' || v_net_summary);
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 6 (Income Exclusion & Month Boundary Isolation): view totals reconciled.');

    -- -------------------------------------------------------------------------
    -- TEST 7: Period Parameter Validation (-20001 Month / -20002 Year)
    -- -------------------------------------------------------------------------
    v_err_caught := FALSE;
    BEGIN
        v_net := PKG_BUDGET_MGMT.FN_MONTHLY_NET_EXPENSE(1, 1, 13, 2026);
    EXCEPTION
        WHEN OTHERS THEN
            v_err_caught := (SQLCODE = -20001);
    END;
    ASSERT_TRUE(v_err_caught, 'Invalid month 13 must raise ORA-20001.');

    v_err_caught := FALSE;
    BEGIN
        v_net := PKG_BUDGET_MGMT.FN_MONTHLY_NET_EXPENSE(1, 1, 12, 1999);
    EXCEPTION
        WHEN OTHERS THEN
            v_err_caught := (SQLCODE = -20002);
    END;
    ASSERT_TRUE(v_err_caught, 'Invalid year 1999 must raise ORA-20002.');
    DBMS_OUTPUT.PUT_LINE('[PASS] Test 7 (Period Validation Guards): ORA-20001 & ORA-20002 verified.');

    -- Populate final clean state across all December 2026 categories
    PKG_BUDGET_MGMT.CHECK_ALL_CATEGORIES_BUDGET(1, 12, 2026);
    DBMS_OUTPUT.PUT_LINE('=== All 7 ExpenseIQ PL/SQL Budget Validation Tests Passed ===');
END;
/
