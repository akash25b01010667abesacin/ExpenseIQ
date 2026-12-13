import React from 'react';
import { Download, FileText } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { DashboardPayload } from '../types/finance';
import { formatINRPrecise } from '../utils/format';

interface ReportsPageProps {
  year: number;
  month: number;
  dashboard: DashboardPayload;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ year, month, dashboard }) => {
  const reports: Array<{
    type: 'monthly' | 'category' | 'budget' | 'transactions' | 'quality';
    title: string;
    description: string;
  }> = [
    {
      type: 'monthly',
      title: 'Monthly Expense & Budget Report',
      description: 'Category budgets, gross spend, subtracted refunds, net expenses, remaining budget, and PL/SQL breach status.',
    },
    {
      type: 'category',
      title: 'Category-wise Expenditure Summary',
      description: 'Detailed category breakdown reconcilable directly with Oracle SQL views and Power BI DAX measures.',
    },
    {
      type: 'transactions',
      title: 'Full Monthly Transaction History',
      description: 'Every Income, Expense, and Refund transaction within the selected [start, end) month boundary.',
    },
    {
      type: 'quality',
      title: 'Data-Quality Audit Report',
      description: 'Summary of imported rows, removed duplicates, repaired missing fields, invalid amounts, and uncategorised items.',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Reports & Exports"
        subtitle="Export audit-ready CSV statements reconciled across Python, Oracle SQL, and Power BI DAX definitions."
        actions={
          <a
            href={api.reportDownloadUrl(year, month, 'monthly')}
            download
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Monthly Summary
          </a>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reports.map((rep) => (
          <div
            key={rep.type}
            className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
          >
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  {rep.title}
                </h3>
                <p className="text-xs text-slate-500 mt-1">{rep.description}</p>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <a
                href={api.reportDownloadUrl(year, month, rep.type)}
                download
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B162C] rounded-lg hover:bg-slate-800 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Live Monthly Budget vs Actual Preview */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Report Preview · {year}-{String(month).padStart(2, '0')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified reconciliation totals matching Oracle SQL & Power BI DAX formulas
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-slate-700">
            Net Expenses: {formatINRPrecise(dashboard.current.net_expenses)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Budget</th>
                <th className="py-3 px-4 text-right">Gross</th>
                <th className="py-3 px-4 text-right">Refunds</th>
                <th className="py-3 px-4 text-right">Net Spend</th>
                <th className="py-3 px-4 text-right">Remaining</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dashboard.current.category_breakdown.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 font-medium text-slate-900">{row.category}</td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-slate-700">
                    {formatINRPrecise(row.budget_amount)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-slate-700">
                    {formatINRPrecise(row.gross_expenses)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-blue-700">
                    -{formatINRPrecise(row.refunds)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num font-semibold text-right text-slate-900">
                    {formatINRPrecise(row.net_expenses)}
                  </td>
                  <td className="py-2.5 px-4 font-mono-num text-right text-slate-700">
                    {formatINRPrecise(row.remaining_budget)}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Power BI & Oracle Integration Summary */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 space-y-2">
        <h3 className="font-display text-sm font-semibold text-slate-900">
          Power BI & Oracle SQL Integration Artifacts
        </h3>
        <p className="text-xs text-slate-600 leading-relaxed">
          Complete Power BI DAX measures, star-schema relationships, and step-by-step PBIX build instructions are located in{' '}
          <span className="font-mono text-slate-800">powerbi/dax_measures.md</span>,{' '}
          <span className="font-mono text-slate-800">powerbi/data_model.md</span>, and{' '}
          <span className="font-mono text-slate-800">powerbi/dashboard_guide.md</span>. Oracle schema, PL/SQL package{' '}
          <span className="font-mono text-slate-800">PKG_BUDGET_MGMT</span>, and analytical queries reside in{' '}
          <span className="font-mono text-slate-800">database/</span>.
        </p>
      </div>
    </div>
  );
};
