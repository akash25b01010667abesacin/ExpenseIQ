import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Layers,
  PiggyBank,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  CategoryDistributionChart,
  IncomeVsExpenseChart,
  SpendingTrendChart,
} from '../charts/OverviewCharts';
import { PageHeader } from '../components/PageHeader';
import { Sparkline } from '../components/Sparkline';
import type { DashboardPayload } from '../types/finance';
import { formatDateShort, formatINR, formatINRPrecise, formatPctChange } from '../utils/format';

interface OverviewPageProps {
  dashboard: DashboardPayload;
  onAddExpense: () => void;
  onViewAllTransactions: (categoryFilter?: string) => void;
  onManageBudgets: () => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  dashboard,
  onAddExpense,
  onViewAllTransactions,
  onManageBudgets,
}) => {
  const [trendWindow, setTrendWindow] = useState<6 | 12>(12);
  const { current, previous, alerts, monthly_trend, recent_transactions, insights } = dashboard;

  const recent6 = monthly_trend.slice(-6);
  const incomeSeries = recent6.map((m) => m.income);
  const expenseSeries = recent6.map((m) => m.net_expenses);
  const savingsSeries = recent6.map((m) => m.savings);
  const remainingSeries = recent6.map((m) => current.total_budget - m.net_expenses);
  const utilSeries = recent6.map((m) =>
    current.total_budget > 0 ? (m.net_expenses / current.total_budget) * 100 : 0
  );

  const incomeDelta = formatPctChange(current.total_income, previous.total_income);
  const expenseDelta = formatPctChange(current.net_expenses, previous.net_expenses);
  const budgetRemDelta = formatPctChange(current.remaining_budget, previous.remaining_budget);
  const savingsDelta = formatPctChange(current.savings_amount, previous.savings_amount);
  const txDelta = formatPctChange(current.transaction_count, previous.transaction_count);
  const utilDelta = formatPctChange(current.budget_utilisation_pct, previous.budget_utilisation_pct);

  const kpiCards = [
    {
      label: 'Total Monthly Income',
      value: formatINR(current.total_income),
      sub: `${current.income_count} income credits`,
      delta: incomeDelta,
      favorable: incomeDelta.pct >= 0,
      icon: IndianRupee,
      accentBg: 'bg-emerald-50 text-emerald-700',
      sparkColor: '#16A34A',
      sparkValues: incomeSeries,
    },
    {
      label: 'Total Monthly Expenses',
      value: formatINR(current.net_expenses),
      sub: `Gross ${formatINR(current.gross_expenses)} · Refunds -${formatINR(current.total_refunds)}`,
      delta: expenseDelta,
      favorable: expenseDelta.pct <= 0,
      icon: CreditCard,
      accentBg: 'bg-blue-50 text-blue-700',
      sparkColor: '#2563EB',
      sparkValues: expenseSeries,
    },
    {
      label: 'Remaining Budget',
      value: formatINR(current.remaining_budget),
      sub: `Of ${formatINR(current.total_budget)} allocated`,
      delta: budgetRemDelta,
      favorable: current.remaining_budget >= 0,
      icon: Wallet,
      accentBg: current.remaining_budget >= 0 ? 'bg-purple-50 text-purple-700' : 'bg-orange-50 text-orange-700',
      sparkColor: '#7C3AED',
      sparkValues: remainingSeries,
    },
    {
      label: 'Savings Amount',
      value: formatINR(current.savings_amount),
      sub: `Savings rate ${current.savings_rate_pct.toFixed(1)}%`,
      delta: savingsDelta,
      favorable: current.savings_amount >= 0,
      icon: PiggyBank,
      accentBg: 'bg-emerald-50 text-emerald-700',
      sparkColor: '#16A34A',
      sparkValues: savingsSeries,
    },
    {
      label: 'Total Transactions',
      value: String(current.transaction_count),
      sub: `${current.expense_count} expenses · ${current.refund_count} refunds`,
      delta: txDelta,
      favorable: true,
      icon: Receipt,
      accentBg: 'bg-slate-100 text-slate-700',
      sparkColor: '#475569',
      sparkValues: [],
    },
    {
      label: 'Budget Utilisation',
      value: `${current.budget_utilisation_pct.toFixed(1)}%`,
      sub: alerts.length > 0 ? `${alerts.length} category breaches` : 'All categories within limit',
      delta: utilDelta,
      favorable: current.budget_utilisation_pct <= 100,
      icon: Layers,
      accentBg: current.budget_utilisation_pct > 100 ? 'bg-orange-50 text-orange-700' : 'bg-blue-50 text-blue-700',
      sparkColor: current.budget_utilisation_pct > 100 ? '#EA580C' : '#2563EB',
      sparkValues: utilSeries,
    },
  ];

  const budgetedCategories = current.category_breakdown.filter((c) => c.budget_amount > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Overview"
        subtitle="Real-time cashflow, refund-adjusted expenditure, and category budget compliance for the selected month."
        actions={
          <>
            <button
              type="button"
              onClick={onManageBudgets}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Check Budgets
            </button>
            <button
              type="button"
              onClick={onAddExpense}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>
          </>
        }
      />

      {/* Active Budget Breach Banner if any */}
      {alerts.length > 0 && (
        <div className="bg-orange-50/90 border border-orange-200 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-orange-600 shrink-0 mt-0.5 sm:mt-0" />
            <div className="text-sm text-orange-950">
              <span className="font-semibold">Budget Breach Detected:</span>{' '}
              {alerts.map((a) => `${a.category} (+${formatINR(a.exceeded_amount)})`).join(' · ')}
            </div>
          </div>
          <button
            type="button"
            onClick={onManageBudgets}
            className="text-xs font-semibold text-orange-800 hover:text-orange-950 underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            Review Alerts
          </button>
        </div>
      )}

      {/* 6 Executive KPI Cards with Sparklines */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" aria-label="Key Financial Indicators">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          const DeltaIcon = kpi.delta.direction === 'up' ? ArrowUpRight : ArrowDownRight;
          return (
            <div
              key={kpi.label}
              className="bg-white border border-slate-200/90 rounded-xl p-5 hover:border-slate-300 transition-all duration-150"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <span>{kpi.label}</span>
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-slate-900 mt-2 tracking-tight">
                    {kpi.value}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className={`h-9 w-9 rounded-lg flex items-center justify-center ${kpi.accentBg}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 truncate">{kpi.sub}</div>
                  <div
                    className={`mt-1 inline-flex items-center gap-0.5 font-mono-num text-xs font-medium ${
                      kpi.favorable ? 'text-emerald-700' : 'text-orange-700'
                    }`}
                  >
                    {kpi.delta.direction !== 'flat' && <DeltaIcon className="h-3.5 w-3.5" />}
                    {kpi.delta.label}
                  </div>
                </div>
                {kpi.sparkValues.length > 1 && (
                  <Sparkline values={kpi.sparkValues} stroke={kpi.sparkColor} />
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Charts Row 1: Trend + Category Distribution */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7">
          <SpendingTrendChart
            data={monthly_trend}
            monthsWindow={trendWindow}
            onToggleWindow={setTrendWindow}
            monthlyBudget={current.total_budget}
          />
        </div>
        <div className="xl:col-span-5">
          <CategoryDistributionChart
            categories={current.category_breakdown}
            onSelectCategory={(cat) => onViewAllTransactions(cat)}
          />
        </div>
      </section>

      {/* Charts Row 2: Income vs Expenses + Budget vs Actual Progress */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-6">
          <IncomeVsExpenseChart data={monthly_trend} />
        </div>

        <div className="xl:col-span-6 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Budget vs Actual Spending
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Category-wise utilisation after refund subtraction
              </p>
            </div>
            <button
              type="button"
              onClick={onManageBudgets}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Adjust Limits
            </button>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-center">
            {budgetedCategories.map((row) => {
              const clampedWidth = Math.min(100, Math.max(0, row.utilisation_pct));
              const isExceeded = row.status === 'Budget Exceeded';
              const isFull = row.status === 'Budget Fully Utilised';
              const barColor = isExceeded
                ? 'bg-orange-600'
                : isFull
                  ? 'bg-purple-600'
                  : 'bg-blue-600';

              return (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2 font-medium text-slate-800">
                      <span>{row.category}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className={isExceeded ? 'text-orange-700 font-semibold' : 'text-slate-500'}>
                        {row.status}
                      </span>
                    </div>
                    <div className="font-mono-num text-slate-700">
                      {formatINR(row.net_expenses)} / {formatINR(row.budget_amount)}{' '}
                      <span className={isExceeded ? 'text-orange-700 font-semibold' : 'text-slate-400'}>
                        ({row.utilisation_pct.toFixed(0)}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${clampedWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Row: Recent 10 Transactions + Financial Insights */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Recent Transactions
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest 10 records in selected month
              </p>
            </div>
            <button
              type="button"
              onClick={() => onViewAllTransactions()}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recent_transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No transactions recorded for this month.
                    </td>
                  </tr>
                ) : (
                  recent_transactions.map((tx) => {
                    const isIncome = tx.transaction_type === 'Income';
                    const isRefund = tx.transaction_type === 'Refund';
                    return (
                      <tr key={tx.transaction_id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                          {formatDateShort(tx.transaction_date)}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900 truncate max-w-[220px]">
                            {tx.description}
                          </div>
                          <div className="text-xs text-slate-500">
                            {tx.merchant_name}
                            {isRefund ? ' · Refund' : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {tx.category}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {tx.payment_method}
                        </td>
                        <td
                          className={`py-2.5 px-4 font-mono-num text-xs font-semibold text-right whitespace-nowrap ${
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
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Financial Insights
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated spending patterns and monthly variance
            </p>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {insights.map((item) => {
              const Icon =
                item.tone === 'danger'
                  ? AlertTriangle
                  : item.tone === 'positive'
                    ? CheckCircle2
                    : item.tone === 'warning'
                      ? TrendingUp
                      : TrendingDown;
              const iconColor =
                item.tone === 'danger'
                  ? 'text-orange-600'
                  : item.tone === 'positive'
                    ? 'text-emerald-600'
                    : item.tone === 'warning'
                      ? 'text-amber-600'
                      : 'text-blue-600';

              return (
                <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.detail}</div>
                    </div>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0">
                    {item.metric}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
