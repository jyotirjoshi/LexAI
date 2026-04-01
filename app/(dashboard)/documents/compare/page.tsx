'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface DocOption { id: string; originalName: string; riskScore?: number; }
interface ComparisonResult {
  overallSimilarity: number;
  addedClauses: string[];
  removedClauses: string[];
  modifiedClauses: { clause: string; original: string; modified: string; riskChange: string }[];
  riskChangeSummary: string;
  recommendation: string;
}

export default function ComparePage() {
  const [documents, setDocuments] = useState<DocOption[]>([]);
  const [doc1Id, setDoc1Id] = useState('');
  const [doc2Id, setDoc2Id] = useState('');
  const [comparing, setComparing] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/documents').then((r) => r.json()).then((d) => setDocuments(d.documents || []));
  }, []);

  async function handleCompare() {
    if (!doc1Id || !doc2Id || doc1Id === doc2Id) { setError('Select two different documents.'); return; }
    setError(''); setComparing(true); setResult(null);
    const res = await fetch('/api/documents/compare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doc1Id, doc2Id }) });
    if (res.ok) { const data = await res.json(); setResult(data.result); }
    else { setError('Comparison failed. Please try again.'); }
    setComparing(false);
  }

  const doc1Name = documents.find((d) => d.id === doc1Id)?.originalName;
  const doc2Name = documents.find((d) => d.id === doc2Id)?.originalName;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/documents" className="text-sm text-gray-500 hover:text-navy-800">← Documents</Link>
        <span className="text-gray-300">/</span>
        <h1 className="text-2xl font-bold text-navy-800">Document Comparison</h1>
      </div>

      {/* Selector */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <p className="text-sm font-medium text-gray-700 mb-4">Select two documents to compare — AI will identify added, removed, and modified clauses.</p>
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          {[{ label: 'Document A (Original)', val: doc1Id, set: setDoc1Id, other: doc2Id },
            { label: 'Document B (Revised)', val: doc2Id, set: setDoc2Id, other: doc1Id }].map((s) => (
            <div key={s.label}>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{s.label}</label>
              <select value={s.val} onChange={(e) => s.set(e.target.value)} className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                <option value="">Select document...</option>
                {documents.filter((d) => d.id !== s.other).map((d) => <option key={d.id} value={d.id}>{d.originalName}</option>)}
              </select>
            </div>
          ))}
        </div>
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        <button onClick={handleCompare} disabled={!doc1Id || !doc2Id || comparing}
          className="flex items-center gap-2 px-5 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50">
          {comparing ? <><svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>Analyzing...</> : '⚡ Compare Documents'}
        </button>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4 animate-fade-in">
          {/* Similarity + Summary */}
          <div className="bg-white rounded-xl shadow-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-navy-800">Comparison: <span className="text-navy-600">{doc1Name}</span> vs <span className="text-navy-600">{doc2Name}</span></h2>
              <div className="text-center">
                <div className={`text-2xl font-bold ${result.overallSimilarity >= 70 ? 'text-green-600' : result.overallSimilarity >= 40 ? 'text-amber-600' : 'text-red-600'}`}>{result.overallSimilarity}%</div>
                <div className="text-xs text-gray-500">Similarity</div>
              </div>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5 mb-4">
              <div className={`h-2.5 rounded-full ${result.overallSimilarity >= 70 ? 'bg-green-500' : result.overallSimilarity >= 40 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${result.overallSimilarity}%` }} />
            </div>
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm font-medium text-amber-800 mb-1">Risk Change Summary</p>
              <p className="text-sm text-amber-700">{result.riskChangeSummary}</p>
            </div>
            <div className="mt-3 p-4 bg-navy-50 border border-navy-200 rounded-lg">
              <p className="text-sm font-medium text-navy-800 mb-1">AI Recommendation</p>
              <p className="text-sm text-navy-700">{result.recommendation}</p>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Added Clauses', count: result.addedClauses.length, color: 'text-green-600', bg: 'bg-green-50 border-green-200' },
              { label: 'Removed Clauses', count: result.removedClauses.length, color: 'text-red-600', bg: 'bg-red-50 border-red-200' },
              { label: 'Modified Clauses', count: result.modifiedClauses.length, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
            ].map((s) => (
              <div key={s.label} className={`rounded-xl border p-4 text-center ${s.bg}`}>
                <div className={`text-2xl font-bold ${s.color}`}>{s.count}</div>
                <div className="text-xs text-gray-600 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Added Clauses */}
          {result.addedClauses.length > 0 && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h3 className="text-sm font-semibold text-green-700 mb-3 flex items-center gap-2">
                <span className="w-5 h-5 bg-green-100 text-green-700 rounded-full flex items-center justify-center text-xs">+</span>
                Added in Document B
              </h3>
              <div className="space-y-2">
                {result.addedClauses.map((c, i) => <div key={i} className="text-sm text-gray-700 p-3 bg-green-50 rounded-lg border-l-3 border-green-500">{c}</div>)}
              </div>
            </div>
          )}

          {/* Removed Clauses */}
          {result.removedClauses.length > 0 && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h3 className="text-sm font-semibold text-red-700 mb-3 flex items-center gap-2">
                <span className="w-5 h-5 bg-red-100 text-red-700 rounded-full flex items-center justify-center text-xs">−</span>
                Removed from Document A
              </h3>
              <div className="space-y-2">
                {result.removedClauses.map((c, i) => <div key={i} className="text-sm text-gray-700 p-3 bg-red-50 rounded-lg line-through decoration-red-400">{c}</div>)}
              </div>
            </div>
          )}

          {/* Modified Clauses */}
          {result.modifiedClauses.length > 0 && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h3 className="text-sm font-semibold text-amber-700 mb-4">Modified Clauses</h3>
              <div className="space-y-4">
                {result.modifiedClauses.map((mc, i) => (
                  <div key={i} className="border border-amber-200 rounded-lg overflow-hidden">
                    <div className="bg-amber-50 px-4 py-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-800">{mc.clause}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${mc.riskChange.includes('increase') ? 'bg-red-100 text-red-700' : mc.riskChange.includes('decrease') ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{mc.riskChange}</span>
                    </div>
                    <div className="grid md:grid-cols-2 divide-x divide-gray-100">
                      <div className="p-3"><p className="text-xs font-medium text-gray-500 mb-1">Original (A)</p><p className="text-xs text-gray-700">{mc.original}</p></div>
                      <div className="p-3 bg-amber-50/30"><p className="text-xs font-medium text-gray-500 mb-1">Modified (B)</p><p className="text-xs text-gray-700">{mc.modified}</p></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
