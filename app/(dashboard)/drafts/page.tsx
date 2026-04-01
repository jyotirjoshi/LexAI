'use client';

import { useState, useEffect } from 'react';
import { formatDateShort } from '@/lib/utils';
import { DRAFT_TYPES, JURISDICTIONS } from '@/types';

interface Matter {
  id: string;
  title: string;
  clientName: string;
}

interface Draft {
  id: string;
  title: string;
  type: string;
  content: string;
  matter?: { title: string };
  createdAt: string;
  updatedAt: string;
}

export default function DraftsPage() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<Draft | null>(null);
  const [formData, setFormData] = useState({
    type: 'NDA',
    matterId: '',
    title: '',
    jurisdiction: 'New York',
    details: '',
    parties: '',
  });

  useEffect(() => {
    async function fetchData() {
      try {
        const [draftsRes, mattersRes] = await Promise.all([
          fetch('/api/drafts'),
          fetch('/api/matters'),
        ]);
        if (draftsRes.ok) {
          const data = await draftsRes.json();
          setDrafts(data.drafts || []);
        }
        if (mattersRes.ok) {
          const data = await mattersRes.json();
          setMatters(data.matters || []);
        }
      } catch {
        console.error('Failed to fetch data');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.details.trim() || generating) return;

    setGenerating(true);

    try {
      const res = await fetch('/api/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: formData.type,
          matterId: formData.matterId || null,
          title: formData.title || `${formData.type} - ${new Date().toLocaleDateString()}`,
          context: {
            type: formData.type,
            jurisdiction: formData.jurisdiction,
            parties: formData.parties,
            details: formData.details,
            matter: matters.find((m) => m.id === formData.matterId)?.title || '',
            client: matters.find((m) => m.id === formData.matterId)?.clientName || '',
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setDrafts((prev) => [data.draft, ...prev]);
        setSelectedDraft(data.draft);
      }
    } catch {
      console.error('Draft generation failed');
    } finally {
      setGenerating(false);
    }
  }

  function downloadDraft(draft: Draft) {
    const blob = new Blob([draft.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.title.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex gap-6">
        {/* Left: Generator Form + Drafts List */}
        <div className="w-80 shrink-0 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-navy-800">Draft Generation</h1>
            <p className="text-gray-500 text-sm mt-1">AI-powered legal document drafting</p>
          </div>

          {/* Generation Form */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <h2 className="text-sm font-semibold text-navy-800 mb-4">Generate New Draft</h2>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Document Type</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  {DRAFT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Jurisdiction</label>
                <select
                  value={formData.jurisdiction}
                  onChange={(e) => setFormData((p) => ({ ...p, jurisdiction: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  {JURISDICTIONS.slice(0, 15).map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Title (optional)</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Auto-generated if blank"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Related Matter</label>
                <select
                  value={formData.matterId}
                  onChange={(e) => setFormData((p) => ({ ...p, matterId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                >
                  <option value="">— None —</option>
                  {matters.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Parties</label>
                <input
                  type="text"
                  value={formData.parties}
                  onChange={(e) => setFormData((p) => ({ ...p, parties: e.target.value }))}
                  placeholder="e.g., TechCorp (Disclosing Party)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Key Details *</label>
                <textarea
                  value={formData.details}
                  onChange={(e) => setFormData((p) => ({ ...p, details: e.target.value }))}
                  rows={4}
                  placeholder="Describe the key provisions, terms, and context for this document..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={!formData.details.trim() || generating}
                className="w-full py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {generating ? (
                  <>
                    <svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Generating...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Generate Draft
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Saved Drafts */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <h2 className="text-sm font-semibold text-navy-800 mb-4">Saved Drafts ({drafts.length})</h2>
            {loading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse"></div>
                ))}
              </div>
            ) : drafts.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No drafts yet</p>
            ) : (
              <div className="space-y-2">
                {drafts.map((draft) => (
                  <button
                    key={draft.id}
                    onClick={() => setSelectedDraft(draft)}
                    className={`w-full text-left p-3 rounded-lg transition-colors border ${
                      selectedDraft?.id === draft.id
                        ? 'bg-navy-50 border-navy-200'
                        : 'border-transparent hover:bg-gray-50'
                    }`}
                  >
                    <p className="text-xs font-medium text-gray-700 truncate">{draft.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-navy-600">{draft.type}</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-xs text-gray-400">{formatDateShort(draft.createdAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Draft Viewer */}
        <div className="flex-1 min-w-0">
          {generating ? (
            <div className="bg-white rounded-xl shadow-card p-12 text-center h-full flex flex-col items-center justify-center">
              <svg className="w-12 h-12 text-navy-600 spinner mx-auto mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="text-navy-800 font-semibold text-lg">Generating your draft...</p>
              <p className="text-sm text-gray-500 mt-2">AI is crafting a professional legal document</p>
            </div>
          ) : selectedDraft ? (
            <div className="bg-white rounded-xl shadow-card overflow-hidden h-full flex flex-col">
              {/* Draft Header */}
              <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-navy-800">{selectedDraft.title}</h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="badge border text-navy-700 bg-navy-50 border-navy-200 text-xs">{selectedDraft.type}</span>
                    {selectedDraft.matter && (
                      <span className="text-xs text-gray-500">{selectedDraft.matter.title}</span>
                    )}
                    <span className="text-xs text-gray-400">{formatDateShort(selectedDraft.createdAt)}</span>
                  </div>
                </div>
                <button
                  onClick={() => downloadDraft(selectedDraft)}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download .txt
                </button>
              </div>

              {/* Draft Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <pre className="font-serif text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                  {selectedDraft.content}
                </pre>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-card p-12 text-center h-full flex flex-col items-center justify-center">
              <svg className="w-16 h-16 text-gray-200 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              <p className="text-gray-500 font-medium">No draft selected</p>
              <p className="text-sm text-gray-400 mt-1">Generate a new draft or select one from the list</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
