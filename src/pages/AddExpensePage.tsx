import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PlusCircle, ShieldCheck, Tag } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { BudgetAlert, PaymentMethod, TransactionType } from '../types/finance';
import { formatINR, previewAutoCategory } from '../utils/format';

interface AddExpensePageProps {
  defaultYear: number;
  defaultMonth: number;
  onCreated: () => void;
  onViewTransactions: () => void;
}

const EXPENSE_CATEGORIES = [
  'Auto',
  'Food',
  'Travel',
  'Shopping',
  'Entertainment',
  'Bills',
  'Healthcare',
  'Education',
  'Uncategorised',
];
const INCOME_CATEGORIES = ['Auto', 'Salary', 'Freelance'];
const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking'];

export const AddExpensePage: React.FC<AddExpensePageProps> = ({
  defaultYear,
  defaultMonth,
  onCreated,
  onViewTransactions,
}) => {
  const defaultDate = `${defaultYear}-${String(defaultMonth).padStart(2, '0')}-12`;
  const [date, setDate] = useState(defaultDate);
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [txType, setTxType] = useState<TransactionType>('Expense');
  const [category, setCategory] = useState('Auto');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [refundRef, setRefundRef] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [triggeredAlerts, setTriggeredAlerts] = useState<BudgetAlert[]>([]);

  const detectedCategory = useMemo(
    () => previewAutoCategory(description, merchant, txType),
    [description, merchant, txType]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setTriggeredAlerts([]);

    const numAmt = Number(amount);
    if (!Number.isFinite(numAmt) || numAmt <= 0) {
      setError('Amount must be strictly greater than zero.');
      return;
    }
    if (!description.trim() || description.trim().length < 2) {
      setError('Please enter a valid transaction description.');
      return;
    }

    const resolvedCategory = category === 'Auto' ? detectedCategory : category;
    if (!resolvedCategory) {
      setError('Category cannot be empty.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createTransaction({
        transaction_date: date,
        description: description.trim(),
        amount: numAmt,
        transaction_type: txType,
        category: resolvedCategory,
        payment_method: paymentMethod,
        merchant_name: merchant.trim() || description.trim().split(' ')[0],
        refund_reference: txType === 'Refund' ? refundRef.trim() || undefined : undefined,
        notes: notes.trim() || undefined,
      });

      setSuccessMsg(
        `Saved ${res.transaction.transaction_id} (${res.transaction.category} · ${formatINR(res.transaction.amount)})`
      );
      setTriggeredAlerts(res.alerts || []);
      setDescription('');
      setMerchant('');
      setAmount('');
      setRefundRef('');
      setNotes('');
      setCategory('Auto');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions = txType === 'Income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Add Transaction"
        subtitle="Record an Expense, Income credit, or Refund with real-time keyword categorisation and budget breach checking."
        actions={
          <button
            type="button"
            onClick={onViewTransactions}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            View Ledger
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200/90 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Transaction Entry
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                All fields are validated before updating monthly KPIs
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              {(['Expense', 'Income', 'Refund'] as TransactionType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTxType(t);
                    setCategory('Auto');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    txType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Transaction Date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="e.g. 640.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Swiggy Lunch Order, Uber Airport Ride, BESCOM Electricity Bill"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {description.trim().length > 1 && category === 'Auto' && (
                  <div className="mt-1.5 text-xs text-slate-500">
                    Auto-categoriser preview:{' '}
                    <span className="font-semibold text-blue-700">{detectedCategory}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Merchant Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Swiggy, Amazon, Apollo Pharmacy"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c === 'Auto' ? `Auto-Detect (${detectedCategory})` : c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              {txType === 'Refund' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Original Transaction Reference ID
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TXN-00520"
                    value={refundRef}
                    onChange={(e) => setRefundRef(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Additional context or receipt note"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {txType === 'Refund' && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 text-xs text-blue-900">
                Refund Rule: Refunds are never counted as regular income. They subtract directly from gross expenses in the selected category.
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 text-xs text-red-800">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{successMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={onViewTransactions}
                  className="text-xs font-semibold text-emerald-800 underline underline-offset-2 whitespace-nowrap"
                >
                  View Ledger
                </button>
              </div>
            )}

            {triggeredAlerts.length > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2 text-xs text-orange-900">
                <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Budget Breach Alert:</span>{' '}
                  {triggeredAlerts.map((a) => a.alert_message).join(' ')}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                <PlusCircle className="h-4 w-4" />
                {submitting ? 'Saving...' : `Save ${txType}`}
              </button>
            </div>
          </form>
        </div>

        {/* Side Guidance & Quick Presets */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Quick Sample Presets
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Populate realistic entries to test keyword categorisation and refund subtraction.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setTxType('Expense');
                  setDescription('Swiggy Biryani Dinner');
                  setMerchant('Swiggy');
                  setAmount('540');
                  setCategory('Auto');
                  setPaymentMethod('UPI');
                  setRefundRef('');
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Food Expense · Swiggy Biryani (₹540)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('Refund');
                  setDescription('Amazon Order Return Refund');
                  setMerchant('Amazon');
                  setAmount('1250');
                  setCategory('Shopping');
                  setPaymentMethod('UPI');
                  setRefundRef('TXN-00524');
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Shopping Refund · Amazon Return (₹1,250)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('Income');
                  setDescription('Freelance Analytics Deliverable');
                  setMerchant('Client Retainer');
                  setAmount('15000');
                  setCategory('Auto');
                  setPaymentMethod('Net Banking');
                  setRefundRef('');
                }}
                className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                Freelance Income · Client Payout (₹15,000)
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Validation Rules Enforced
              </h3>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li>1. Amount must be strictly greater than zero.</li>
              <li>2. Calendar date must be valid (YYYY-MM-DD).</li>
              <li>3. Unmatched merchants remain visible as Uncategorised.</li>
              <li>4. Refunds reduce Net Expenses and never inflate Income.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
