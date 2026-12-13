import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryBudgetRow, MonthlyTrendPoint, PaymentMethodSummary } from '../types/finance';
import { CATEGORY_COLORS, formatINR } from '../utils/format';

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

const DarkChartTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  valueFormatter?: (v: number, name?: string) => string;
}> = ({ active, payload, label, valueFormatter }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-[#0B162C] text-white border border-slate-700/80 rounded-lg px-3.5 py-2.5 shadow-xl text-xs min-w-[165px]">
      {label && <div className="font-display font-semibold text-slate-200 mb-1.5">{label}</div>}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const numeric = Number(entry.value || 0);
          const display = valueFormatter ? valueFormatter(numeric, entry.name) : formatINR(numeric, true);
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span
                  className="h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: entry.color || '#60A5FA' }}
                />
                <span>{entry.name}</span>
              </span>
              <span className="font-mono-num font-semibold text-white">{display}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SpendingTrendChart: React.FC<{
  data: MonthlyTrendPoint[];
  monthsWindow: 6 | 12;
  onToggleWindow: (w: 6 | 12) => void;
  monthlyBudget?: number;
}> = ({ data, monthsWindow, onToggleWindow, monthlyBudget }) => {
  const sliced = monthsWindow === 6 ? data.slice(-6) : data;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Monthly Spending Trend
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Net expenditure after subtracting refunds ({monthsWindow}-month window)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => onToggleWindow(6)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              monthsWindow === 6 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            6M
          </button>
          <button
            type="button"
            onClick={() => onToggleWindow(12)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              monthsWindow === 12 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            12M
          </button>
        </div>
      </div>

      <div className="h-68 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sliced} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="netSpendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
            />
            <Tooltip content={<DarkChartTooltip />} />
            {monthlyBudget && monthlyBudget > 0 && (
              <ReferenceLine
                y={monthlyBudget}
                stroke="#EA580C"
                strokeDasharray="4 4"
                label={{
                  value: `Budget ${formatINR(monthlyBudget)}`,
                  position: 'insideTopRight',
                  fill: '#C2410C',
                  fontSize: 10,
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="net_expenses"
              name="Net Expenses"
              stroke="#2563EB"
              strokeWidth={2.5}
              fill="url(#netSpendFill)"
              dot={{ r: 3, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              activeDot={{ r: 5, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="gross_expenses"
              name="Gross Expenses"
              stroke="#94A3B8"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const CategoryDistributionChart: React.FC<{
  categories: CategoryBudgetRow[];
  onSelectCategory?: (category: string) => void;
}> = ({ categories, onSelectCategory }) => {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);

  const active = categories
    .filter((c) => c.net_expenses > 0)
    .sort((a, b) => b.net_expenses - a.net_expenses);
  const total = active.reduce((s, c) => s + c.net_expenses, 0);

  const focusedItem = hoveredCat ? active.find((a) => a.category === hoveredCat) : null;
  const centerLabel = focusedItem ? focusedItem.category : 'Total Net Spend';
  const centerAmount = focusedItem ? focusedItem.net_expenses : total;

  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col h-full">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Expense Category Distribution
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Hover to inspect or click any category to filter transactions
        </p>
      </div>

      {active.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-sm text-slate-500">
          No expense data recorded for this period.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center flex-1">
          <div className="sm:col-span-6 h-58 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={active}
                  dataKey="net_expenses"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={2}
                  onMouseEnter={(_, idx) => setHoveredCat(active[idx]?.category || null)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onClick={(entry) => {
                    const cat = (entry as { category?: string; name?: string })?.category || entry?.name;
                    if (cat) onSelectCategory?.(String(cat));
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {active.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[entry.category] || '#64748B'}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                      opacity={hoveredCat && hoveredCat !== entry.category ? 0.45 : 1}
                    />
                  ))}
                </Pie>
                <Tooltip content={<DarkChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[11px] font-medium text-slate-500 truncate max-w-[100px]">
                {centerLabel}
              </span>
              <span className="font-mono-num text-sm font-bold text-slate-900 mt-0.5">
                {formatINR(centerAmount)}
              </span>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-1.5">
            {active.map((item) => {
              const pct = total > 0 ? ((item.net_expenses / total) * 100).toFixed(1) : '0.0';
              const isHighlighted = hoveredCat === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  onMouseEnter={() => setHoveredCat(item.category)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onClick={() => onSelectCategory?.(item.category)}
                  className={`w-full flex items-center justify-between text-left py-1.5 px-2.5 rounded-lg transition-colors ${
                    isHighlighted ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[item.category] || '#64748B' }}
                    />
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {item.category}
                    </span>
                  </span>
                  <span className="font-mono-num text-xs text-slate-900 shrink-0">
                    {formatINR(item.net_expenses)} <span className="text-slate-400">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const IncomeVsExpenseChart: React.FC<{ data: MonthlyTrendPoint[] }> = ({ data }) => {
  const sliced = data.slice(-6);
  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col h-full">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Income vs Expenses & Net Savings
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          6-month comparative cashflow with retained savings trajectory
        </p>
      </div>
      <div className="h-68 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={sliced} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
            />
            <Tooltip content={<DarkChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="income" name="Income" fill="#16A34A" radius={[4, 4, 0, 0]} barSize={18} />
            <Bar dataKey="net_expenses" name="Net Expenses" fill="#2563EB" radius={[4, 4, 0, 0]} barSize={18} />
            <Line
              type="monotone"
              dataKey="savings"
              name="Savings"
              stroke="#7C3AED"
              strokeWidth={2}
              dot={{ r: 3, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 1.5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const PaymentMethodChart: React.FC<{ data: PaymentMethodSummary[] }> = ({ data }) => {
  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col h-full">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Payment Method Breakdown
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Expenditure volume across UPI, cards, net banking, and cash
        </p>
      </div>
      <div className="h-64 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 24, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
            />
            <YAxis type="category" dataKey="payment_method" tick={{ fill: '#334155', fontSize: 12 }} axisLine={false} tickLine={false} width={92} />
            <Tooltip content={<DarkChartTooltip />} />
            <Bar dataKey="amount" name="Spend Volume" fill="#7C3AED" radius={[0, 4, 4, 0]} barSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const BudgetComparisonChart: React.FC<{ categories: CategoryBudgetRow[] }> = ({ categories }) => {
  const budgeted = categories.filter((c) => c.budget_amount > 0);
  return (
    <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Category Budget vs Actual Net Spend
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Visual variance across allocated monthly budgets (INR)
        </p>
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={budgeted} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
            <XAxis dataKey="category" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
            />
            <Tooltip content={<DarkChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="budget_amount" name="Allocated Budget" fill="#CBD5E1" radius={[4, 4, 0, 0]} barSize={18} />
            <Bar dataKey="net_expenses" name="Net Actual" radius={[4, 4, 0, 0]} barSize={18}>
              {budgeted.map((entry) => (
                <Cell
                  key={entry.category}
                  fill={entry.status === 'Budget Exceeded' ? '#EA580C' : '#2563EB'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
