import React, { useState } from 'react';
import { AlertTriangle, Bell, Calendar, ChevronDown, Menu, Plus, Search } from 'lucide-react';
import type { BudgetAlert, UserProfile } from '../types/finance';
import { formatINR } from '../utils/format';

interface TopBarProps {
  sectionLabel: string;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSearchSubmit: () => void;
  selectedYear: number;
  selectedMonth: number;
  availablePeriods: Array<{ year: number; month: number; label: string }>;
  onPeriodChange: (year: number, month: number) => void;
  alerts: BudgetAlert[];
  profile: UserProfile;
  onOpenMobileNav: () => void;
  onQuickAdd: () => void;
  onNavigateBudgets: () => void;
  onNavigateSettings: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  sectionLabel,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  selectedYear,
  selectedMonth,
  availablePeriods,
  onPeriodChange,
  alerts,
  profile,
  onOpenMobileNav,
  onQuickAdd,
  onNavigateBudgets,
  onNavigateSettings,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const periodValue = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 font-medium">ExpenseIQ</span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
          <span className="font-display font-semibold text-slate-900 truncate">
            {sectionLabel}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="hidden md:flex items-center relative w-52 lg:w-64"
        >
          <Search className="h-4 w-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search transactions..."
            aria-label="Search transactions"
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
          />
        </form>

        <div className="relative flex items-center bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 hover:border-slate-300 transition-colors">
          <Calendar className="h-4 w-4 text-slate-500 shrink-0 mr-1.5" />
          <select
            aria-label="Select month"
            value={periodValue}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              onPeriodChange(y, m);
            }}
            className="appearance-none bg-transparent text-xs sm:text-sm font-medium text-slate-800 focus:outline-none cursor-pointer pr-4"
          >
            {availablePeriods.map((p) => {
              const val = `${p.year}-${String(p.month).padStart(2, '0')}`;
              return (
                <option key={val} value={val}>
                  {p.label}
                </option>
              );
            })}
          </select>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none absolute right-2" />
        </div>

        <button
          type="button"
          onClick={onQuickAdd}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Expense
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Budget breach notifications"
            className="relative p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {alerts.length > 0 && (
              <span className="font-mono-num absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-md bg-orange-600 text-white text-[10px] font-bold">
                {alerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span className="font-display text-sm font-semibold text-slate-900">
                  Budget Breach Alerts
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigateBudgets();
                  }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  Manage Budgets
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {alerts.length === 0 ? (
                  <div className="px-4 py-6 text-center text-sm text-slate-500">
                    All categories are currently within budget for this month.
                  </div>
                ) : (
                  alerts.map((al) => (
                    <div key={al.alert_id} className="px-4 py-3 flex items-start gap-3">
                      <AlertTriangle className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900">
                          {al.category} · Exceeded by{' '}
                          <span className="font-mono-num text-orange-700">
                            {formatINR(al.exceeded_amount)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Spent {formatINR(al.actual_amount)} of {formatINR(al.budget_amount)} budget
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onNavigateSettings}
          className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
        >
          {!avatarFailed ? (
            <img
              src="/src/assets/images/avatar_expenseiq_user_1797138413090.jpg"
              alt={profile.user_name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-8 w-8 rounded-lg object-cover border border-slate-200"
            />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-[#0B162C] text-white text-xs font-semibold flex items-center justify-center">
              {profile.user_name
                .split(' ')
                .map((s) => s[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
          )}
          <div className="hidden xl:block text-left">
            <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              {profile.user_name}
            </div>
            <div className="text-[11px] text-slate-500 whitespace-nowrap">
              INR Ledger
            </div>
          </div>
        </button>
      </div>
    </header>
  );
};
