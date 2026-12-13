import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Sidebar, type NavSection } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AddExpensePage } from './pages/AddExpensePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ImportCsvPage } from './pages/ImportCsvPage';
import { MonthlyBudgetPage } from './pages/MonthlyBudgetPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { api } from './services/api';
import type { DashboardPayload, UserProfile } from './types/finance';

const PAGE_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  'add-expense': 'Add Expense',
  categories: 'Categories',
  'monthly-budget': 'Monthly Budget',
  analytics: 'Analytics',
  'import-csv': 'Import CSV',
  reports: 'Reports',
  settings: 'Settings',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [selectedYear, setSelectedYear] = useState(2026);
  const [selectedMonth, setSelectedMonth] = useState(12);
  const [globalSearch, setGlobalSearch] = useState('');
  const [txCategoryFilter, setTxCategoryFilter] = useState('All');

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [profile, setProfile] = useState<UserProfile>({
    user_name: 'Aarav Sharma',
    email: 'aarav.sharma@expenseiq.in',
    currency: 'INR',
    monthly_savings_goal: 35000,
    oracle_mode: 'local_dev_adapter',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const [dashRes, profRes] = await Promise.all([
        api.getDashboard(selectedYear, selectedMonth),
        api.getProfile(),
      ]);
      setDashboard(dashRes);
      setProfile(profRes.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [selectedYear, selectedMonth]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOpenTransactions = (categoryFilter?: string) => {
    if (categoryFilter) setTxCategoryFilter(categoryFilter);
    else setTxCategoryFilter('All');
    setActiveSection('transactions');
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-slate-900">
      <Sidebar
        active={activeSection}
        onSelect={(section) => {
          if (section === 'transactions' && activeSection !== 'transactions') {
            setTxCategoryFilter('All');
          }
          setActiveSection(section);
        }}
        alertCount={dashboard?.alerts.length || 0}
        uncategorisedCount={dashboard?.uncategorised_count || 0}
        monthlySavings={dashboard?.current.savings_amount || 0}
        savingsGoal={profile.monthly_savings_goal}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          sectionLabel={PAGE_LABELS[activeSection]}
          searchQuery={globalSearch}
          onSearchChange={(v) => setGlobalSearch(v)}
          onSearchSubmit={() => setActiveSection('transactions')}
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          availablePeriods={
            dashboard?.available_periods || [{ year: 2026, month: 12, label: 'Dec 2026' }]
          }
          onPeriodChange={(y, m) => {
            setSelectedYear(y);
            setSelectedMonth(m);
          }}
          alerts={dashboard?.alerts || []}
          profile={profile}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onQuickAdd={() => setActiveSection('add-expense')}
          onNavigateBudgets={() => setActiveSection('monthly-budget')}
          onNavigateSettings={() => setActiveSection('settings')}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {loading || !dashboard ? (
            <div className="space-y-6">
              <div className="h-14 bg-white border border-slate-200 rounded-xl animate-pulse w-1/2" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'overview' && (
                <OverviewPage
                  dashboard={dashboard}
                  onAddExpense={() => setActiveSection('add-expense')}
                  onViewAllTransactions={handleOpenTransactions}
                  onManageBudgets={() => setActiveSection('monthly-budget')}
                />
              )}

              {activeSection === 'transactions' && (
                <TransactionsPage
                  initialSearch={globalSearch}
                  initialCategory={txCategoryFilter}
                  onDataChanged={loadDashboard}
                  onOpenAdd={() => setActiveSection('add-expense')}
                />
              )}

              {activeSection === 'add-expense' && (
                <AddExpensePage
                  defaultYear={selectedYear}
                  defaultMonth={selectedMonth}
                  onCreated={loadDashboard}
                  onViewTransactions={() => handleOpenTransactions()}
                />
              )}

              {activeSection === 'categories' && (
                <CategoriesPage
                  onDataChanged={loadDashboard}
                  onFilterCategory={(cat) => handleOpenTransactions(cat)}
                />
              )}

              {activeSection === 'monthly-budget' && (
                <MonthlyBudgetPage
                  year={selectedYear}
                  month={selectedMonth}
                  categoryBreakdown={dashboard.current.category_breakdown}
                  alerts={dashboard.alerts}
                  onDataChanged={loadDashboard}
                />
              )}

              {activeSection === 'analytics' && (
                <AnalyticsPage
                  dashboard={dashboard}
                  onSelectCategory={(cat) => handleOpenTransactions(cat)}
                />
              )}

              {activeSection === 'import-csv' && (
                <ImportCsvPage onImported={loadDashboard} />
              )}

              {activeSection === 'reports' && (
                <ReportsPage
                  year={selectedYear}
                  month={selectedMonth}
                  dashboard={dashboard}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsPage
                  profile={profile}
                  databaseMode={dashboard.database_mode}
                  databaseNotice={dashboard.database_notice}
                  onProfileUpdated={(p) => setProfile(p)}
                  onResetComplete={loadDashboard}
                />
              )}
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
