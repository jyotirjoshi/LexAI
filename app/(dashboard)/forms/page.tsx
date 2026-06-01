'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface CourtForm {
  id: string;
  name: string;
  description: string;
  jurisdiction: string;
  matterTypes: string[];
  fields: string[];
  available: boolean;
}

interface Matter {
  id: string;
  title: string;
  clientName: string;
  type: string;
  jurisdiction?: string;
  description?: string;
}

const FORMS_LIBRARY: CourtForm[] = [
  // UK Forms
  { id: 'N1', name: 'N1 Claim Form', description: 'General civil claim form for County Court and High Court proceedings', jurisdiction: 'England & Wales', matterTypes: ['CIVIL', 'COMMERCIAL', 'DEBT'], fields: ['clientName', 'description', 'jurisdiction'], available: true },
  { id: 'N244', name: 'N244 Application Notice', description: 'Application to the court for an order during existing proceedings', jurisdiction: 'England & Wales', matterTypes: ['CIVIL', 'COMMERCIAL', 'FAMILY'], fields: ['clientName', 'description'], available: true },
  { id: 'ET1', name: 'ET1 Employment Tribunal Claim', description: 'Claim to Employment Tribunal for unfair dismissal, discrimination, etc.', jurisdiction: 'England & Wales', matterTypes: ['EMPLOYMENT'], fields: ['clientName', 'description', 'jurisdiction'], available: true },
  { id: 'N16A', name: 'N16A Injunction Application', description: 'Application without notice for an injunction', jurisdiction: 'England & Wales', matterTypes: ['CIVIL', 'FAMILY', 'COMMERCIAL'], fields: ['clientName', 'description'], available: true },
  { id: 'D8', name: 'D8 Divorce Application', description: 'Application for a divorce or dissolution of a civil partnership', jurisdiction: 'England & Wales', matterTypes: ['FAMILY', 'MATRIMONIAL'], fields: ['clientName'], available: true },
  // Scotland
  { id: 'SC1', name: 'Form 1 Initial Writ', description: 'Initiation of ordinary cause proceedings in Sheriff Court', jurisdiction: 'Scotland', matterTypes: ['CIVIL', 'COMMERCIAL'], fields: ['clientName', 'description', 'jurisdiction'], available: true },
  // US Forms
  { id: 'AO-JS44', name: 'JS44 Civil Cover Sheet', description: 'Federal court civil action cover sheet required with all complaints', jurisdiction: 'United States (Federal)', matterTypes: ['CIVIL', 'COMMERCIAL', 'FEDERAL'], fields: ['clientName', 'description', 'jurisdiction'], available: true },
  { id: 'AO-440', name: 'AO440 Summons', description: 'Summons in a civil action — Federal District Courts', jurisdiction: 'United States (Federal)', matterTypes: ['CIVIL', 'COMMERCIAL', 'FEDERAL'], fields: ['clientName', 'description'], available: true },
  // EU
  { id: 'ECSC', name: 'European Small Claims Procedure', description: 'Cross-border civil and commercial claims ≤ €5,000 within EU', jurisdiction: 'European Union', matterTypes: ['CIVIL', 'COMMERCIAL'], fields: ['clientName', 'description', 'jurisdiction'], available: true },
];

const JURISDICTIONS = ['All', 'England & Wales', 'Scotland', 'United States (Federal)', 'European Union'];
const MATTER_TYPES = ['All', 'CIVIL', 'COMMERCIAL', 'EMPLOYMENT', 'FAMILY', 'MATRIMONIAL', 'FEDERAL', 'DEBT'];

export default function FormsPage() {
  const [jurisdiction, setJurisdiction] = useState('All');
  const [matterTypeFilter, setMatterTypeFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CourtForm | null>(null);
  const [matters, setMatters] = useState<Matter[]>([]);
  const [matterId, setMatterId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/matters?limit=50').then(r => r.json()).then(data => {
      setMatters(data.matters || []);
    }).catch(() => {});
  }, []);

  const filtered = FORMS_LIBRARY.filter(f => {
    if (jurisdiction !== 'All' && f.jurisdiction !== jurisdiction) return false;
    if (matterTypeFilter !== 'All' && !f.matterTypes.includes(matterTypeFilter)) return false;
    if (search && !f.name.toLowerCase().includes(search.toLowerCase()) && !f.description.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function generateForm() {
    if (!selected || !matterId) return;
    setGenerating(true);
    setError('');
    setGeneratedContent(null);

    const res = await fetch('/api/forms/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formId: selected.id, matterId }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error || 'Generation failed');
      setGenerating(false);
      return;
    }

    const data = await res.json();
    setGeneratedContent(data.content || 'Form generated successfully. Downloading...');
    
    if (data.base64Pdf) {
      const byteCharacters = atob(data.base64Pdf);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selected.id}_${matterId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    
    setGenerating(false);
  }

  const jurisdictionColors: Record<string, string> = {
    'England & Wales': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    'Scotland': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
    'United States (Federal)': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    'European Union': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-1">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Court Forms Library</h1>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">Auto-fill court forms from matter data · UK · US · EU jurisdictions</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800">{FORMS_LIBRARY.length} forms</span>
          <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800">{JURISDICTIONS.length - 1} jurisdictions</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search forms..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
          />
        </div>
        <select
          value={jurisdiction}
          onChange={(e) => setJurisdiction(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
        >
          {JURISDICTIONS.map(j => <option key={j} value={j}>{j}</option>)}
        </select>
        <select
          value={matterTypeFilter}
          onChange={(e) => setMatterTypeFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
        >
          {MATTER_TYPES.map(t => <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>)}
        </select>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        {/* Forms Grid */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-12 text-center">
              <p className="text-sm text-gray-400">No forms match your filters.</p>
            </div>
          ) : (
            filtered.map((form, i) => (
              <motion.div
                key={form.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => { setSelected(form); setGeneratedContent(null); setError(''); }}
                className={`rounded-2xl border cursor-pointer transition-all p-5 ${selected?.id === form.id ? 'border-violet-400 dark:border-violet-600 bg-violet-50 dark:bg-violet-950/30 ring-2 ring-violet-200 dark:ring-violet-900' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-gray-300 dark:hover:border-gray-600'}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{form.name}</p>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${jurisdictionColors[form.jurisdiction] || 'bg-gray-100 text-gray-600'}`}>
                        {form.jurisdiction}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{form.description}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {form.matterTypes.map(t => (
                        <span key={t} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">{t}</span>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0">
                    <span className={`inline-flex items-center justify-center w-8 h-8 rounded-xl ${selected?.id === form.id ? 'bg-violet-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'} transition-all`}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    </span>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>

        {/* Generate Panel */}
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm h-fit sticky top-6">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Generate Form</h2>
          <AnimatePresence mode="wait">
            {!selected ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-10">
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                  <svg className="w-6 h-6 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <p className="text-sm text-gray-400">Select a form to begin</p>
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900 px-4 py-3">
                  <p className="text-sm font-semibold text-violet-800 dark:text-violet-200">{selected.name}</p>
                  <p className="text-xs text-violet-600 dark:text-violet-400">{selected.jurisdiction}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Link to Matter *</label>
                  <select
                    value={matterId}
                    onChange={(e) => setMatterId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
                  >
                    <option value="">Select a matter...</option>
                    {matters.map(m => (
                      <option key={m.id} value={m.id}>{m.title} — {m.clientName}</option>
                    ))}
                  </select>
                </div>
                {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
                {generatedContent && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-3">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">✓ Form Generated</p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">{generatedContent}</p>
                  </div>
                )}
                <button
                  onClick={generateForm}
                  disabled={generating || !matterId}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-semibold disabled:opacity-50 hover:from-violet-500 hover:to-purple-500 transition-all shadow-md"
                >
                  {generating ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                      Generating...
                    </span>
                  ) : '↓ Generate & Download Form'}
                </button>
                <p className="text-xs text-gray-400 text-center">Matter data will be used to pre-fill all applicable fields</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
