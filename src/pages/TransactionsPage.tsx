import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CreditCard,
  Edit3,
  Eye,
  IndianRupee,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { PaymentMethod, Transaction, TransactionType } from '../types/finance';
import { formatDateShort, formatINRPrecise } from '../utils/format';

interface TransactionsPageProps {
  initialSearch?: string;
  initialCategory?: string;
  onDataChanged: () => void;
  onOpenAdd: () => void;
}

const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Entertainment',
  'Bills',
  'Healthcare',
  'Education',
  'Uncategorised',
];
const INCOME_CATEGORIES = ['Salary', 'Freelance'];
const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Debit Card', 'Credit Card', 'Net Banking'];

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  initialSearch = '',
  initialCategory = 'All',
  onDataChanged,
  onOpenAdd,
}) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [paymentMethod, setPaymentMethod] = useState('All');
  const [txType, setTxType] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);

  const [viewing, setViewing] = useState<Transaction | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editForm, setEditForm] = useState<Partial<Transaction>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const fetchList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTransactions({
        search,
        category,
        payment_method: paymentMethod,
        transaction_type: txType,
        start_date: startDate,
        end_date: endDate,
        sort_by: sortBy,
        sort_dir: sortDir,
      });
      setTransactions(res.transactions);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchList();
  }, [search, category, paymentMethod, txType, startDate, endDate, sortBy, sortDir]);

  const totals = useMemo(() => {
    let income = 0;
    let gross = 0;
    let refunds = 0;
    for (const tx of transactions) {
      if (tx.transaction_type === 'Income') income += tx.amount;
      else if (tx.transaction_type === 'Expense') gross += tx.amount;
      else if (tx.transaction_type === 'Refund') refunds += tx.amount;
    }
    return {
      income,
      gross,
      refunds,
      net: gross - refunds,
    };
  }, [transactions]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(transactions.length / pageSize));
  const pagedRows = transactions.slice((page - 1) * pageSize, page * pageSize);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTransaction(id);
      await fetchList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const openEditModal = (tx: Transaction) => {
    setEditing(tx);
    setEditForm({
      transaction_date: tx.transaction_date,
      description: tx.description,
      amount: tx.amount,
      transaction_type: tx.transaction_type,
      category: tx.category,
      payment_method: tx.payment_method,
      merchant_name: tx.merchant_name,
      refund_reference: tx.refund_reference || '',
      notes: tx.notes || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError(null);
    try {
      await api.updateTransaction(editing.transaction_id, editForm);
      setEditing(null);
      await fetchList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickCategory = async (tx: Transaction, newCategory: string) => {
    try {
      await api.updateTransaction(tx.transaction_id, { category: newCategory });
      await fetchList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update category.');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setPaymentMethod('All');
    setTxType('All');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters = Boolean(search || category !== 'All' || paymentMethod !== 'All' || txType !== 'All' || startDate || endDate);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions Ledger"
        subtitle="Search, filter, inspect, edit, or reconcile every income, expense, and refund entry."
        actions={
          <>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              New Transaction
            </button>
          </>
        }
      />

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Filtered Income</div>
            <div className="font-mono-num text-lg font-bold text-emerald-700 mt-1">
              {formatINRPrecise(totals.income)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <IndianRupee className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Gross Expenses</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
              {formatINRPrecise(totals.gross)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <CreditCard className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Total Refunds</div>
            <div className="font-mono-num text-lg font-bold text-blue-700 mt-1">
              -{formatINRPrecise(totals.refunds)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <RotateCcw className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Net Expenses</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
              {formatINRPrecise(totals.net)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <Wallet className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, merchant, description..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Categories</option>
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by payment method"
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Methods</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by transaction type"
          value={txType}
          onChange={(e) => setTxType(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
        >
          <option value="All">All Types</option>
          <option value="Expense">Expense</option>
          <option value="Income">Income</option>
          <option value="Refund">Refund</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          />
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-2.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <span className="font-mono-num font-semibold text-slate-900">{transactions.length}</span> matching records
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'date') setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                else {
                  setSortBy('date');
                  setSortDir('desc');
                }
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-600 whitespace-nowrap"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Date ({sortBy === 'date' ? sortDir.toUpperCase() : '—'})
            </button>
            <button
              type="button"
              onClick={() => {
                if (sortBy === 'amount') setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                else {
                  setSortBy('amount');
                  setSortDir('desc');
                }
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-blue-600 whitespace-nowrap"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Amount ({sortBy === 'amount' ? sortDir.toUpperCase() : '—'})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Description & Merchant</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                pagedRows.map((tx) => {
                  const isIncome = tx.transaction_type === 'Income';
                  const isRefund = tx.transaction_type === 'Refund';
                  const isUncat = tx.category === 'Uncategorised';

                  return (
                    <tr key={tx.transaction_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono-num text-slate-500 whitespace-nowrap">
                        {tx.transaction_id}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-slate-700 whitespace-nowrap">
                        {formatDateShort(tx.transaction_date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{tx.description}</div>
                        <div className="text-[11px] text-slate-500">
                          {tx.merchant_name}
                          {tx.refund_reference ? ` · Ref: ${tx.refund_reference}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            isIncome
                              ? 'text-emerald-700'
                              : isRefund
                                ? 'text-blue-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isUncat ? (
                          <select
                            aria-label={`Assign category for ${tx.transaction_id}`}
                            value={tx.category}
                            onChange={(e) => handleQuickCategory(tx, e.target.value)}
                            className="px-2 py-1 text-xs bg-amber-50 border border-amber-300 rounded text-amber-900 font-medium"
                          >
                            <option value="Uncategorised">Uncategorised</option>
                            {EXPENSE_CATEGORIES.filter((c) => c !== 'Uncategorised').map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700">{tx.category}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{tx.payment_method}</td>
                      <td
                        className={`py-3 px-4 font-mono-num font-semibold text-right whitespace-nowrap ${
                          isIncome
                            ? 'text-emerald-700'
                            : isRefund
                              ? 'text-blue-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : isRefund ? '-' : ''}
                        {formatINRPrecise(tx.amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewing(tx)}
                            title="View Details"
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            title="Edit Transaction"
                            className="p-1.5 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx.transaction_id)}
                            title="Delete Transaction"
                            className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page <span className="font-mono-num font-semibold">{page}</span> of{' '}
              <span className="font-mono-num font-semibold">{totalPages}</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* View Detail Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Transaction Details
              </h3>
              <button
                type="button"
                onClick={() => setViewing(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">Transaction ID</dt>
                <dd className="font-mono-num font-semibold text-slate-900 mt-0.5">{viewing.transaction_id}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Date</dt>
                <dd className="font-mono-num text-slate-900 mt-0.5">{viewing.transaction_date}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Description</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{viewing.description}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Amount</dt>
                <dd className="font-mono-num font-bold text-slate-900 mt-0.5">{formatINRPrecise(viewing.amount)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Type</dt>
                <dd className="text-slate-900 mt-0.5">{viewing.transaction_type}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Category</dt>
                <dd className="text-slate-900 mt-0.5">{viewing.category}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Payment Method</dt>
                <dd className="text-slate-900 mt-0.5">{viewing.payment_method}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Merchant</dt>
                <dd className="text-slate-900 mt-0.5">{viewing.merchant_name}</dd>
              </div>
              {viewing.refund_reference && (
                <div>
                  <dt className="text-slate-500">Refund Reference</dt>
                  <dd className="font-mono-num text-blue-700 mt-0.5">{viewing.refund_reference}</dd>
                </div>
              )}
              {viewing.notes && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Notes</dt>
                  <dd className="text-slate-700 mt-0.5">{viewing.notes}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Edit Transaction · <span className="font-mono-num">{editing.transaction_id}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editForm.transaction_date || ''}
                  onChange={(e) => setEditForm({ ...editForm, transaction_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Amount (INR)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={editForm.amount ?? ''}
                  onChange={(e) => setEditForm({ ...editForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono-num"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={editForm.description || ''}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Type</label>
                <select
                  value={editForm.transaction_type || 'Expense'}
                  onChange={(e) => setEditForm({ ...editForm, transaction_type: e.target.value as TransactionType })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="Expense">Expense</option>
                  <option value="Income">Income</option>
                  <option value="Refund">Refund</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={editForm.category || ''}
                  onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={editForm.payment_method || 'UPI'}
                  onChange={(e) => setEditForm({ ...editForm, payment_method: e.target.value as PaymentMethod })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Merchant</label>
                <input
                  type="text"
                  value={editForm.merchant_name || ''}
                  onChange={(e) => setEditForm({ ...editForm, merchant_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={editForm.notes || ''}
                  onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
