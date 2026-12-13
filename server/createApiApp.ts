import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  BudgetAlert,
  CategoryBudgetRow,
  CategoryMeta,
  DashboardPayload,
  DataQualityReport,
  FinancialInsight,
  MonthlyKPI,
  MonthlyTrendPoint,
  PaymentMethod,
  PaymentMethodSummary,
  Transaction,
  TransactionType,
  UserProfile,
} from '../src/types/finance';

declare const __dirname: string | undefined;

function getCandidateRoots(): string[] {
  const roots: string[] = [process.cwd()];
  if (typeof __dirname === 'string' && __dirname) {
    roots.push(__dirname, path.resolve(__dirname, '..'), path.resolve(__dirname, '../..'));
  }
  if (process.env.LAMBDA_TASK_ROOT) {
    roots.push(process.env.LAMBDA_TASK_ROOT);
  }
  roots.push('/var/task');
  return Array.from(new Set(roots));
}

function resolveExistingFile(relativePath: string): string {
  for (const root of getCandidateRoots()) {
    const candidate = path.resolve(root, relativePath);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return path.resolve(process.cwd(), relativePath);
}

export function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown server error');
  return raw
    .replace(/(password|pwd|token|secret|key|dsn)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .replace(/:\/\/[^@\s]+@/g, '://[REDACTED]@');
}

export function logServerError(context: string, err: unknown, meta?: Record<string, unknown>): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level: 'error',
    context,
    message: sanitizeErrorMessage(err),
    errorName: err instanceof Error ? err.name : 'Error',
    ...(meta || {}),
  };
  console.error(JSON.stringify(payload));
}

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.NOW_REGION);
const IS_NETLIFY = Boolean(
  process.env.NETLIFY ||
  process.env.NETLIFY_LOCAL ||
  process.env.LAMBDA_TASK_ROOT ||
  process.env.AWS_LAMBDA_FUNCTION_NAME
);
const IS_SERVERLESS = IS_VERCEL || IS_NETLIFY;
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'expenseiq_data')
  : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'expenseiq_store.json');
const SAMPLE_CSV_PATH = resolveExistingFile('dataset/sample_expenses.csv');
const CLEANED_CSV_PATH = resolveExistingFile('dataset/cleaned_expenses.csv');

const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking'];
const ALLOWED_TYPES: TransactionType[] = ['Income', 'Expense', 'Refund'];

const CATEGORIES_META: CategoryMeta[] = [
  { category_id: 1, category_name: 'Food', category_type: 'Expense', description: 'Dining, delivery apps, groceries and provisions', accent: '#2563EB' },
  { category_id: 2, category_name: 'Travel', category_type: 'Expense', description: 'Cabs, metro, fuel, train and air travel', accent: '#7C3AED' },
  { category_id: 3, category_name: 'Shopping', category_type: 'Expense', description: 'Online retail, apparel, electronics and home goods', accent: '#EA580C' },
  { category_id: 4, category_name: 'Entertainment', category_type: 'Expense', description: 'Streaming subscriptions, movies and events', accent: '#0D9488' },
  { category_id: 5, category_name: 'Bills', category_type: 'Expense', description: 'Electricity, water, gas, broadband and mobile recharges', accent: '#0284C7' },
  { category_id: 6, category_name: 'Healthcare', category_type: 'Expense', description: 'Pharmacy, diagnostics and medical consultations', accent: '#16A34A' },
  { category_id: 7, category_name: 'Education', category_type: 'Expense', description: 'Tuition, courses, books and certifications', accent: '#9333EA' },
  { category_id: 8, category_name: 'Uncategorised', category_type: 'Expense', description: 'Pending manual review and assignment', accent: '#64748B' },
  { category_id: 9, category_name: 'Salary', category_type: 'Income', description: 'Monthly primary employment payroll', accent: '#16A34A' },
  { category_id: 10, category_name: 'Freelance', category_type: 'Income', description: 'Consulting and independent project payouts', accent: '#2563EB' },
];

const DEFAULT_BUDGETS: Record<string, number> = {
  Food: 15000,
  Travel: 10000,
  Shopping: 8500,
  Entertainment: 5000,
  Bills: 11000,
  Healthcare: 6500,
  Education: 6000,
};

const CATEGORY_RULES: Record<string, string[]> = {
  Food: ['swiggy', 'zomato', 'restaurant', 'cafe', 'starbucks', 'dominos', 'mcdonald', 'biryani', 'haldiram', 'bigbasket', 'blinkit', 'zepto', 'dmart', 'grocery', 'supermarket'],
  Travel: ['uber', 'ola', 'rapido', 'metro', 'dmrc', 'irctc', 'indigo', 'air india', 'makemytrip', 'redbus', 'petrol', 'diesel', 'indian oil', 'hpcl', 'bpcl', 'fastag'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'meesho', 'croma', 'reliance digital', 'decathlon', 'ikea', 'zara'],
  Entertainment: ['netflix', 'spotify', 'prime video', 'hotstar', 'bookmyshow', 'pvr', 'inox', 'cinema', 'movie', 'youtube premium'],
  Bills: ['electricity', 'bescom', 'tata power', 'water bill', 'gas bill', 'indane', 'recharge', 'jio', 'airtel', 'vodafone', 'broadband', 'rent', 'wifi', 'bwssb'],
  Healthcare: ['hospital', 'pharmacy', 'medical', 'apollo', 'medplus', 'pharmeasy', '1mg', 'clinic', 'doctor', 'thyrocare', 'diagnostic'],
  Education: ['college', 'university', 'tuition', 'books', 'course', 'udemy', 'coursera', 'upgrad', 'crossword', 'exam fee', 'iit portal'],
};

const INCOME_RULES: Record<string, string[]> = {
  Salary: ['salary', 'payroll', 'monthly pay', 'stipend'],
  Freelance: ['freelance', 'consulting', 'client retainer', 'client invoice'],
};

interface PersistedStore {
  transactions: Transaction[];
  budgets: Record<string, Record<string, number>>;
  alerts: BudgetAlert[];
  profile: UserProfile;
  lastImportQuality?: DataQualityReport;
}

let memoryStore: PersistedStore | null = null;

function categoriseRecord(description: string, merchant: string, txType: TransactionType, existing?: string): string {
  const combined = `${description} ${merchant}`.toLowerCase();
  if (txType === 'Income') {
    for (const [cat, keywords] of Object.entries(INCOME_RULES)) {
      if (keywords.some((kw) => combined.includes(kw))) return cat;
    }
    if (existing && (existing === 'Salary' || existing === 'Freelance')) return existing;
    return 'Salary';
  }
  for (const [cat, keywords] of Object.entries(CATEGORY_RULES)) {
    if (keywords.some((kw) => combined.includes(kw))) return cat;
  }
  if (existing && CATEGORY_RULES[existing]) return existing;
  return 'Uncategorised';
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvRecords(csvText: string): Array<Record<string, string>> {
  const lines = csvText.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}

function isValidIsoDate(raw: string): string | null {
  const s = (raw || '').trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!isoMatch) return null;
  const y = Number(isoMatch[1]);
  const m = Number(isoMatch[2]);
  const d = Number(isoMatch[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    return null;
  }
  return s;
}

function normalisePaymentMethod(raw: string): PaymentMethod {
  const s = (raw || '').trim().toLowerCase();
  if (s === 'upi' || s === 'gpay' || s === 'phonepe' || s === 'paytm') return 'UPI';
  if (s === 'cash') return 'Cash';
  if (s === 'debit card' || s === 'debit') return 'Debit Card';
  if (s === 'credit card' || s === 'credit') return 'Credit Card';
  if (s === 'net banking' || s === 'netbanking' || s === 'neft' || s === 'imps') return 'Net Banking';
  return 'UPI';
}

function cleanCsvAndBuildReport(csvText: string, existingSet?: Set<string>): { rows: Transaction[]; report: DataQualityReport } {
  const rawRows = parseCsvRecords(csvText);
  const seen = new Set<string>(existingSet || []);
  const cleaned: Transaction[] = [];
  const rejected: DataQualityReport['rejected_records'] = [];

  let duplicateRecords = 0;
  let missingRepaired = 0;
  let invalidDates = 0;
  let invalidAmounts = 0;
  let uncategorised = 0;
  let refundCount = 0;
  let categorisedCount = 0;

  rawRows.forEach((r, idx) => {
    const rowNum = idx + 1;
    const txId = (r.transaction_id || `TXN-IMP-${String(rowNum).padStart(5, '0')}`).trim();
    const validDate = isValidIsoDate(r.transaction_date || '');
    if (!validDate) {
      invalidDates++;
      rejected.push({ row: rowNum, transaction_id: txId, reason: `Invalid or missing date: ${r.transaction_date || ''}` });
      return;
    }

    const amt = Number(String(r.amount || '').replace(/[₹,]/g, '').trim());
    if (!Number.isFinite(amt) || amt <= 0) {
      invalidAmounts++;
      rejected.push({ row: rowNum, transaction_id: txId, reason: `Invalid amount: ${r.amount || ''}` });
      return;
    }

    const rawType = (r.transaction_type || 'Expense').trim();
    const txType: TransactionType = ALLOWED_TYPES.includes(rawType as TransactionType) ? (rawType as TransactionType) : 'Expense';
    const desc = (r.description || 'Untitled Transaction').replace(/\s+/g, ' ').trim();
    const merchant = (r.merchant_name || desc.split(' ')[0] || 'Unknown').replace(/\s+/g, ' ').trim();
    if (!r.merchant_name) missingRepaired++;
    if (!r.payment_method) missingRepaired++;
    if (!r.category) missingRepaired++;

    const pm = normalisePaymentMethod(r.payment_method || '');
    const roundedAmt = Math.round(amt * 100) / 100;
    const sig = `${validDate}|${desc.toLowerCase()}|${roundedAmt.toFixed(2)}|${txType}|${merchant.toLowerCase()}`;
    if (seen.has(sig)) {
      duplicateRecords++;
      rejected.push({ row: rowNum, transaction_id: txId, reason: 'Duplicate transaction' });
      return;
    }
    seen.add(sig);

    const cat = categoriseRecord(desc, merchant, txType, r.category);
    if (cat === 'Uncategorised') uncategorised++;
    else categorisedCount++;
    if (txType === 'Refund') refundCount++;

    cleaned.push({
      transaction_id: txId,
      user_id: 1,
      transaction_date: validDate,
      description: desc,
      amount: roundedAmt,
      transaction_type: txType,
      category: cat,
      payment_method: pm,
      merchant_name: merchant,
      refund_reference: (r.refund_reference || '').trim() || undefined,
      notes: (r.notes || '').trim() || undefined,
    });
  });

  return {
    rows: cleaned,
    report: {
      total_imported_records: rawRows.length,
      valid_records: cleaned.length,
      duplicate_records: duplicateRecords,
      missing_values_repaired: missingRepaired,
      invalid_dates: invalidDates,
      invalid_amounts: invalidAmounts,
      uncategorised_transactions: uncategorised,
      refund_transactions: refundCount,
      successfully_categorised: categorisedCount,
      rejected_records: rejected,
    },
  };
}

function monthBounds(year: number, month: number): { start: string; end: string } {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const nextY = month === 12 ? year + 1 : year;
  const nextM = month === 12 ? 1 : month + 1;
  const end = `${nextY}-${String(nextM).padStart(2, '0')}-01`;
  return { start, end };
}

function periodKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function monthLabel(year: number, month: number): string {
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function evaluateStatus(budget: number, net: number): CategoryBudgetRow['status'] {
  if (budget <= 0) return 'No Budget Set';
  if (net < budget) return 'Within Budget';
  if (net === budget) return 'Budget Fully Utilised';
  return 'Budget Exceeded';
}

function computeMonthlyKPI(
  transactions: Transaction[],
  budgetsMap: Record<string, number>,
  year: number,
  month: number
): MonthlyKPI {
  const { start, end } = monthBounds(year, month);
  const monthTxs = transactions.filter((t) => t.transaction_date >= start && t.transaction_date < end);

  let totalIncome = 0;
  let grossExpenses = 0;
  let totalRefunds = 0;
  let expenseCount = 0;
  let incomeCount = 0;
  let refundCount = 0;
  const catGross: Record<string, number> = {};
  const catRefund: Record<string, number> = {};

  for (const tx of monthTxs) {
    if (tx.transaction_type === 'Income') {
      totalIncome += tx.amount;
      incomeCount++;
    } else if (tx.transaction_type === 'Expense') {
      grossExpenses += tx.amount;
      catGross[tx.category] = (catGross[tx.category] || 0) + tx.amount;
      expenseCount++;
    } else if (tx.transaction_type === 'Refund') {
      totalRefunds += tx.amount;
      catRefund[tx.category] = (catRefund[tx.category] || 0) + tx.amount;
      refundCount++;
    }
  }

  const netExpenses = Math.round((grossExpenses - totalRefunds) * 100) / 100;
  const totalBudget = Math.round(Object.values(budgetsMap).reduce((a, b) => a + b, 0) * 100) / 100;
  const remainingBudget = Math.round((totalBudget - netExpenses) * 100) / 100;
  const savingsAmount = Math.round((totalIncome - netExpenses) * 100) / 100;
  const savingsRatePct = totalIncome > 0 ? Math.round((savingsAmount / totalIncome) * 1000) / 10 : 0;
  const budgetUtilisationPct = totalBudget > 0 ? Math.round((netExpenses / totalBudget) * 1000) / 10 : 0;

  const allCats = Array.from(new Set([...Object.keys(budgetsMap), ...Object.keys(catGross), ...Object.keys(catRefund)])).sort();
  const categoryBreakdown: CategoryBudgetRow[] = allCats.map((cat) => {
    const g = Math.round((catGross[cat] || 0) * 100) / 100;
    const r = Math.round((catRefund[cat] || 0) * 100) / 100;
    const net = Math.round((g - r) * 100) / 100;
    const budget = Math.round((budgetsMap[cat] || 0) * 100) / 100;
    return {
      category: cat,
      gross_expenses: g,
      refunds: r,
      net_expenses: net,
      budget_amount: budget,
      remaining_budget: Math.round((budget - net) * 100) / 100,
      utilisation_pct: budget > 0 ? Math.round((net / budget) * 1000) / 10 : 0,
      status: evaluateStatus(budget, net),
      exceeded_amount: budget > 0 ? Math.round(Math.max(0, net - budget) * 100) / 100 : 0,
    };
  });

  return {
    year,
    month,
    total_income: Math.round(totalIncome * 100) / 100,
    gross_expenses: Math.round(grossExpenses * 100) / 100,
    total_refunds: Math.round(totalRefunds * 100) / 100,
    net_expenses: netExpenses,
    total_budget: totalBudget,
    remaining_budget: remainingBudget,
    savings_amount: savingsAmount,
    savings_rate_pct: savingsRatePct,
    budget_utilisation_pct: budgetUtilisationPct,
    transaction_count: monthTxs.length,
    expense_count: expenseCount,
    income_count: incomeCount,
    refund_count: refundCount,
    category_breakdown: categoryBreakdown,
  };
}

function formatInr(val: number): string {
  return `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function runCheckMonthlyBudget(store: PersistedStore, year: number, month: number): BudgetAlert[] {
  const key = periodKey(year, month);
  const budgets = store.budgets[key] || DEFAULT_BUDGETS;
  const kpi = computeMonthlyKPI(store.transactions, budgets, year, month);
  const nowIso = new Date().toISOString();

  for (const row of kpi.category_breakdown) {
    if (row.budget_amount <= 0) continue;
    const alertId = `ALT-${key}-${row.category.toUpperCase()}`;
    const existingIdx = store.alerts.findIndex((a) => a.alert_id === alertId);

    if (row.status === 'Budget Exceeded') {
      const msg = `${row.category}: Budget Exceeded by ${formatInr(row.exceeded_amount)} (Spent ${formatInr(row.net_expenses)} of ${formatInr(row.budget_amount)}).`;
      const alertObj: BudgetAlert = {
        alert_id: alertId,
        category: row.category,
        budget_month: month,
        budget_year: year,
        budget_amount: row.budget_amount,
        actual_amount: row.net_expenses,
        exceeded_amount: row.exceeded_amount,
        alert_message: msg,
        alert_status: 'ACTIVE',
        alert_date: nowIso,
      };
      if (existingIdx >= 0) store.alerts[existingIdx] = alertObj;
      else store.alerts.push(alertObj);
    } else if (existingIdx >= 0 && store.alerts[existingIdx].alert_status === 'ACTIVE') {
      store.alerts[existingIdx] = {
        ...store.alerts[existingIdx],
        actual_amount: row.net_expenses,
        exceeded_amount: 0,
        alert_status: 'RESOLVED',
        alert_date: nowIso,
      };
    }
  }

  return store.alerts
    .filter((a) => a.budget_year === year && a.budget_month === month && a.alert_status === 'ACTIVE')
    .sort((a, b) => b.exceeded_amount - a.exceeded_amount);
}

function safeWriteStore(store: PersistedStore): void {
  memoryStore = store;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Fallback gracefully to in-memory cache if filesystem is restricted
  }
}

function createInitialStore(): PersistedStore {
  let transactions: Transaction[] = [];
  let sampleReport: DataQualityReport | undefined;

  if (fs.existsSync(SAMPLE_CSV_PATH)) {
    const sampleCsv = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');
    sampleReport = cleanCsvAndBuildReport(sampleCsv).report;
  }

  if (fs.existsSync(CLEANED_CSV_PATH)) {
    const cleanedCsv = fs.readFileSync(CLEANED_CSV_PATH, 'utf-8');
    transactions = cleanCsvAndBuildReport(cleanedCsv).rows;
  } else if (fs.existsSync(SAMPLE_CSV_PATH)) {
    const sampleCsv = fs.readFileSync(SAMPLE_CSV_PATH, 'utf-8');
    transactions = cleanCsvAndBuildReport(sampleCsv).rows;
  } else {
    logServerError('seed_dataset_missing', new Error('No cleaned_expenses.csv or sample_expenses.csv found in runtime bundle.'), {
      cwd: process.cwd(),
      isVercel: IS_VERCEL,
    });
  }

  transactions.sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.transaction_id.localeCompare(a.transaction_id));

  const budgets: Record<string, Record<string, number>> = {};
  budgets['2025-12'] = { ...DEFAULT_BUDGETS };
  for (let m = 1; m <= 12; m++) {
    budgets[periodKey(2026, m)] = { ...DEFAULT_BUDGETS };
  }

  const store: PersistedStore = {
    transactions,
    budgets,
    alerts: [],
    profile: {
      user_name: 'Aarav Sharma',
      email: 'aarav.sharma@expenseiq.in',
      currency: 'INR',
      monthly_savings_goal: 35000,
      oracle_mode: process.env.ORACLE_DSN ? 'oracle_pending' : 'local_dev_adapter',
    },
    lastImportQuality: sampleReport,
  };

  runCheckMonthlyBudget(store, 2025, 12);
  for (let m = 1; m <= 12; m++) {
    runCheckMonthlyBudget(store, 2026, m);
  }

  safeWriteStore(store);
  return store;
}

function loadStore(): PersistedStore {
  if (IS_SERVERLESS && memoryStore) {
    return memoryStore;
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedStore;
      memoryStore = parsed;
      return parsed;
    } catch {
      return createInitialStore();
    }
  }
  return createInitialStore();
}

function saveStore(store: PersistedStore): void {
  safeWriteStore(store);
}

function buildDashboard(store: PersistedStore, year: number, month: number): DashboardPayload {
  const key = periodKey(year, month);
  const budgets = store.budgets[key] || DEFAULT_BUDGETS;
  const current = computeMonthlyKPI(store.transactions, budgets, year, month);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevKey = periodKey(prevYear, prevMonth);
  const prevBudgets = store.budgets[prevKey] || DEFAULT_BUDGETS;
  const previous = computeMonthlyKPI(store.transactions, prevBudgets, prevYear, prevMonth);

  const alerts = runCheckMonthlyBudget(store, year, month);
  saveStore(store);

  const periods: Array<{ year: number; month: number }> = [];
  let cy = year;
  let cm = month;
  for (let i = 0; i < 12; i++) {
    periods.push({ year: cy, month: cm });
    if (cm === 1) {
      cy--;
      cm = 12;
    } else {
      cm--;
    }
  }
  periods.reverse();

  const monthlyTrend: MonthlyTrendPoint[] = periods.map(({ year: py, month: pm }) => {
    const b = store.budgets[periodKey(py, pm)] || DEFAULT_BUDGETS;
    const s = computeMonthlyKPI(store.transactions, b, py, pm);
    return {
      period: periodKey(py, pm),
      label: monthLabel(py, pm),
      year: py,
      month: pm,
      income: s.total_income,
      gross_expenses: s.gross_expenses,
      refunds: s.total_refunds,
      net_expenses: s.net_expenses,
      savings: s.savings_amount,
    };
  });

  const { start, end } = monthBounds(year, month);
  const monthTxs = store.transactions
    .filter((t) => t.transaction_date >= start && t.transaction_date < end)
    .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.transaction_id.localeCompare(a.transaction_id));

  const recentTransactions = monthTxs.slice(0, 10);

  const pmMap: Record<PaymentMethod, { count: number; amount: number }> = {
    UPI: { count: 0, amount: 0 },
    'Credit Card': { count: 0, amount: 0 },
    'Debit Card': { count: 0, amount: 0 },
    'Net Banking': { count: 0, amount: 0 },
    Cash: { count: 0, amount: 0 },
  };
  let totalPmVolume = 0;
  for (const tx of monthTxs) {
    if (tx.transaction_type === 'Expense') {
      pmMap[tx.payment_method].count++;
      pmMap[tx.payment_method].amount += tx.amount;
      totalPmVolume += tx.amount;
    }
  }
  const paymentMethods: PaymentMethodSummary[] = (Object.keys(pmMap) as PaymentMethod[])
    .map((pm) => ({
      payment_method: pm,
      count: pmMap[pm].count,
      amount: Math.round(pmMap[pm].amount * 100) / 100,
      share_pct: totalPmVolume > 0 ? Math.round((pmMap[pm].amount / totalPmVolume) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const expenseCats = current.category_breakdown.filter((c) => c.net_expenses > 0).sort((a, b) => b.net_expenses - a.net_expenses);
  const topCat = expenseCats[0];
  const maxExpenseTx = monthTxs
    .filter((t) => t.transaction_type === 'Expense')
    .sort((a, b) => b.amount - a.amount)[0];
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const avgDailySpend = Math.round((current.net_expenses / daysInMonth) * 100) / 100;
  const momChangePct = previous.net_expenses > 0
    ? Math.round(((current.net_expenses - previous.net_expenses) / previous.net_expenses) * 1000) / 10
    : 0;
  const breachedCats = current.category_breakdown.filter((c) => c.status === 'Budget Exceeded');

  const insights: FinancialInsight[] = [];
  if (topCat) {
    insights.push({
      id: 'top-cat',
      title: `Highest spending category is ${topCat.category}`,
      detail: `${topCat.category} accounts for ${formatInr(topCat.net_expenses)} in net spend (${current.net_expenses > 0 ? ((topCat.net_expenses / current.net_expenses) * 100).toFixed(1) : 0}% of monthly expenses).`,
      tone: 'neutral',
      metric: formatInr(topCat.net_expenses),
    });
  }
  if (maxExpenseTx) {
    insights.push({
      id: 'max-tx',
      title: `Largest single expense: ${maxExpenseTx.merchant_name}`,
      detail: `${maxExpenseTx.description} on ${maxExpenseTx.transaction_date} via ${maxExpenseTx.payment_method}.`,
      tone: 'neutral',
      metric: formatInr(maxExpenseTx.amount),
    });
  }
  insights.push({
    id: 'daily-avg',
    title: `Average daily expenditure is ${formatInr(avgDailySpend)}`,
    detail: `Calculated over ${daysInMonth} days after subtracting ${formatInr(current.total_refunds)} in refunds.`,
    tone: 'positive',
    metric: `${formatInr(avgDailySpend)}/day`,
  });
  insights.push({
    id: 'mom-change',
    title: momChangePct >= 0
      ? `Monthly expenses increased by ${Math.abs(momChangePct)}%`
      : `Monthly expenses decreased by ${Math.abs(momChangePct)}%`,
    detail: `Compared to ${monthLabel(prevYear, prevMonth)} (${formatInr(previous.net_expenses)}).`,
    tone: momChangePct > 5 ? 'warning' : 'positive',
    metric: `${momChangePct >= 0 ? '+' : ''}${momChangePct}%`,
  });
  if (breachedCats.length > 0) {
    const worst = breachedCats.sort((a, b) => b.exceeded_amount - a.exceeded_amount)[0];
    insights.push({
      id: 'breach',
      title: `Exceeded ${worst.category} budget by ${formatInr(worst.exceeded_amount)}`,
      detail: `${breachedCats.length} ${breachedCats.length === 1 ? 'category has' : 'categories have'} breached allocated monthly limits.`,
      tone: 'danger',
      metric: `${breachedCats.length} Breached`,
    });
  } else {
    insights.push({
      id: 'within-budget',
      title: 'All categories are within monthly budget',
      detail: 'No budget breach alerts triggered by the validation engine.',
      tone: 'positive',
      metric: 'Nominal',
    });
  }

  const periodSet = new Set<string>();
  store.transactions.forEach((t) => periodSet.add(t.transaction_date.slice(0, 7)));
  const availablePeriods = Array.from(periodSet)
    .sort((a, b) => b.localeCompare(a))
    .map((p) => {
      const [yStr, mStr] = p.split('-');
      const py = Number(yStr);
      const pm = Number(mStr);
      return { year: py, month: pm, label: monthLabel(py, pm) };
    });

  const uncategorisedCount = store.transactions.filter((t) => t.category === 'Uncategorised').length;

  return {
    current,
    previous,
    alerts,
    monthly_trend: monthlyTrend,
    recent_transactions: recentTransactions,
    payment_methods: paymentMethods,
    insights,
    uncategorised_count: uncategorisedCount,
    available_periods: availablePeriods,
    database_mode: process.env.ORACLE_DSN ? 'oracle_configured' : 'local_dev_adapter',
    database_notice: process.env.ORACLE_DSN
      ? 'Oracle DSN configured — run FastAPI backend (backend/main.py) for direct Oracle 19c/21c connection'
      : IS_SERVERLESS
      ? 'Serverless runtime mode (ephemeral /tmp storage seeded from dataset/cleaned_expenses.csv)'
      : 'Local development mode (JSON/CSV adapter seeded from dataset/cleaned_expenses.csv; Oracle integration pending)',
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  try {
    loadStore();
  } catch (err) {
    logServerError('store_warmup_failed', err, { isServerless: IS_SERVERLESS, isVercel: IS_VERCEL, isNetlify: IS_NETLIFY });
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      app: 'ExpenseIQ',
      runtime: IS_NETLIFY ? 'netlify_serverless' : IS_VERCEL ? 'vercel_serverless' : 'node_server',
      database_mode: process.env.ORACLE_DSN ? 'oracle_configured' : 'local_dev_adapter',
    });
  });

  app.get('/api/dashboard', (req: Request, res: Response) => {
    const year = Math.min(2100, Math.max(2000, Number(req.query.year) || 2026));
    const month = Math.min(12, Math.max(1, Number(req.query.month) || 12));
    const store = loadStore();
    res.json(buildDashboard(store, year, month));
  });

  app.get('/api/transactions', (req: Request, res: Response) => {
    const store = loadStore();
    let list = [...store.transactions];

    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || 'All');
    const paymentMethod = String(req.query.payment_method || 'All');
    const txType = String(req.query.transaction_type || 'All');
    const startDate = String(req.query.start_date || '');
    const endDate = String(req.query.end_date || '');
    const sortBy = String(req.query.sort_by || 'date');
    const sortDir = String(req.query.sort_dir || 'desc');

    if (search) {
      list = list.filter(
        (t) =>
          t.description.toLowerCase().includes(search) ||
          t.merchant_name.toLowerCase().includes(search) ||
          t.transaction_id.toLowerCase().includes(search) ||
          (t.notes || '').toLowerCase().includes(search)
      );
    }
    if (category && category !== 'All') {
      list = list.filter((t) => t.category === category);
    }
    if (paymentMethod && paymentMethod !== 'All') {
      list = list.filter((t) => t.payment_method === paymentMethod);
    }
    if (txType && txType !== 'All') {
      list = list.filter((t) => t.transaction_type === txType);
    }
    if (startDate && isValidIsoDate(startDate)) {
      list = list.filter((t) => t.transaction_date >= startDate);
    }
    if (endDate && isValidIsoDate(endDate)) {
      list = list.filter((t) => t.transaction_date <= endDate);
    }

    list.sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'amount') return (a.amount - b.amount) * mul;
      return (a.transaction_date.localeCompare(b.transaction_date) || a.transaction_id.localeCompare(b.transaction_id)) * mul;
    });

    res.json({ transactions: list, count: list.length });
  });

  app.post('/api/transactions', (req: Request, res: Response) => {
    const body = req.body || {};
    const validDate = isValidIsoDate(String(body.transaction_date || ''));
    if (!validDate) {
      res.status(400).json({ error: 'Invalid or missing transaction_date (expected YYYY-MM-DD).' });
      return;
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Amount must be strictly greater than zero.' });
      return;
    }
    const txType = String(body.transaction_type || '').trim() as TransactionType;
    if (!ALLOWED_TYPES.includes(txType)) {
      res.status(400).json({ error: 'Transaction type must be Income, Expense, or Refund.' });
      return;
    }
    const pm = String(body.payment_method || '').trim() as PaymentMethod;
    if (!ALLOWED_PAYMENT_METHODS.includes(pm)) {
      res.status(400).json({ error: `Payment method must be one of: ${ALLOWED_PAYMENT_METHODS.join(', ')}.` });
      return;
    }
    const description = String(body.description || '').replace(/\s+/g, ' ').trim();
    if (description.length < 2) {
      res.status(400).json({ error: 'Description must be at least 2 characters.' });
      return;
    }
    const merchant = String(body.merchant_name || description.split(' ')[0]).replace(/\s+/g, ' ').trim();
    let category = String(body.category || '').trim();
    if (!category || category === 'Auto') {
      category = categoriseRecord(description, merchant, txType);
    }

    const store = loadStore();
    const maxNum = store.transactions.reduce((acc, t) => {
      const m = /(\d+)$/.exec(t.transaction_id);
      return m ? Math.max(acc, Number(m[1])) : acc;
    }, 530);
    const newTx: Transaction = {
      transaction_id: `TXN-${String(maxNum + 1).padStart(5, '0')}`,
      user_id: 1,
      transaction_date: validDate,
      description,
      amount: Math.round(amount * 100) / 100,
      transaction_type: txType,
      category,
      payment_method: pm,
      merchant_name: merchant,
      refund_reference: body.refund_reference ? String(body.refund_reference).trim() : undefined,
      notes: body.notes ? String(body.notes).trim() : undefined,
    };

    store.transactions.unshift(newTx);
    const [y, m] = validDate.split('-').map(Number);
    const alerts = runCheckMonthlyBudget(store, y, m);
    saveStore(store);

    res.status(201).json({ transaction: newTx, alerts });
  });

  app.put('/api/transactions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const store = loadStore();
    const idx = store.transactions.findIndex((t) => t.transaction_id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const current = store.transactions[idx];
    const body = req.body || {};

    const nextDate = body.transaction_date !== undefined ? isValidIsoDate(String(body.transaction_date)) : current.transaction_date;
    if (!nextDate) {
      res.status(400).json({ error: 'Invalid transaction_date.' });
      return;
    }
    const nextAmount = body.amount !== undefined ? Number(body.amount) : current.amount;
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than zero.' });
      return;
    }
    const nextType = (body.transaction_type ?? current.transaction_type) as TransactionType;
    if (!ALLOWED_TYPES.includes(nextType)) {
      res.status(400).json({ error: 'Invalid transaction_type.' });
      return;
    }
    const nextPm = (body.payment_method ?? current.payment_method) as PaymentMethod;
    if (!ALLOWED_PAYMENT_METHODS.includes(nextPm)) {
      res.status(400).json({ error: 'Invalid payment_method.' });
      return;
    }
    const nextCategory = String(body.category ?? current.category).trim();
    if (!nextCategory) {
      res.status(400).json({ error: 'Category cannot be empty.' });
      return;
    }

    const updated: Transaction = {
      ...current,
      transaction_date: nextDate,
      description: body.description !== undefined ? String(body.description).trim() : current.description,
      amount: Math.round(nextAmount * 100) / 100,
      transaction_type: nextType,
      category: nextCategory,
      payment_method: nextPm,
      merchant_name: body.merchant_name !== undefined ? String(body.merchant_name).trim() : current.merchant_name,
      refund_reference: body.refund_reference !== undefined ? String(body.refund_reference).trim() || undefined : current.refund_reference,
      notes: body.notes !== undefined ? String(body.notes).trim() || undefined : current.notes,
    };

    store.transactions[idx] = updated;
    const [y, m] = nextDate.split('-').map(Number);
    const alerts = runCheckMonthlyBudget(store, y, m);
    saveStore(store);

    res.json({ transaction: updated, alerts });
  });

  app.delete('/api/transactions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const store = loadStore();
    const idx = store.transactions.findIndex((t) => t.transaction_id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    const [removed] = store.transactions.splice(idx, 1);
    const [y, m] = removed.transaction_date.split('-').map(Number);
    const alerts = runCheckMonthlyBudget(store, y, m);
    saveStore(store);

    res.json({ deleted: id, alerts });
  });

  app.get('/api/categories', (_req: Request, res: Response) => {
    const store = loadStore();
    const categories = CATEGORIES_META.map((cat) => {
      const matching = store.transactions.filter((t) => t.category === cat.category_name);
      const total = matching.reduce((acc, t) => acc + (t.transaction_type === 'Refund' ? -t.amount : t.amount), 0);
      return {
        ...cat,
        transaction_count: matching.length,
        total_volume: Math.round(total * 100) / 100,
      };
    });
    res.json({ categories });
  });

  app.get('/api/budgets', (req: Request, res: Response) => {
    const year = Number(req.query.year) || 2026;
    const month = Number(req.query.month) || 12;
    const store = loadStore();
    const key = periodKey(year, month);
    const budgetsMap = store.budgets[key] || DEFAULT_BUDGETS;
    const kpi = computeMonthlyKPI(store.transactions, budgetsMap, year, month);
    const alerts = runCheckMonthlyBudget(store, year, month);
    saveStore(store);
    res.json({ year, month, budgets: kpi.category_breakdown, alerts });
  });

  app.post('/api/budgets', (req: Request, res: Response) => {
    const body = req.body || {};
    const category = String(body.category || '').trim();
    const year = Number(body.budget_year);
    const month = Number(body.budget_month);
    const amount = Number(body.budget_amount);

    if (!category || !Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isFinite(amount) || amount < 0) {
      res.status(400).json({ error: 'Invalid budget payload.' });
      return;
    }

    const store = loadStore();
    const key = periodKey(year, month);
    if (!store.budgets[key]) {
      store.budgets[key] = { ...DEFAULT_BUDGETS };
    }
    store.budgets[key][category] = Math.round(amount * 100) / 100;
    const alerts = runCheckMonthlyBudget(store, year, month);
    saveStore(store);

    res.json({ status: 'updated', year, month, category, budget_amount: amount, alerts });
  });

  app.post('/api/budgets/check', (req: Request, res: Response) => {
    const year = Number(req.body?.year) || 2026;
    const month = Number(req.body?.month) || 12;
    const store = loadStore();
    const alerts = runCheckMonthlyBudget(store, year, month);
    const key = periodKey(year, month);
    const kpi = computeMonthlyKPI(store.transactions, store.budgets[key] || DEFAULT_BUDGETS, year, month);
    saveStore(store);
    res.json({
      procedure: 'PKG_BUDGET_MGMT.CHECK_ALL_CATEGORIES_BUDGET',
      year,
      month,
      alerts,
      results: kpi.category_breakdown.filter((c) => c.budget_amount > 0),
    });
  });

  app.get('/api/analytics/monthly', (req: Request, res: Response) => {
    const year = Number(req.query.year) || 2026;
    const month = Number(req.query.month) || 12;
    const store = loadStore();
    const payload = buildDashboard(store, year, month);
    res.json({ monthly_trend: payload.monthly_trend, payment_methods: payload.payment_methods });
  });

  app.get('/api/analytics/categories', (req: Request, res: Response) => {
    const year = Number(req.query.year) || 2026;
    const month = Number(req.query.month) || 12;
    const store = loadStore();
    const payload = buildDashboard(store, year, month);
    res.json({ categories: payload.current.category_breakdown });
  });

  app.post('/api/import/csv', (req: Request, res: Response) => {
    const csvText = String(req.body?.csvText || '');
    if (!csvText.trim()) {
      res.status(400).json({ error: 'CSV content cannot be empty.' });
      return;
    }

    const store = loadStore();
    const existingSigs = new Set(
      store.transactions.map(
        (t) => `${t.transaction_date}|${t.description.toLowerCase()}|${t.amount.toFixed(2)}|${t.transaction_type}|${t.merchant_name.toLowerCase()}`
      )
    );
    const { rows, report } = cleanCsvAndBuildReport(csvText, existingSigs);

    let maxNum = store.transactions.reduce((acc, t) => {
      const m = /(\d+)$/.exec(t.transaction_id);
      return m ? Math.max(acc, Number(m[1])) : acc;
    }, 600);

    const existingIds = new Set(store.transactions.map((t) => t.transaction_id));
    const insertedRows = rows.map((r) => {
      let txId = r.transaction_id;
      if (existingIds.has(txId)) {
        maxNum++;
        txId = `TXN-IMP-${String(maxNum).padStart(5, '0')}`;
      }
      existingIds.add(txId);
      return { ...r, transaction_id: txId };
    });

    store.transactions = [...insertedRows, ...store.transactions].sort(
      (a, b) => b.transaction_date.localeCompare(a.transaction_date) || b.transaction_id.localeCompare(a.transaction_id)
    );
    store.lastImportQuality = report;

    const impactedPeriods = new Set(insertedRows.map((r) => r.transaction_date.slice(0, 7)));
    impactedPeriods.forEach((p) => {
      const [y, m] = p.split('-').map(Number);
      runCheckMonthlyBudget(store, y, m);
    });
    saveStore(store);

    res.json({ report, inserted_count: insertedRows.length, sample_rows: insertedRows.slice(0, 10) });
  });

  app.get('/api/data-quality', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({
      report: store.lastImportQuality || null,
      live_stats: {
        total_transactions: store.transactions.length,
        uncategorised_count: store.transactions.filter((t) => t.category === 'Uncategorised').length,
        refund_count: store.transactions.filter((t) => t.transaction_type === 'Refund').length,
      },
    });
  });

  app.get('/api/reports/monthly', (req: Request, res: Response) => {
    const year = Number(req.query.year) || 2026;
    const month = Number(req.query.month) || 12;
    const reportType = String(req.query.type || 'monthly');
    const store = loadStore();
    const key = periodKey(year, month);
    const kpi = computeMonthlyKPI(store.transactions, store.budgets[key] || DEFAULT_BUDGETS, year, month);

    const csvLines: string[] = [];
    let filename = `expenseiq_${reportType}_${year}_${String(month).padStart(2, '0')}.csv`;

    if (reportType === 'transactions') {
      const { start, end } = monthBounds(year, month);
      const txs = store.transactions.filter((t) => t.transaction_date >= start && t.transaction_date < end);
      csvLines.push('transaction_id,transaction_date,description,amount,transaction_type,category,payment_method,merchant_name,refund_reference,notes');
      txs.forEach((t) => {
        csvLines.push(
          [
            t.transaction_id,
            t.transaction_date,
            t.description,
            t.amount.toFixed(2),
            t.transaction_type,
            t.category,
            t.payment_method,
            t.merchant_name,
            t.refund_reference || '',
            t.notes || '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    } else if (reportType === 'quality') {
      const q = store.lastImportQuality;
      filename = 'expenseiq_data_quality_report.csv';
      csvLines.push('Metric,Value');
      if (q) {
        csvLines.push(`Total Imported Records,${q.total_imported_records}`);
        csvLines.push(`Valid Records,${q.valid_records}`);
        csvLines.push(`Duplicate Records Removed,${q.duplicate_records}`);
        csvLines.push(`Missing Values Repaired,${q.missing_values_repaired}`);
        csvLines.push(`Invalid Dates Quarantined,${q.invalid_dates}`);
        csvLines.push(`Invalid Amounts Quarantined,${q.invalid_amounts}`);
        csvLines.push(`Uncategorised Transactions,${q.uncategorised_transactions}`);
        csvLines.push(`Refund Transactions,${q.refund_transactions}`);
        csvLines.push(`Successfully Categorised,${q.successfully_categorised}`);
      }
    } else {
      csvLines.push('Category,Budget_INR,Gross_Expenses_INR,Refunds_INR,Net_Expenses_INR,Remaining_Budget_INR,Utilisation_Pct,Status');
      kpi.category_breakdown.forEach((row) => {
        csvLines.push(
          [
            row.category,
            row.budget_amount.toFixed(2),
            row.gross_expenses.toFixed(2),
            row.refunds.toFixed(2),
            row.net_expenses.toFixed(2),
            row.remaining_budget.toFixed(2),
            row.utilisation_pct.toFixed(1),
            row.status,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvLines.join('\n'));
  });

  app.get('/api/profile', (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({ profile: store.profile });
  });

  app.put('/api/profile', (req: Request, res: Response) => {
    const store = loadStore();
    const body = req.body || {};
    store.profile = {
      ...store.profile,
      user_name: body.user_name ? String(body.user_name).trim() : store.profile.user_name,
      email: body.email ? String(body.email).trim() : store.profile.email,
      monthly_savings_goal: Number.isFinite(Number(body.monthly_savings_goal))
        ? Math.max(0, Number(body.monthly_savings_goal))
        : store.profile.monthly_savings_goal,
    };
    saveStore(store);
    res.json({ profile: store.profile });
  });

  app.post('/api/reset-demo', (_req: Request, res: Response) => {
    const store = createInitialStore();
    res.json({ status: 'reset', transaction_count: store.transactions.length });
  });

  app.use('/api/*', (req: Request, res: Response) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    logServerError('express_route_error', err, {
      method: req.method,
      path: req.path,
    });
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Internal server error',
        path: req.path,
      });
    }
  });

  return app;
}
