'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface KycRecord {
  id: string;
  checkedAt: string;
  overallStatus: string;
  idVerified: boolean;
  sanctionsResult: string;
  pepResult: string;
  notes?: string | null;
  checkedBy?: { name?: string | null } | null;
}

interface IntakeInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  matterType: string;
  status: string;
  client?: { id: string; name: string } | null;
}

const STATUS_CONFIG: Record<string, { bg: string; text: string; border: string; icon: string }> = {
  PASS: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800', icon: '✓' },
  FAIL: { bg: 'bg-red-50 dark:bg-red-950/30', text: 'text-red-700 dark:text-red-300', border: 'border-red-200 dark:border-red-800', icon: '✕' },
  REVIEW: { bg: 'bg-amber-50 dark:bg-amber-950/30', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800', icon: '⚠' },
  PENDING: { bg: 'bg-gray-50 dark:bg-gray-800/50', text: 'text-gray-600 dark:text-gray-400', border: 'border-gray-200 dark:border-gray-700', icon: '○' },
};

export default function KYCPage() {
  const params = useParams();
  const intakeId = params.id as string;
  const [intake, setIntake] = useState<IntakeInfo | null>(null);
  const [records, setRecords] = useState<KycRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningCheck, setRunningCheck] = useState(false);
  const [step, setStep] = useState<'overview' | 'id' | 'sanctions' | 'funds' | 'result'>('overview');
  const [idVerified, setIdVerified] = useState(false);
  const [sourceFunds, setSourceFunds] = useState('');
  const [notes, setNotes] = useState('');
  const [checkResult, setCheckResult] = useState<KycRecord | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const [intakeRes, kycRes] = await Promise.all([
        fetch(`/api/intake/${intakeId}`),
        fetch(`/api/kyc/check?intakeId=${intakeId}`),
      ]);
      if (intakeRes.ok) {
        const d = await intakeRes.json();
        setIntake(d.intake);
      }
      if (kycRes.ok) {
        const d = await kycRes.json();
        setRecords(d.records || []);
      }
      setLoading(false);
    }
    load();
  }, [intakeId]);

  async function runKycCheck() {
    setRunningCheck(true);
    setError('');
    const clientId = intake?.client?.id;
    if (!clientId) {
      setError('No client linked to this intake. Please convert to client first.');
      setRunningCheck(false);
      return;
    }

    const res = await fetch('/api/kyc/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        idVerified,
        sourceFundsDeclaration: sourceFunds,
        notes,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error || 'KYC check failed');
      setRunningCheck(false);
      return;
    }

    const data = await res.json();
    setCheckResult(data.record);
    setRecords(prev => [data.record, ...prev]);
    setStep('result');
    setRunningCheck(false);
  }

  const STEPS = [
    { id: 'overview', label: 'Overview', icon: '📋' },
    { id: 'id', label: 'ID Verification', icon: '🪪' },
    { id: 'sanctions', label: 'Sanctions & PEP', icon: '🔍' },
    { id: 'funds', label: 'Source of Funds', icon: '💰' },
    { id: 'result', label: 'Result', icon: '✓' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-1">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href={`/intake`} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back to Intake
        </Link>
        <span className="text-gray-300 dark:text-gray-600">·</span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-md text-white text-sm">🛡</span>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">KYC / AML Check</h1>
            {intake && <p className="text-sm text-gray-500 dark:text-gray-400">{intake.firstName} {intake.lastName} · {intake.matterType}</p>}
          </div>
        </div>
      </div>

      {/* Regulatory Banner */}
      <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-5 py-3">
        <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
          <strong>Legal requirement:</strong> Money Laundering Regulations 2017 (UK) · FinCEN CDD Rules (US) · AMLD6 (EU) — KYC checks must be completed before engagement commences. All checks are audit-logged and retained for 5 years.
        </p>
      </div>

      {/* Step Wizard */}
      <div className="flex items-center gap-0">
        {STEPS.map((s, i) => (
          <div key={s.id} className="flex items-center flex-1">
            <button
              onClick={() => s.id !== 'result' && setStep(s.id as typeof step)}
              className={`flex flex-col items-center gap-1 text-center flex-1 py-3 transition-all ${step === s.id ? '' : 'opacity-60'}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm transition-all ${step === s.id ? 'bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                {s.icon}
              </div>
              <span className={`text-xs font-medium hidden sm:block ${step === s.id ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>{s.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <div className="w-8 h-0.5 bg-gray-200 dark:bg-gray-700 shrink-0" />
            )}
          </div>
        ))}
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {step === 'overview' && (
          <motion.div key="overview" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            {intake && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                  {[
                    { label: 'Full Name', value: `${intake.firstName} ${intake.lastName}` },
                    { label: 'Email', value: intake.email },
                    { label: 'Phone', value: intake.phone || 'Not provided' },
                    { label: 'Matter Type', value: intake.matterType },
                    { label: 'Status', value: intake.status },
                    { label: 'Client Linked', value: intake.client?.name || 'Not converted yet' },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3">
                      <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">{label}</p>
                      <p className="font-semibold text-gray-800 dark:text-gray-200">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Previous checks */}
            {records.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Previous KYC Checks</p>
                </div>
                <div className="divide-y divide-gray-50 dark:divide-gray-800">
                  {records.map((record) => {
                    const cfg = STATUS_CONFIG[record.overallStatus] || STATUS_CONFIG.PENDING;
                    return (
                      <div key={record.id} className={`px-5 py-4 ${cfg.bg} border-l-4 ${cfg.border}`}>
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                              Check on {new Date(record.checkedAt).toLocaleDateString()}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              By {record.checkedBy?.name || 'System'} · ID {record.idVerified ? '✓' : '✕'} · Sanctions scanned
                            </p>
                          </div>
                          <span className={`font-bold text-sm px-3 py-1 rounded-full ${cfg.bg} ${cfg.text} ${cfg.border} border`}>
                            {cfg.icon} {record.overallStatus}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              onClick={() => setStep('id')}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold text-sm shadow-lg hover:from-indigo-500 hover:to-purple-500 transition-all"
            >
              🛡 Start New KYC Check →
            </button>
          </motion.div>
        )}

        {step === 'id' && (
          <motion.div key="id" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Step 1: Identity Verification</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">Confirm identity document has been viewed and verified (passport, driving licence, national ID).</p>
              <label className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 dark:border-gray-700 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                <input
                  type="checkbox"
                  checked={idVerified}
                  onChange={(e) => setIdVerified(e.target.checked)}
                  className="w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">Identity document verified ✓</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">I have viewed and verified the client&apos;s government-issued photo ID in person or via certified electronic verification</p>
                </div>
              </label>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep('overview')} className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">← Back</button>
              <button onClick={() => setStep('sanctions')} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold hover:from-indigo-500 hover:to-purple-500 transition-all">Next: Sanctions →</button>
            </div>
          </motion.div>
        )}

        {step === 'sanctions' && (
          <motion.div key="sanctions" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-2">Step 2: Sanctions & PEP Screening</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Automatic screening against OFAC (US), HM Treasury Consolidated List (UK), EU Sanctions, and PEP databases via OpenSanctions. Results are generated automatically when you run the check.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'OFAC (US)', desc: 'Office of Foreign Assets Control' },
                  { label: 'HM Treasury (UK)', desc: 'Consolidated sanctions list' },
                  { label: 'EU Sanctions', desc: 'European Union consolidated list' },
                  { label: 'PEP Database', desc: 'Politically Exposed Persons' },
                  { label: 'UN Sanctions', desc: 'United Nations Security Council' },
                  { label: 'INTERPOL', desc: 'International notices' },
                ].map(({ label, desc }) => (
                  <div key={label} className="rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3">
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">{label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
                    <span className="mt-2 inline-block text-xs text-indigo-600 dark:text-indigo-400 font-medium">Auto-screened ✓</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setStep('id')} className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">← Back</button>
              <button onClick={() => setStep('funds')} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold hover:from-indigo-500 hover:to-purple-500 transition-all">Next: Source of Funds →</button>
            </div>
          </motion.div>
        )}

        {step === 'funds' && (
          <motion.div key="funds" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Step 3: Source of Funds Declaration</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Source of Funds *</label>
                  <textarea
                    rows={4}
                    value={sourceFunds}
                    onChange={(e) => setSourceFunds(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition resize-none"
                    placeholder="Describe the source of funds (employment income, business revenue, inheritance, property sale, investment proceeds, etc.)"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Additional Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition resize-none"
                    placeholder="Any additional observations or concerns..."
                  />
                </div>
              </div>
            </div>
            {error && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="flex gap-3">
              <button onClick={() => setStep('sanctions')} className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">← Back</button>
              <button
                onClick={runKycCheck}
                disabled={runningCheck || !sourceFunds.trim()}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 transition-all"
              >
                {runningCheck ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                    Running screens...
                  </span>
                ) : '🛡 Run KYC Check'}
              </button>
            </div>
          </motion.div>
        )}

        {step === 'result' && checkResult && (
          <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="space-y-4">
            {(() => {
              const cfg = STATUS_CONFIG[checkResult.overallStatus] || STATUS_CONFIG.PENDING;
              const sanctions = JSON.parse(checkResult.sanctionsResult || '{}') as { status?: string; matches?: string[] };
              const pep = JSON.parse(checkResult.pepResult || '{}') as { status?: string };
              return (
                <div className={`rounded-2xl border p-6 shadow-sm ${cfg.bg} ${cfg.border}`}>
                  <div className="flex items-center gap-4 mb-6">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl border-2 ${cfg.border} ${cfg.bg}`}>
                      {cfg.icon}
                    </div>
                    <div>
                      <p className={`text-xl font-bold ${cfg.text}`}>KYC {checkResult.overallStatus}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(checkResult.checkedAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: 'ID Verified', value: checkResult.idVerified ? '✓ Verified' : '✕ Not verified', ok: checkResult.idVerified },
                      { label: 'Sanctions', value: sanctions.status || 'Checked', ok: sanctions.status === 'CLEAR' },
                      { label: 'PEP', value: pep.status || 'Checked', ok: pep.status === 'CLEAR' },
                    ].map(({ label, value, ok }) => (
                      <div key={label} className="rounded-xl bg-white/70 dark:bg-gray-900/50 border border-white/50 dark:border-gray-700 p-4">
                        <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">{label}</p>
                        <p className={`font-bold text-sm ${ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>{value}</p>
                      </div>
                    ))}
                  </div>
                  {checkResult.notes && (
                    <div className="mt-4 rounded-xl bg-white/50 dark:bg-gray-900/30 border border-white/30 dark:border-gray-700 px-4 py-3">
                      <p className="text-xs text-gray-500 mb-1">Notes</p>
                      <p className="text-sm text-gray-700 dark:text-gray-200">{checkResult.notes}</p>
                    </div>
                  )}
                </div>
              );
            })()}
            <button
              onClick={() => { setStep('overview'); setCheckResult(null); }}
              className="w-full py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              ← Back to Overview
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}