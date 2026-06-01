'use client';

import { useEffect, useState } from 'react';

interface LitigationCase {
  id: string;
  name: string;
  jurisdiction: string;
  strategy?: string | null;
}

function safeJsonDisplay(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export default function LitigationPage() {
  const [cases, setCases] = useState<LitigationCase[]>([]);
  const [name, setName] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [facts, setFacts] = useState('');
  const [opposingArguments, setOpposingArguments] = useState('');
  const [selectedCase, setSelectedCase] = useState('');
  const [transcript, setTranscript] = useState('');
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);

  async function load() {
    const res = await fetch('/api/litigation');
    if (!res.ok) return;
    const data = await res.json();
    setCases(data.cases || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createCase(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/litigation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, jurisdiction, facts, opposingArguments }),
    });
    if (res.ok) {
      setName('');
      setJurisdiction('');
      setFacts('');
      setOpposingArguments('');
      await load();
    }
  }

  async function runDeposition() {
    if (!selectedCase || !transcript.trim()) return;
    const res = await fetch('/api/litigation', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseId: selectedCase, witnessName: 'Witness', transcript }),
    });
    if (res.ok) {
      const data = await res.json();
      setAnalysis(data.analysis || null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Litigation Support</h1>
        <p className="text-sm text-gray-500">Case strategy builder and deposition transcript analysis.</p>
      </div>

      <form onSubmit={createCase} className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Case name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Jurisdiction" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} />
        </div>
        <textarea className="rounded-lg border px-3 py-2 text-sm" rows={4} placeholder="Facts" value={facts} onChange={(e) => setFacts(e.target.value)} />
        <textarea className="rounded-lg border px-3 py-2 text-sm" rows={3} placeholder="Opposing arguments" value={opposingArguments} onChange={(e) => setOpposingArguments(e.target.value)} />
        <button className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white">Generate Case Strategy</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Cases</h2>
          <div className="space-y-2">
            {cases.map((c) => (
              <button key={c.id} onClick={() => setSelectedCase(c.id)} className={`w-full rounded-lg border p-3 text-left ${selectedCase === c.id ? 'border-navy-500 bg-navy-50' : 'border-gray-100'}`}>
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-gray-500">{c.jurisdiction}</p>
                {c.strategy && <pre className="mt-2 whitespace-pre-wrap text-xs text-gray-600">{safeJsonDisplay(c.strategy)}</pre>}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Deposition Prep</h2>
          <textarea className="w-full rounded-lg border px-3 py-2 text-sm" rows={12} placeholder="Paste transcript..." value={transcript} onChange={(e) => setTranscript(e.target.value)} />
          <button onClick={runDeposition} className="mt-3 w-full rounded-lg bg-gold-600 px-4 py-2 text-sm font-semibold text-white">Analyze Admissions & Inconsistencies</button>
          {analysis && <pre className="mt-3 overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">{JSON.stringify(analysis, null, 2)}</pre>}
        </div>
      </div>
    </div>
  );
}
