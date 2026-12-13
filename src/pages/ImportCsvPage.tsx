import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { api } from '../services/api';
import type { DataQualityReport } from '../types/finance';

interface ImportCsvPageProps {
  onImported: () => void;
}

const SAMPLE_TEST_CSV = `transaction_id,transaction_date,description,amount,transaction_type,category,payment_method,merchant_name,refund_reference,notes
TXN-DEMO-01,2026-12-12,Zomato Evening Snacks,390.00,Expense,,UPI,Zomato,,Missing category test
TXN-DEMO-02,2026-12-12,Zomato Evening Snacks,390.00,Expense,Food,UPI,Zomato,,Duplicate test
TXN-DEMO-03,2026-12-12,Local Hardware Store Cash,510.00,Expense,,Cash,Hardware Store,,Uncategorised test
TXN-DEMO-04,2026-12-12,Invalid Negative Test,-120.00,Expense,Food,UPI,Swiggy,,Invalid amount test
TXN-DEMO-05,2026-13-40,Invalid Date Test,200.00,Expense,Travel,UPI,Uber,,Invalid date test`;

export const ImportCsvPage: React.FC<ImportCsvPageProps> = ({ onImported }) => {
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [insertedCount, setInsertedCount] = useState<number | null>(null);

  useEffect(() => {
    api.getDataQuality().then((res) => {
      if (res.report) setReport(res.report);
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleImport = async (rawText: string) => {
    if (!rawText.trim()) {
      setError('Please upload a CSV file or load the sample validation batch first.');
      return;
    }
    setImporting(true);
    setError(null);
    setInsertedCount(null);
    try {
      const res = await api.importCsv(rawText);
      setReport(res.report);
      setInsertedCount(res.inserted_count);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  };

  const dqMetrics = report
    ? [
        { label: 'Total Imported Records', value: report.total_imported_records },
        { label: 'Valid Records', value: report.valid_records },
        { label: 'Duplicate Records Removed', value: report.duplicate_records },
        { label: 'Missing Values Repaired', value: report.missing_values_repaired },
        { label: 'Invalid Dates Quarantined', value: report.invalid_dates },
        { label: 'Invalid Amounts Quarantined', value: report.invalid_amounts },
        { label: 'Uncategorised Transactions', value: report.uncategorised_transactions },
        { label: 'Refund Transactions', value: report.refund_transactions },
        { label: 'Successfully Categorised', value: report.successfully_categorised },
      ]
    : [];

  const validRatio =
    report && report.total_imported_records > 0
      ? Math.round((report.valid_records / report.total_imported_records) * 1000) / 10
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import CSV & Data Quality"
        subtitle="Upload raw transaction CSVs to deduplicate, validate amounts and dates, auto-categorise merchants, and audit data quality."
        actions={
          <button
            type="button"
            onClick={() => {
              setCsvText(SAMPLE_TEST_CSV);
              setFileName('validation_test_batch.csv');
            }}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Load Sample Test Batch
          </button>
        }
      />

      {/* Upload Card */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-4">
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-8 bg-slate-50/60 hover:bg-slate-50 cursor-pointer transition-colors">
          <Upload className="h-7 w-7 text-blue-600 mb-2" />
          <span className="text-sm font-medium text-slate-800">
            {fileName ? `Selected: ${fileName}` : 'Choose a CSV file to upload'}
          </span>
          <span className="text-xs text-slate-500 mt-1 text-center">
            Required columns: transaction_date, description, amount, transaction_type, category, payment_method, merchant_name
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {csvText && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              CSV Preview / Raw Input
            </label>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        {insertedCount !== null && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Import complete: {insertedCount} new clean record(s) merged into ledger.
            </span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={importing || !csvText.trim()}
            onClick={() => handleImport(csvText)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {importing ? 'Cleaning & Importing...' : 'Run Cleaning Pipeline & Import'}
          </button>
        </div>
      </div>

      {/* Data Quality Report */}
      {report && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Data Quality Report
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Audit metrics from the most recent CSV cleaning & validation run
              </p>
            </div>
            <div className="font-mono-num text-xs font-semibold text-emerald-700">
              {validRatio}% Valid Pass Rate
            </div>
          </div>

          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all duration-300"
              style={{ width: `${validRatio}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {dqMetrics.map((m) => (
              <div key={m.label} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
                <div className="text-[11px] text-slate-500">{m.label}</div>
                <div className="font-mono-num text-xl font-bold text-slate-900 mt-1">
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          {report.rejected_records.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-800 mb-2">
                Quarantined / Rejected Records ({report.rejected_records.length})
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-2 px-3">Row #</th>
                      <th className="py-2 px-3">Transaction ID</th>
                      <th className="py-2 px-3">Rejection Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.rejected_records.map((rec, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-mono-num text-slate-600">{rec.row}</td>
                        <td className="py-2 px-3 font-mono-num text-slate-800">{rec.transaction_id || '—'}</td>
                        <td className="py-2 px-3 text-orange-800">{rec.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
