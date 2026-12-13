import React, { useEffect, useState } from 'react';
import { CheckCircle2, FolderKanban } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { CategoryMeta, Transaction } from '../types/finance';
import { formatDateShort, formatINR, formatINRPrecise } from '../utils/format';

interface CategoriesPageProps {
  onDataChanged: () => void;
  onFilterCategory: (category: string) => void;
}

const ASSIGNABLE_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Entertainment',
  'Bills',
  'Healthcare',
  'Education',
];

export const CategoriesPage: React.FC<CategoriesPageProps> = ({
  onDataChanged,
  onFilterCategory,
}) => {
  const [categories, setCategories] = useState<Array<CategoryMeta & { transaction_count: number; total_volume: number }>>([]);
  const [uncategorised, setUncategorised] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, txRes] = await Promise.all([
        api.getCategories(),
        api.getTransactions({ category: 'Uncategorised' }),
      ]);
      setCategories(catRes.categories);
      setUncategorised(txRes.transactions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssign = async (txId: string, newCat: string) => {
    if (!newCat || newCat === 'Uncategorised') return;
    await api.updateTransaction(txId, { category: newCat });
    await loadData();
    onDataChanged();
  };

  const expenseMaxVolume = Math.max(
    1,
    ...categories.filter((c) => c.category_type === 'Expense').map((c) => c.total_volume)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Classification"
        subtitle="Manage canonical spending categories and resolve any transactions flagged as Uncategorised."
      />

      {/* Uncategorised Review Queue */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Uncategorised Transactions Queue
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Unmatched transactions stay visible here for accurate manual classification
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-slate-700">
            {uncategorised.length} pending
          </span>
        </div>

        {uncategorised.length === 0 ? (
          <div className="px-5 py-6 flex items-center gap-2.5 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>All transactions are cleanly categorised.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Merchant</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Assign Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {uncategorised.map((tx) => (
                  <tr key={tx.transaction_id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono-num text-slate-500">{tx.transaction_id}</td>
                    <td className="py-3 px-4 font-mono-num text-slate-700">{formatDateShort(tx.transaction_date)}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{tx.description}</td>
                    <td className="py-3 px-4 text-slate-600">{tx.merchant_name}</td>
                    <td className="py-3 px-4 font-mono-num font-semibold text-slate-900 text-right">
                      {formatINRPrecise(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        aria-label={`Assign category for ${tx.transaction_id}`}
                        defaultValue="Uncategorised"
                        onChange={(e) => handleAssign(tx.transaction_id, e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 font-medium focus:border-blue-600"
                      >
                        <option value="Uncategorised" disabled>
                          Select category...
                        </option>
                        {ASSIGNABLE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Directory Grid */}
      <div>
        <h3 className="font-display text-base font-semibold text-slate-900 mb-3">
          Canonical Categories ({categories.length})
        </h3>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const barPct =
                cat.category_type === 'Expense'
                  ? Math.min(100, Math.round((cat.total_volume / expenseMaxVolume) * 100))
                  : 100;

              return (
                <div
                  key={cat.category_id}
                  className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.accent }}
                        />
                        <h4 className="font-display text-sm font-semibold text-slate-900">
                          {cat.category_name}
                        </h4>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {cat.category_type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">{cat.description}</p>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${barPct}%`, backgroundColor: cat.accent }}
                      />
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono-num font-bold text-slate-900">
                          {formatINR(cat.total_volume)}
                        </span>
                        <span className="text-slate-400"> · {cat.transaction_count} txns</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onFilterCategory(cat.category_name)}
                        className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                      >
                        <FolderKanban className="h-3.5 w-3.5" />
                        Inspect
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
