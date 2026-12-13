import React from 'react';
import {
  BarChart3,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  PieChart,
  PlusCircle,
  ReceiptText,
  Settings,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { formatINR } from '../utils/format';

export type NavSection =
  | 'overview'
  | 'transactions'
  | 'add-expense'
  | 'categories'
  | 'monthly-budget'
  | 'analytics'
  | 'import-csv'
  | 'reports'
  | 'settings';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  alertCount: number;
  uncategorisedCount: number;
  monthlySavings: number;
  savingsGoal: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    heading: 'Core Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transactions', icon: ReceiptText },
      { id: 'add-expense', label: 'Add Expense', icon: PlusCircle },
    ],
  },
  {
    heading: 'Planning & Insights',
    items: [
      { id: 'categories', label: 'Categories', icon: FolderKanban },
      { id: 'monthly-budget', label: 'Monthly Budget', icon: Target },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    heading: 'Data & Administration',
    items: [
      { id: 'import-csv', label: 'Import CSV', icon: FileSpreadsheet },
      { id: 'reports', label: 'Reports', icon: PieChart },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  active,
  onSelect,
  alertCount,
  uncategorisedCount,
  monthlySavings,
  savingsGoal,
  mobileOpen,
  onCloseMobile,
}) => {
  const goalPct = savingsGoal > 0 ? Math.min(100, Math.max(0, Math.round((monthlySavings / savingsGoal) * 100))) : 0;

  const navContent = (
    <div className="flex h-full flex-col bg-[#0B162C] text-slate-200 select-none">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelect('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-sm shrink-0">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              ExpenseIQ
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Take Control of Your Money
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading}>
            <div className="px-3 mb-2 text-[11px] font-medium text-slate-400/90">
              {group.heading}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                const countHint =
                  item.id === 'monthly-budget' && alertCount > 0
                    ? `${alertCount}`
                    : item.id === 'categories' && uncategorisedCount > 0
                      ? `${uncategorisedCount}`
                      : null;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/75 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {countHint && (
                      <span
                        className={`font-mono-num text-xs font-semibold ${
                          isActive
                            ? 'text-blue-100'
                            : item.id === 'monthly-budget'
                              ? 'text-orange-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {countHint}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Savings Goal Progress Micro-Card */}
      <div className="p-4 border-t border-slate-800/80">
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-300">Monthly Savings Goal</span>
            <span className="font-mono-num font-semibold text-emerald-400">{goalPct}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
            <span>{formatINR(monthlySavings)}</span>
            <span>Target {formatINR(savingsGoal)}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#0B162C]">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={onCloseMobile} aria-hidden="true" />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-2xl">{navContent}</div>
        </div>
      )}
    </>
  );
};
