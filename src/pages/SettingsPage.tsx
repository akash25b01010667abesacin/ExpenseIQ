import React, { useState } from 'react';
import { CheckCircle2, Database, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { UserProfile } from '../types/finance';

interface SettingsPageProps {
  profile: UserProfile;
  databaseMode: string;
  databaseNotice: string;
  onProfileUpdated: (profile: UserProfile) => void;
  onResetComplete: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  databaseMode,
  databaseNotice,
  onProfileUpdated,
  onResetComplete,
}) => {
  const [name, setName] = useState(profile.user_name);
  const [email, setEmail] = useState(profile.email);
  const [goal, setGoal] = useState(String(profile.monthly_savings_goal));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await api.updateProfile({
        user_name: name,
        email,
        monthly_savings_goal: Number(goal) || 0,
      });
      onProfileUpdated(res.profile);
      setSavedMsg('Profile preferences updated.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      onResetComplete();
      setSavedMsg('Ledger restored to original 530 cleaned records from dataset/cleaned_expenses.csv.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Integration"
        subtitle="Configure user savings targets, inspect Oracle database integration status, or restore the sample ledger."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSave} className="xl:col-span-7 bg-white border border-slate-200/90 rounded-xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Account & Financial Preferences
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Personal profile and monthly savings goal tracked in the sidebar
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">
                Monthly Savings Target (INR)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1.5">Base Currency</label>
              <input
                type="text"
                disabled
                value="INR (₹) — Indian Rupee"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-600"
              />
            </div>
          </div>

          {savedMsg && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Database Integration Mode
              </h3>
            </div>
            <div className="text-xs text-slate-700">
              Active Mode: <span className="font-mono font-semibold text-slate-900">{databaseMode}</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">{databaseNotice}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">Oracle 19c/21c Production Setup:</div>
              <div>1. Execute <span className="font-mono">database/oracle_schema.sql</span>, <span className="font-mono">sample_data.sql</span>, <span className="font-mono">budget_procedures.sql</span>, and <span className="font-mono">views.sql</span>.</div>
              <div>2. Set <span className="font-mono">DB_MODE=oracle</span>, <span className="font-mono">ORACLE_USER</span>, <span className="font-mono">ORACLE_PASSWORD</span>, and <span className="font-mono">ORACLE_DSN</span> in <span className="font-mono">.env</span>.</div>
              <div>3. Run FastAPI backend: <span className="font-mono">uvicorn backend.main:app --reload --port 8000</span>.</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Restore Sample Dataset
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Resets runtime store back to 530 cleaned records
              </p>
            </div>
            <button
              type="button"
              disabled={resetting}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Restoring...' : 'Restore Sample'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
