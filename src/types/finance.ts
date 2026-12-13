export type TransactionType = 'Income' | 'Expense' | 'Refund';
export type PaymentMethod = 'UPI' | 'Cash' | 'Debit Card' | 'Credit Card' | 'Net Banking';

export interface Transaction {
  transaction_id: string;
  user_id: number;
  transaction_date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  transaction_type: TransactionType;
  category: string;
  payment_method: PaymentMethod;
  merchant_name: string;
  refund_reference?: string;
  notes?: string;
}

export interface CategoryMeta {
  category_id: number;
  category_name: string;
  category_type: 'Income' | 'Expense';
  description: string;
  accent: string;
}

export interface CategoryBudgetRow {
  category: string;
  gross_expenses: number;
  refunds: number;
  net_expenses: number;
  budget_amount: number;
  remaining_budget: number;
  utilisation_pct: number;
  status: 'Within Budget' | 'Budget Fully Utilised' | 'Budget Exceeded' | 'No Budget Set';
  exceeded_amount: number;
}

export interface BudgetAlert {
  alert_id: string;
  category: string;
  budget_month: number;
  budget_year: number;
  budget_amount: number;
  actual_amount: number;
  exceeded_amount: number;
  alert_message: string;
  alert_status: 'ACTIVE' | 'RESOLVED' | 'ACKNOWLEDGED';
  alert_date: string;
}

export interface MonthlyKPI {
  year: number;
  month: number;
  total_income: number;
  gross_expenses: number;
  total_refunds: number;
  net_expenses: number;
  total_budget: number;
  remaining_budget: number;
  savings_amount: number;
  savings_rate_pct: number;
  budget_utilisation_pct: number;
  transaction_count: number;
  expense_count: number;
  income_count: number;
  refund_count: number;
  category_breakdown: CategoryBudgetRow[];
}

export interface MonthlyTrendPoint {
  period: string;
  label: string;
  year: number;
  month: number;
  income: number;
  gross_expenses: number;
  refunds: number;
  net_expenses: number;
  savings: number;
}

export interface PaymentMethodSummary {
  payment_method: PaymentMethod;
  count: number;
  amount: number;
  share_pct: number;
}

export interface FinancialInsight {
  id: string;
  title: string;
  detail: string;
  tone: 'positive' | 'warning' | 'danger' | 'neutral';
  metric: string;
}

export interface DashboardPayload {
  current: MonthlyKPI;
  previous: MonthlyKPI;
  alerts: BudgetAlert[];
  monthly_trend: MonthlyTrendPoint[];
  recent_transactions: Transaction[];
  payment_methods: PaymentMethodSummary[];
  insights: FinancialInsight[];
  uncategorised_count: number;
  available_periods: Array<{ year: number; month: number; label: string }>;
  database_mode: string;
  database_notice: string;
}

export interface DataQualityReport {
  total_imported_records: number;
  valid_records: number;
  duplicate_records: number;
  missing_values_repaired: number;
  invalid_dates: number;
  invalid_amounts: number;
  uncategorised_transactions: number;
  refund_transactions: number;
  successfully_categorised: number;
  rejected_records: Array<{ row: number; transaction_id?: string; reason: string }>;
}

export interface UserProfile {
  user_name: string;
  email: string;
  currency: 'INR';
  monthly_savings_goal: number;
  oracle_mode: 'local_dev_adapter' | 'oracle_pending';
}
