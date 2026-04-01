'use client';

import { useState, useEffect } from 'react';

interface Clause {
  id: string;
  title: string;
  type: string;
  content: string;
  tags: string;
  jurisdiction?: string;
  isStandard: boolean;
  createdAt: string;
}

const CLAUSE_TYPES = [
  'Indemnification', 'Limitation of Liability', 'Governing Law', 'Termination',
  'IP Assignment', 'Non-Compete', 'Confidentiality', 'Force Majeure',
  'Dispute Resolution', 'Payment Terms', 'Warranty', 'Assignment', 'Other',
];

const TYPE_COLORS: Record<string, string> = {
  'Indemnification': 'bg-red-100 text-red-700',
  'Limitation of Liability': 'bg-orange-100 text-orange-700',
  'Governing Law': 'bg-blue-100 text-blue-700',
  'Termination': 'bg-purple-100 text-purple-700',
  'IP Assignment': 'bg-yellow-100 text-yellow-700',
  'Non-Compete': 'bg-pink-100 text-pink-700',
  'Confidentiality': 'bg-indigo-100 text-indigo-700',
  'Force Majeure': 'bg-gray-100 text-gray-700',
  'Dispute Resolution': 'bg-teal-100 text-teal-700',
  'Payment Terms': 'bg-green-100 text-green-700',
  'Warranty': 'bg-cyan-100 text-cyan-700',
  'Assignment': 'bg-lime-100 text-lime-700',
};

export default function ClauseLibraryPage() {
  const [clauses, setClauses] = useState<Clause[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', type: CLAUSE_TYPES[0], content: '', jurisdiction: '', tags: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/clause-library').then((r) => r.json()).then((d) => { setClauses(d.clauses || []); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const filtered = clauses.filter((c) => {
    const matchType = filterType === 'all' || c.type === filterType;
    const matchSearch = !search || c.title.toLowerCase().includes(search.toLowerCase()) || c.content.toLowerCase().includes(search.toLowerCase()) || c.type.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  async function handleSave() {
    if (!form.title || !form.content) return;
    setSaving(true);
    const res = await fetch('/api/clause-library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const data = await res.json();
      setClauses((prev) => [data.clause, ...prev]);
      setShowModal(false);
      setForm({ title: '', type: CLAUSE_TYPES[0], content: '', jurisdiction: '', tags: '' });
    }
    setSaving(false);
  }

  function copyClause(id: string, content: string) {
    navigator.clipboard.writeText(content);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  }

  const typeCounts = CLAUSE_TYPES.reduce((acc, t) => { acc[t] = clauses.filter((c) => c.type === t).length; return acc; }, {} as Record<string, number>);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Clause Library</h1>
          <p className="text-gray-500 text-sm mt-1">{clauses.length} clauses across {Object.values(typeCounts).filter((v) => v > 0).length} types</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Clause
        </button>
      </div>

      {/* Type pills */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setFilterType('all')} className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filterType === 'all' ? 'bg-navy-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-navy-300'}`}>
          All ({clauses.length})
        </button>
        {CLAUSE_TYPES.filter((t) => typeCounts[t] > 0).map((t) => (
          <button key={t} onClick={() => setFilterType(t)} className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filterType === t ? 'bg-navy-800 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-navy-300'}`}>
            {t} ({typeCounts[t]})
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <svg className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search clauses by title, type, or content..."
          className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
      </div>

      {/* Clauses Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">{[...Array(6)].map((_, i) => <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse h-32"></div>)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-sm">{search ? 'No clauses match your search' : 'No clauses yet — add your first clause'}</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((clause) => (
            <div key={clause.id} className="bg-white rounded-xl shadow-card border border-gray-100 overflow-hidden">
              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[clause.type] || 'bg-gray-100 text-gray-700'}`}>{clause.type}</span>
                      {clause.isStandard && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gold-100 text-gold-700 border border-gold-200">Standard</span>}
                    </div>
                    <h3 className="text-sm font-semibold text-navy-800">{clause.title}</h3>
                    {clause.jurisdiction && <p className="text-xs text-gray-400 mt-0.5">{clause.jurisdiction}</p>}
                  </div>
                  <button onClick={() => copyClause(clause.id, clause.content)} className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${copied === clause.id ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                    {copied === clause.id ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <p className={`text-xs text-gray-600 leading-relaxed ${expanded === clause.id ? '' : 'line-clamp-3'}`}>
                  {clause.content}
                </p>
                {clause.content.length > 200 && (
                  <button onClick={() => setExpanded(expanded === clause.id ? null : clause.id)} className="text-xs text-navy-600 hover:text-navy-800 mt-1.5">
                    {expanded === clause.id ? 'Show less ↑' : 'Read full clause ↓'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Clause Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-navy-800">Add Clause</h2>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mutual Indemnification with IP Carve-out"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Clause Type *</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white">
                    {CLAUSE_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Jurisdiction</label>
                  <input value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} placeholder="e.g. Supreme Court of India, New York"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Clause Content *</label>
                  <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={6} placeholder="Paste or type the clause language..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Tags (comma separated)</label>
                  <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="e.g. M&A, SaaS, employment"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button onClick={handleSave} disabled={!form.title || !form.content || saving}
                className="px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
                {saving ? 'Saving...' : 'Save Clause'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
