'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type Tab = 'erasure' | 'export' | 'processing' | 'retention';

export default function DataPrivacyPage() {
  const [activeTab, setActiveTab] = useState<Tab>('erasure');
  const [clientId, setClientId] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [erasing, setErasing] = useState(false);
  const [erasureResult, setErasureResult] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [exportClientId, setExportClientId] = useState('');
  const [processingLog, setProcessingLog] = useState<ProcessingEntry[]>([]);
  const [loadingLog, setLoadingLog] = useState(false);

  interface ProcessingEntry {
    id: string;
    action: string;
    resourceType: string;
    createdAt: string;
    metadata?: string;
    user?: { name?: string | null };
  }

  async function runErasure(e: React.FormEvent) {
    e.preventDefault();
    if (confirmText !== 'CONFIRM ERASURE') return;
    setErasing(true);
    setErasureResult(null);

    const res = await fetch('/api/compliance/gdpr/erasure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId }),
    });

    const data = await res.json().catch(() => ({}));
    setErasureResult({
      message: res.ok ? data.message || 'Erasure completed successfully' : data.error || 'Erasure failed',
      type: res.ok ? 'success' : 'error',
    });
    setErasing(false);
    if (res.ok) { setClientId(''); setConfirmText(''); }
  }

  async function runExport(e: React.FormEvent) {
    e.preventDefault();
    setExporting(true);
    setExportResult(null);

    const res = await fetch('/api/compliance/gdpr/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: exportClientId }),
    });

    if (res.ok) {
      const data = await res.json();
      // Download as JSON
      const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SAR-${exportClientId}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setExportResult({ message: 'Subject Access Request data exported successfully', type: 'success' });
    } else {
      const err = await res.json().catch(() => ({}));
      setExportResult({ message: err.error || 'Export failed', type: 'error' });
    }
    setExporting(false);
  }

  async function loadProcessingLog() {
    setLoadingLog(true);
    const res = await fetch('/api/settings/audit?action=GDPR_PROCESSING&limit=50');
    if (res.ok) {
      const data = await res.json();
      setProcessingLog(data.logs || []);
    }
    setLoadingLog(false);
  }

  const TABS: Array<{ id: Tab; label: string; icon: string; desc: string }> = [
    { id: 'erasure', label: 'Right to Erasure', icon: '🗑', desc: 'Anonymize former client personal data while retaining matter records' },
    { id: 'export', label: 'Data Export (SAR)', icon: '📦', desc: 'Generate Subject Access Request data package for a client' },
    { id: 'processing', label: 'Processing Log', icon: '📋', desc: 'Article 30 record of all AI processing on client data' },
    { id: 'retention', label: 'Retention Schedule', icon: '🗄', desc: 'Configure document retention periods per matter type' },
  ];

  const RETENTION_SCHEDULE = [
    { type: 'Personal Injury', years: 6, basis: 'Limitation Act 1980 (s.11)', jurisdiction: 'UK' },
    { type: 'Contract / Commercial', years: 6, basis: 'Limitation Act 1980 (s.5)', jurisdiction: 'UK' },
    { type: 'Property / Conveyancing', years: 12, basis: 'Limitation Act 1980 (s.20)', jurisdiction: 'UK' },
    { type: 'Criminal Defense', years: 7, basis: 'SRA recommendation + legal aid rules', jurisdiction: 'UK' },
    { type: 'Employment', years: 6, basis: 'Employment Rights Act + GDPR', jurisdiction: 'UK' },
    { type: 'Family / Matrimonial', years: 7, basis: 'Family Procedure Rules', jurisdiction: 'UK' },
    { type: 'Immigration', years: 10, basis: 'Home Office retention requirements', jurisdiction: 'UK' },
    { type: 'Trust & Estate', years: 12, basis: 'Trustee Act 2000', jurisdiction: 'UK' },
    { type: 'Civil Litigation', years: 7, basis: 'FRCP + state rules (varies)', jurisdiction: 'US' },
    { type: 'Corporate / M&A', years: 7, basis: 'IRS / SEC requirements', jurisdiction: 'US' },
    { type: 'GDPR Default (all EU)', years: 5, basis: 'GDPR Art. 17 + proportionality', jurisdiction: 'EU' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-1">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </span>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Data Privacy Control Centre</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">GDPR / UK GDPR compliance tools — Chapter III rights</p>
        </div>
      </div>

      {/* GDPR Framework Banner */}
      <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 px-5 py-4">
        <div className="flex gap-3">
          <span className="text-blue-500 text-lg">ℹ</span>
          <div>
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">GDPR Article 17, 20 & 30 Compliance</p>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5 leading-relaxed">
              This control centre implements the <strong>Right to Erasure</strong> (Art. 17), <strong>Data Portability</strong> / Subject Access Requests (Art. 20), and maintains a <strong>Record of Processing Activities</strong> (Art. 30). All operations are audit-logged and reversible only under lawful basis.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setActiveTab(t.id); if (t.id === 'processing') loadProcessingLog(); }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === t.id ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
          >
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* Right to Erasure */}
        {activeTab === 'erasure' && (
          <motion.div key="erasure" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Right to Erasure — Art. 17 GDPR</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
                Anonymize personal data for a former client while preserving matter structure for billing audit and legal compliance. This is irreversible — the client&apos;s name, email, and phone will be replaced with &quot;ANONYMIZED-[ID]&quot;.
              </p>

              <form onSubmit={runErasure} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Client ID *</label>
                  <input
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500 transition"
                    placeholder="Client ID to anonymize"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                    Type &quot;CONFIRM ERASURE&quot; to proceed *
                  </label>
                  <input
                    required
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-red-200 dark:border-red-800 bg-gray-50 dark:bg-gray-800 text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500 transition"
                    placeholder="CONFIRM ERASURE"
                  />
                </div>
                {erasureResult && (
                  <div className={`rounded-xl px-4 py-3 text-sm ${erasureResult.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'}`}>
                    {erasureResult.message}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={erasing || confirmText !== 'CONFIRM ERASURE' || !clientId}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white text-sm font-semibold transition-all"
                >
                  {erasing ? 'Anonymizing...' : '🗑 Execute Erasure'}
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-6">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-3">⚠ What gets anonymized:</p>
              <ul className="space-y-2 text-xs text-amber-700 dark:text-amber-300">
                {[
                  'Client name → ANONYMIZED-[ID]',
                  'Email address → deleted',
                  'Phone number → deleted',
                  'Company name → ANONYMIZED',
                  'Client notes → deleted',
                  'Portal tokens → revoked',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2"><span>•</span>{item}</li>
                ))}
              </ul>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 mb-3 mt-4">✓ What is retained:</p>
              <ul className="space-y-2 text-xs text-amber-700 dark:text-amber-300">
                {[
                  'Matter structure (for billing audit)',
                  'Invoices and financial records',
                  'Anonymized document records',
                  'Trust account ledgers',
                  'Audit log (tamper-evident)',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2"><span>•</span>{item}</li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}

        {/* SAR Export */}
        {activeTab === 'export' && (
          <motion.div key="export" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Subject Access Request Export</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
                Generate a complete data export for a client&apos;s Subject Access Request (GDPR Art. 20). Must be responded to within 30 days of request.
              </p>
              <form onSubmit={runExport} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Client ID *</label>
                  <input
                    required
                    value={exportClientId}
                    onChange={(e) => setExportClientId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    placeholder="Client ID for SAR export"
                  />
                </div>
                {exportResult && (
                  <div className={`rounded-xl px-4 py-3 text-sm ${exportResult.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'}`}>
                    {exportResult.message}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={exporting || !exportClientId}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-all"
                >
                  {exporting ? 'Generating...' : '📦 Generate SAR Export'}
                </button>
              </form>
            </div>
            <div className="rounded-2xl border border-blue-100 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-6">
              <p className="text-sm font-semibold text-blue-800 dark:text-blue-200 mb-3">📦 Export includes:</p>
              <ul className="space-y-2 text-xs text-blue-700 dark:text-blue-300">
                {['Personal information (name, email, phone)', 'All matters linked to client', 'Invoice and billing records', 'Communications (subject lines)', 'Trust account balances', 'Document names shared with client', 'Portal access history', 'Audit log entries'].map(item => (
                  <li key={item} className="flex items-center gap-2"><span>✓</span>{item}</li>
                ))}
              </ul>
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-4 font-medium">Response deadline: 30 days from request date (extendable to 90 for complex requests)</p>
            </div>
          </motion.div>
        )}

        {/* Processing Log */}
        {activeTab === 'processing' && (
          <motion.div key="processing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">AI Processing Register (Art. 30)</p>
                  <p className="text-xs text-gray-400 mt-0.5">Record of all AI processing performed on personal data</p>
                </div>
              </div>
              {loadingLog ? (
                <div className="p-12 text-center"><div className="inline-block w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>
              ) : processingLog.length === 0 ? (
                <div className="p-12 text-center"><p className="text-sm text-gray-400">No AI processing events recorded yet.</p></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-800/50">
                      <tr>
                        {['Timestamp', 'Action', 'Resource', 'User'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                      {processingLog.map((entry) => (
                        <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                          <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{new Date(entry.createdAt).toLocaleString()}</td>
                          <td className="px-4 py-3 text-xs font-medium text-gray-700 dark:text-gray-300">{entry.action}</td>
                          <td className="px-4 py-3 text-xs text-gray-500">{entry.resourceType}</td>
                          <td className="px-4 py-3 text-xs text-gray-500">{entry.user?.name || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Retention Schedule */}
        {activeTab === 'retention' && (
          <motion.div key="retention" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">Regulatory Retention Schedule</p>
                <p className="text-xs text-gray-400 mt-0.5">Recommended minimum retention periods by matter type and jurisdiction</p>
              </div>
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800/50">
                  <tr>
                    {['Matter Type', 'Min. Retention', 'Legal Basis', 'Jurisdiction'].map(h => (
                      <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {RETENTION_SCHEDULE.map((row) => (
                    <tr key={row.type} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                      <td className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-gray-200">{row.type}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-bold px-2.5 py-0.5">
                          {row.years} years
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-gray-500 dark:text-gray-400 max-w-xs">{row.basis}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${row.jurisdiction === 'UK' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : row.jurisdiction === 'US' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                          {row.jurisdiction}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}