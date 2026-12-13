import type {
  BudgetAlert,
  CategoryMeta,
  DashboardPayload,
  DataQualityReport,
  PaymentMethod,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/finance';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || errBody.detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDashboard(year: number, month: number): Promise<DashboardPayload> {
    return requestJson(`/api/dashboard?year=${year}&month=${month}`);
  },

  getTransactions(params: {
    search?: string;
    category?: string;
    payment_method?: string;
    transaction_type?: string;
    start_date?: string;
    end_date?: string;
    sort_by?: string;
    sort_dir?: string;
  }): Promise<{ transactions: Transaction[]; count: number }> {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return requestJson(`/api/transactions?${qs.toString()}`);
  },

  createTransaction(payload: {
    transaction_date: string;
    description: string;
    amount: number;
    transaction_type: TransactionType;
    category: string;
    payment_method: PaymentMethod;
    merchant_name: string;
    refund_reference?: string;
    notes?: string;
  }): Promise<{ transaction: Transaction; alerts: BudgetAlert[] }> {
    return requestJson('/api/transactions', { method: 'POST', body: JSON.stringify(payload) });
  },

  updateTransaction(
    id: string,
    payload: Partial<Omit<Transaction, 'transaction_id' | 'user_id'>>
  ): Promise<{ transaction: Transaction; alerts: BudgetAlert[] }> {
    return requestJson(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteTransaction(id: string): Promise<{ deleted: string; alerts: BudgetAlert[] }> {
    return requestJson(`/api/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  getCategories(): Promise<{ categories: Array<CategoryMeta & { transaction_count: number; total_volume: number }> }> {
    return requestJson('/api/categories');
  },

  upsertBudget(payload: {
    category: string;
    budget_month: number;
    budget_year: number;
    budget_amount: number;
  }): Promise<{ status: string; alerts: BudgetAlert[] }> {
    return requestJson('/api/budgets', { method: 'POST', body: JSON.stringify(payload) });
  },

  runBudgetCheck(year: number, month: number): Promise<{ procedure: string; alerts: BudgetAlert[] }> {
    return requestJson('/api/budgets/check', { method: 'POST', body: JSON.stringify({ year, month }) });
  },

  importCsv(csvText: string): Promise<{ report: DataQualityReport; inserted_count: number; sample_rows: Transaction[] }> {
    return requestJson('/api/import/csv', { method: 'POST', body: JSON.stringify({ csvText }) });
  },

  getDataQuality(): Promise<{ report: DataQualityReport | null; live_stats: { total_transactions: number; uncategorised_count: number; refund_count: number } }> {
    return requestJson('/api/data-quality');
  },

  getProfile(): Promise<{ profile: UserProfile }> {
    return requestJson('/api/profile');
  },

  updateProfile(payload: Partial<UserProfile>): Promise<{ profile: UserProfile }> {
    return requestJson('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
  },

  resetDemo(): Promise<{ status: string; transaction_count: number }> {
    return requestJson('/api/reset-demo', { method: 'POST' });
  },

  reportDownloadUrl(year: number, month: number, type: 'monthly' | 'category' | 'budget' | 'transactions' | 'quality'): string {
    return `/api/reports/monthly?year=${year}&month=${month}&type=${type}`;
  },
};
