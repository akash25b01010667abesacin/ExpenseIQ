import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, Play, Save, Target, Wallet } from 'lucide-react';
import { BudgetComparisonChart } from '../charts/OverviewCharts';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { BudgetAlert, CategoryBudgetRow } from '../types/finance';
import { formatINR, formatINRPrecise } from '../utils/format';

interface MonthlyBudgetPageProps {
  year: number;
  month: number;
  categoryBreakdown: CategoryBudgetRow[];
  alerts: BudgetAlert[];
  onDataChanged: () => void;
}

export const MonthlyBudgetPage: React.FC<MonthlyBudgetPageProps> = ({
  year,
  month,
  categoryBreakdown,
  alerts,
  onDataChanged,
}) => {
  const [draftBudgets, setDraftBudgets] = useState<Record<string, string>>({});
  const [savingCat, setSavingCat] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);

  const budgetedRows = categoryBreakdown.filter(
    (c) => c.budget_amount > 0 || ['Food', 'Travel', 'Shopping', 'Entertainment', 'Bills', 'Healthcare', 'Education'].includes(c.category)
  );

  useEffect(() => {
    const next: Record<string, string> = {};
    budgetedRows.forEach((r) => {
      next[r.category] = String(r.budget_amount);
    });
    setDraftBudgets(next);
  }, [categoryBreakdown, year, month]);

  const totalBudget = budgetedRows.reduce((s, r) => s + r.budget_amount, 0);
  const totalNet = budgetedRows.reduce((s, r) => s + r.net_expenses, 0);
  const totalRemaining = totalBudget - totalNet;

  const handleSaveBudget = async (category: string) => {
    const amt = Number(draftBudgets[category]);
    if (!Number.isFinite(amt) || amt < 0) return;
    setSavingCat(category);
    try {
      await api.upsertBudget({
        category,
        budget_year: year,
        budget_month: month,
        budget_amount: amt,
      });
      onDataChanged();
    } finally {
      setSavingCat(null);
    }
  };

  const handleRunProcedure = async () => {
    setChecking(true);
    setCheckMessage(null);
    try {
      const res = await api.runBudgetCheck(year, month);
      setCheckMessage(
        `${res.procedure} executed: ${res.alerts.length} active budget breach alert(s) verified without duplicates.`
      );
      onDataChanged();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monthly Budget & Alerts"
        subtitle="Allocate category spending limits and trigger PL/SQL-equivalent CHECK_MONTHLY_BUDGET breach detection."
        actions={
          <button
            type="button"
            onClick={handleRunProcedure}
            disabled={checking}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B162C] rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            {checking ? 'Validating...' : 'Run Budget Breach Check'}
          </button>
        }
      />

      {/* 4-Card Budget Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Allocated Budget</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
              {formatINR(totalBudget)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Target className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Budgeted Net Spend</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
              {formatINR(totalNet)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <Layers className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Remaining Headroom</div>
            <div className={`font-mono-num text-lg font-bold mt-1 ${totalRemaining < 0 ? 'text-orange-700' : 'text-emerald-700'}`}>
              {formatINR(totalRemaining)}
            </div>
          </div>
          <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${totalRemaining < 0 ? 'bg-orange-50 text-orange-700' : 'bg-emerald-50 text-emerald-700'}`}>
            <Wallet className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Active Breaches</div>
            <div className={`font-mono-num text-lg font-bold mt-1 ${alerts.length > 0 ? 'text-orange-700' : 'text-emerald-700'}`}>
              {alerts.length}
            </div>
          </div>
          <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${alerts.length > 0 ? 'bg-orange-50 text-orange-700' : 'bg-emerald-50 text-emerald-700'}`}>
            <AlertTriangle className="h-4 w-4" />
          </div>
        </div>
      </div>

      {checkMessage && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-xs font-medium text-blue-900">
          {checkMessage}
        </div>
      )}

      {/* Comparative Budget vs Actual Chart */}
      <BudgetComparisonChart categories={categoryBreakdown} />

      {/* Budget vs Actual Editable Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Category Limit Configuration
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust any monthly limit below and click Update to recompute utilisation and breach alerts
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Gross Spend</th>
                <th className="py-3 px-4 text-right">Refunds</th>
                <th className="py-3 px-4 text-right">Net Spend</th>
                <th className="py-3 px-4 text-right">Monthly Budget (INR)</th>
                <th className="py-3 px-4 text-right">Remaining</th>
                <th className="py-3 px-4 text-right">Utilisation</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {budgetedRows.map((row) => {
                const isExceeded = row.status === 'Budget Exceeded';
                const isFull = row.status === 'Budget Fully Utilised';
                return (
                  <tr key={row.category} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.category}</td>
                    <td className="py-3 px-4 font-mono-num text-right text-slate-700">
                      {formatINRPrecise(row.gross_expenses)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right text-blue-700">
                      -{formatINRPrecise(row.refunds)}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-semibold text-right text-slate-900">
                      {formatINRPrecise(row.net_expenses)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min="0"
                        step="100"
                        aria-label={`Budget amount for ${row.category}`}
                        value={draftBudgets[row.category] ?? String(row.budget_amount)}
                        onChange={(e) =>
                          setDraftBudgets((prev) => ({ ...prev, [row.category]: e.target.value }))
                        }
                        className="w-28 px-2.5 py-1.5 text-right font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </td>
                    <td
                      className={`py-3 px-4 font-mono-num font-semibold text-right ${
                        row.remaining_budget < 0 ? 'text-orange-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatINRPrecise(row.remaining_budget)}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right text-slate-700">
                      {row.utilisation_pct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isExceeded
                            ? 'text-orange-700'
                            : isFull
                              ? 'text-purple-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {isExceeded ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={savingCat === row.category}
                        onClick={() => handleSaveBudget(row.category)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingCat === row.category ? '...' : 'Update'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deduplicated Budget Alerts Log */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Active Budget Breach Alerts (BUDGET_ALERTS)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Deduplicated per user, category, month, and year
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-orange-700">
            {alerts.length} Active
          </span>
        </div>

        {alerts.length === 0 ? (
          <div className="py-4 text-xs text-slate-500">
            No active budget breaches for {month}/{year}.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {alerts.map((al) => (
              <div key={al.alert_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900">{al.alert_message}</div>
                    <div className="text-slate-500 mt-0.5 font-mono-num">
                      Alert ID: {al.alert_id} · Status: {al.alert_status}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num font-bold text-orange-700 shrink-0">
                  Exceeded: {formatINR(al.exceeded_amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
