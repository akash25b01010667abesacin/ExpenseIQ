-- =============================================================================
-- ExpenseIQ: Oracle Sample Seed Script
-- Seeds Users, Categories, December 2026 Monthly Budgets, and Deterministic
-- Test Transactions covering Below-Budget, Exact-Budget, Exceeded-Budget,
-- Refund Subtraction, Income Exclusion, and Month-End Boundary Isolation.
-- =============================================================================

-- 1. Seed Primary User
INSERT INTO USERS (user_id, user_name, email)
VALUES (1, 'Aarav Sharma', 'aarav.sharma@expenseiq.in');

-- 2. Seed Canonical Categories
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (1, 'Food', 'Expense', 'Dining, delivery apps, groceries and provisions');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (2, 'Travel', 'Expense', 'Cabs, metro, fuel, train and air travel');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (3, 'Shopping', 'Expense', 'Online retail, apparel, electronics and home goods');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (4, 'Entertainment', 'Expense', 'Streaming subscriptions, movies and events');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (5, 'Bills', 'Expense', 'Electricity, water, gas, broadband and mobile recharges');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (6, 'Healthcare', 'Expense', 'Pharmacy, diagnostics and medical consultations');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (7, 'Education', 'Expense', 'Tuition, courses, books and certifications');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (8, 'Uncategorised', 'Expense', 'Pending manual classification');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (9, 'Salary', 'Income', 'Monthly primary employment payroll');
INSERT INTO CATEGORIES (category_id, category_name, category_type, description) VALUES (10, 'Freelance', 'Income', 'Consulting and independent project payouts');

-- 3. Seed December 2026 Monthly Budgets (INR)
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 1, 12, 2026, 8000.00);  -- Food (Exceeded case: 9,500 net)
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 2, 12, 2026, 10000.00); -- Travel (Below-budget case: 6,450 net)
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 3, 12, 2026, 8500.00);  -- Shopping
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 4, 12, 2026, 5000.00);  -- Entertainment
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 5, 12, 2026, 5000.00);  -- Bills (Exact-budget case: 5,800 gross - 800 refund = 5,000 net)
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 6, 12, 2026, 6500.00);  -- Healthcare
INSERT INTO MONTHLY_BUDGET (user_id, category_id, budget_month, budget_year, budget_amount) VALUES (1, 7, 12, 2026, 6000.00);  -- Education

-- 4. Income Transactions (must be excluded from expense calculations)
INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-001', 1, 9, DATE '2026-12-01', 'Monthly Salary Credit - TechCorp India', 84000.00, 'Income', 'Net Banking', 'TechCorp Payroll', NULL, 'Primary salary');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-002', 1, 10, DATE '2026-12-14', 'Freelance Analytics Consulting Payout', 15000.00, 'Income', 'Net Banking', 'Client Retainer', NULL, 'Analytics project');

-- 5. Case A: Exceeded Budget with Refund Subtraction (Food: Budget 8,000 | Gross 10,200 - Refund 700 = Net 9,500 -> Exceeded by 1,500)
INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-003', 1, 1, DATE '2026-12-01', 'Swiggy Team Lunch Order', 3850.00, 'Expense', 'UPI', 'Swiggy', NULL, 'First day of month');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-004', 1, 1, DATE '2026-12-08', 'BigBasket Monthly Grocery Restock', 3900.00, 'Expense', 'Credit Card', 'BigBasket', NULL, 'Monthly groceries');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-005', 1, 1, DATE '2026-12-11', 'Swiggy Family Dinner Feast', 2450.00, 'Expense', 'UPI', 'Swiggy', NULL, 'Weekend family dinner');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-006', 1, 1, DATE '2026-12-12', 'Swiggy Missing Item Refund', 700.00, 'Refund', 'UPI', 'Swiggy', 'TXN-SEED-005', 'Refund subtracted from Food gross spend');

-- 6. Case B: Exact Budget with Refund Subtraction (Bills: Budget 5,000 | Gross 5,800 - Refund 800 = Net 5,000 -> Budget Fully Utilised)
INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-007', 1, 5, DATE '2026-12-05', 'BESCOM Electricity Bill Payment', 3200.00, 'Expense', 'Net Banking', 'BESCOM', NULL, 'Monthly utility');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-008', 1, 5, DATE '2026-12-31', 'Jio Fiber Annual Recharge', 2600.00, 'Expense', 'UPI', 'Jio', NULL, 'Last day of December');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-009', 1, 5, DATE '2026-12-31', 'Jio Duplicate Billing Refund', 800.00, 'Refund', 'UPI', 'Jio', 'TXN-SEED-008', 'Refund brings Bills net spend to exact 5,000');

-- 7. Case C: Below Budget (Travel: Budget 10,000 | Gross 6,450 -> Within Budget)
INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-010', 1, 2, DATE '2026-12-04', 'IndiGo Domestic Flight Booking', 4850.00, 'Expense', 'Credit Card', 'IndiGo', NULL, 'Travel within limit');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-011', 1, 2, DATE '2026-12-16', 'Indian Oil Petrol Refill', 1600.00, 'Expense', 'Debit Card', 'Indian Oil', NULL, 'Fuel');

-- 8. Adjacent Month Boundary Records (must be excluded from Dec 2026)
INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-012', 1, 1, DATE '2026-11-30', 'Zomato Month-End Celebration Dinner', 1340.00, 'Expense', 'Credit Card', 'Zomato', NULL, 'Last day of Nov 2026');

INSERT INTO TRANSACTIONS (transaction_id, user_id, category_id, transaction_date, description, amount, transaction_type, payment_method, merchant_name, refund_reference, notes)
VALUES ('TXN-SEED-013', 1, 2, DATE '2027-01-01', 'Uber New Year Airport Cab', 920.00, 'Expense', 'UPI', 'Uber', NULL, 'First day of Jan 2027');

COMMIT;
