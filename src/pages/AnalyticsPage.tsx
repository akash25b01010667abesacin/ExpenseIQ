import React from 'react';
import { CalendarDays, CreditCard, Percent, RotateCcw } from 'lucide-react';
import {
  CategoryDistributionChart,
  IncomeVsExpenseChart,
  PaymentMethodChart,
} from '../charts/OverviewCharts';
import { PageHeader } from '../components/PageHeader';
import type { DashboardPayload } from '../types/finance';
import { formatINR, formatINRPrecise } from '../utils/format';

interface AnalyticsPageProps {
  dashboard: DashboardPayload;
  onSelectCategory: (category: string) => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ dashboard, onSelectCategory }) => {
  const { current, monthly_trend, payment_methods } = dashboard;
  const totalNet = current.net_expenses;

  const daysInMonth = new Date(Date.UTC(current.year, current.month, 0)).getUTCDate();
  const avgDailySpend = daysInMonth > 0 ? current.net_expenses / daysInMonth : 0;
  const refundRatio =
    current.gross_expenses > 0 ? (current.total_refunds / current.gross_expenses) * 100 : 0;
  const topPayment = payment_methods[0];

  const rankedCategories = [...current.category_breakdown]
    .filter((c) => c.gross_expenses > 0 || c.refunds > 0 || c.budget_amount > 0)
    .sort((a, b) => b.net_expenses - a.net_expenses);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Spending Analytics"
        subtitle="Multi-dimensional analysis across payment channels, category rankings, savings rate, and 12-month cashflow."
      />

      {/* 4 Analytical KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Avg Daily Spend</div>
            <div className="font-mono-num text-lg font-bold text-slate-900 mt-1">
              {formatINR(avgDailySpend)}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <CalendarDays className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Savings Rate</div>
            <div className="font-mono-num text-lg font-bold text-emerald-700 mt-1">
              {current.savings_rate_pct.toFixed(1)}%
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Percent className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Refund Recovery</div>
            <div className="font-mono-num text-lg font-bold text-blue-700 mt-1">
              {refundRatio.toFixed(1)}%
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <RotateCcw className="h-4 w-4" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Top Payment Mode</div>
            <div className="font-display text-base font-bold text-slate-900 mt-1 truncate">
              {topPayment ? `${topPayment.payment_method} (${topPayment.share_pct}%)` : '—'}
            </div>
          </div>
          <div className="h-9 w-9 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
            <CreditCard className="h-4 w-4" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-6">
          <PaymentMethodChart data={payment_methods} />
        </div>
        <div className="xl:col-span-6">
          <CategoryDistributionChart
            categories={current.category_breakdown}
            onSelectCategory={onSelectCategory}
          />
        </div>
      </div>

      <IncomeVsExpenseChart data={monthly_trend} />

      {/* Category Share & Refund Reconciliation Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Category Spending Share & Refund Reconciliation
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Mirrors Oracle SQL RATIO_TO_REPORT & DENSE_RANK analytics
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Gross Spend</th>
                <th className="py-3 px-4 text-right">Refunds</th>
                <th className="py-3 px-4 text-right">Net Spend</th>
                <th className="py-3 px-4 text-right">Share %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedCategories.map((row, idx) => {
                const share = totalNet > 0 ? ((row.net_expenses / totalNet) * 100).toFixed(1) : '0.0';
                return (
                  <tr key={row.category} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono-num text-slate-500">#{idx + 1}</td>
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
                    <td className="py-3 px-4 font-mono-num text-right text-slate-700">{share}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 12-Month Reconciliation Table */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-display text-base font-semibold text-slate-900">
            12-Month Cashflow Ledger
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Income</th>
                <th className="py-3 px-4 text-right">Gross Expenses</th>
                <th className="py-3 px-4 text-right">Refunds</th>
                <th className="py-3 px-4 text-right">Net Expenses</th>
                <th className="py-3 px-4 text-right">Net Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthly_trend.map((m) => (
                <tr key={m.period} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{m.label}</td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-emerald-700">
                    {formatINR(m.income)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-slate-700">
                    {formatINR(m.gross_expenses)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-blue-700">
                    -{formatINR(m.refunds)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num font-semibold text-right text-slate-900">
                    {formatINR(m.net_expenses)}
                  </td>
                  <td
                    className={`py-2.5 px-4 font-mono-num font-semibold text-right ${
                      m.savings >= 0 ? 'text-emerald-700' : 'text-orange-700'
                    }`}
                  >
                    {formatINR(m.savings)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
