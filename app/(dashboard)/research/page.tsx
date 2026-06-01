'use client';

import { useState, useEffect } from 'react';
import { formatDate } from '@/lib/utils';
import { JURISDICTIONS } from '@/types';

interface Citation {
  case: string;
  citation: string;
  relevance: string;
  link?: string;
}

interface ResearchResult {
  answer: string;
  citations: Citation[];
  weaknesses: string[];
}

interface ResearchQuery {
  id: string;
  question: string;
  answer?: string;
  citations?: string;
  jurisdiction?: string;
  createdAt: string;
}

export default function ResearchPage() {
  const [question, setQuestion] = useState('');
  const [jurisdiction, setJurisdiction] = useState('New York');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [history, setHistory] = useState<ResearchQuery[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);
  const [activeQueryId, setActiveQueryId] = useState<string | null>(null);
  const [generatingMemo, setGeneratingMemo] = useState(false);
  const [memo, setMemo] = useState<string | null>(null);

  useEffect(() => {
    async function fetchHistory() {
      try {
        const res = await fetch('/api/research');
        if (res.ok) {
          const data = await res.json();
          setHistory(data.queries || []);
        }
      } catch {
        console.error('Failed to fetch research history');
      } finally {
        setLoadingHistory(false);
      }
    }
    fetchHistory();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || loading) return;

    setLoading(true);
    setResult(null);
    setActiveHistoryId(null);

    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), jurisdiction }),
      });

      if (res.ok) {
        const data = await res.json();
        setResult(data.result);
        setActiveQueryId(data.query?.id || null);
        setMemo(null);
        setHistory((prev) => [data.query, ...prev.slice(0, 9)]);
      }
    } catch {
      console.error('Research failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateMemo() {
    if (!activeQueryId) return;
    setGeneratingMemo(true);
    const res = await fetch('/api/research/memo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ queryId: activeQueryId }) });
    if (res.ok) { const data = await res.json(); setMemo(data.memo); }
    setGeneratingMemo(false);
  }

  function loadHistoryItem(item: ResearchQuery) {
    if (item.answer) {
      setResult({ answer: item.answer, citations: JSON.parse(item.citations || '[]'), weaknesses: [] });
      setQuestion(item.question);
      setJurisdiction(item.jurisdiction || 'Supreme Court of India');
      setActiveHistoryId(item.id);
      setActiveQueryId(item.id);
      setMemo(null);
    }
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex gap-6">
        {/* Main Content */}
        <div className="flex-1 min-w-0 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-navy-800">Legal Research</h1>
            <p className="text-gray-500 text-sm mt-1">Ask jurisdiction-specific questions and get cited legal answers</p>
          </div>

          {/* Search Form */}
          <div className="bg-white rounded-xl shadow-card p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Jurisdiction</label>
                <select
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent bg-white"
                >
                  {JURISDICTIONS.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Legal Question</label>
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={4}
                  placeholder="Ask a specific legal question, e.g., 'What are the requirements for enforcing a non-compete agreement in New York?'"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="submit"
                  disabled={!question.trim() || loading}
                  className="flex items-center gap-2 px-6 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Researching...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Research
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="bg-white rounded-xl shadow-card p-8 text-center">
              <svg className="w-10 h-10 text-navy-600 spinner mx-auto mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="text-navy-800 font-medium">Researching {jurisdiction} law...</p>
              <p className="text-sm text-gray-500 mt-1">Analyzing case law, statutes, and precedents</p>
            </div>
          )}

          {/* Results */}
          {result && !loading && (
            <div className="space-y-4 animate-fade-in">
              {/* Answer */}
              <div className="bg-white rounded-xl shadow-card p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-navy-800 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-gold-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <h2 className="text-base font-semibold text-navy-800">Legal Analysis</h2>
                  <span className="ml-auto badge border text-navy-700 bg-navy-50 border-navy-200 text-xs">{jurisdiction}</span>
                </div>
                <div className="prose-legal text-sm text-gray-700">
                  {result.answer.split('\n\n').map((para, i) => (
                    <p key={i} className="mb-4 leading-relaxed last:mb-0">{para}</p>
                  ))}
                </div>
              </div>

              {/* Citations */}
              {result.citations && result.citations.length > 0 && (
                <div className="bg-white rounded-xl shadow-card p-6">
                  <div className="flex items-center gap-2 mb-2">
                    <h2 className="text-base font-semibold text-navy-800 flex items-center gap-2">
                      <svg className="w-5 h-5 text-navy-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                      </svg>
                      Case Citations ({result.citations.length})
                    </h2>
                  </div>
                  {/* AI Citation Disclaimer — required for professional liability */}
                  <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-xs text-amber-800">
                      <strong>AI-generated citations must be verified in official legal databases before use in court filings or client advice.</strong>{' '}
                      Use the &quot;Verify&quot; buttons below to check each citation in BAILII (UK), Google Scholar (US/Global), or EUR-Lex (EU).
                    </p>
                  </div>
                  <div className="space-y-3">
                    {result.citations.map((citation, index) => {
                      const caseName = encodeURIComponent(citation.case || '');
                      const isUK = jurisdiction.toLowerCase().includes('england') || jurisdiction.toLowerCase().includes('wales') || jurisdiction.toLowerCase().includes('scotland') || jurisdiction.toLowerCase().includes('northern ireland') || jurisdiction.toLowerCase().includes('uk') || jurisdiction.toLowerCase().includes('sra');
                      const isEU = jurisdiction.toLowerCase().includes('eu') || jurisdiction.toLowerCase().includes('european') || jurisdiction.toLowerCase().includes('echr') || jurisdiction.toLowerCase().includes('cjeu');
                      const bailiiUrl = `https://www.bailii.org/cgi-bin/markup.cgi?query=${caseName}`;
                      const scholarUrl = `https://scholar.google.com/scholar?q=${caseName}`;
                      const eurlexUrl = `https://eur-lex.europa.eu/search.html?text=${caseName}`;
                      const verifyUrl = isUK ? bailiiUrl : isEU ? eurlexUrl : scholarUrl;
                      const verifyLabel = isUK ? 'Verify on BAILII' : isEU ? 'Verify on EUR-Lex' : 'Verify on Google Scholar';
                      return (
                        <div
                          key={index}
                          className="block p-4 bg-navy-50 rounded-lg border border-navy-100"
                        >
                          <div className="flex items-start justify-between gap-2 mb-2 flex-wrap">
                            <span className="font-semibold text-navy-800 text-sm">{citation.case}</span>
                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              <span className="text-xs text-navy-600 font-mono">{citation.citation}</span>
                              <a
                                href={verifyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
                              >
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                </svg>
                                {verifyLabel}
                              </a>
                              {!isUK && !isEU && (
                                <a
                                  href={bailiiUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                                >
                                  BAILII
                                </a>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-gray-600 mb-2">{citation.relevance}</p>
                          {citation.link && (
                            <p className="text-xs text-navy-500 break-all opacity-70">{citation.link}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

                  {/* Generate Memo Button */}
              {activeQueryId && !memo && (
                <div className="flex justify-end">
                  <button onClick={handleGenerateMemo} disabled={generatingMemo} className="flex items-center gap-2 px-4 py-2 border border-navy-800 text-navy-800 rounded-lg text-sm font-semibold hover:bg-navy-50 transition-colors disabled:opacity-50">
                    {generatingMemo ? 'Generating...' : '📄 Generate Research Memo'}
                  </button>
                </div>
              )}

              {/* Research Memo */}
              {memo && (
                <div className="bg-white rounded-xl shadow-card p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-navy-800">Research Memorandum</h2>
                    <button onClick={() => { const blob = new Blob([memo], { type: 'text/plain' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'research_memo.txt'; a.click(); }} className="text-xs text-navy-600 hover:text-navy-800 underline">Download</button>
                  </div>
                  <div className="prose-legal text-sm text-gray-700 whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">{memo}</div>
                </div>
              )}

          {/* Weaknesses */}
              {result.weaknesses && result.weaknesses.length > 0 && (
                <div className="bg-white rounded-xl shadow-card p-6">
                  <h2 className="text-base font-semibold text-navy-800 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Potential Weaknesses / Counterarguments
                  </h2>
                  <div className="space-y-3">
                    {result.weaknesses.map((weakness, index) => (
                      <div key={index} className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg border border-amber-100">
                        <span className="w-5 h-5 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <p className="text-sm text-amber-800">{weakness}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* History Sidebar */}
        <div className="w-72 shrink-0">
          <div className="bg-white rounded-xl shadow-card p-4 sticky top-6">
            <h3 className="text-sm font-semibold text-navy-800 mb-4">Research History</h3>
            {loadingHistory ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="h-3 bg-gray-200 rounded mb-1.5 w-full"></div>
                    <div className="h-2.5 bg-gray-100 rounded w-2/3"></div>
                  </div>
                ))}
              </div>
            ) : history.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No research history yet</p>
            ) : (
              <div className="space-y-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => loadHistoryItem(item)}
                    className={`w-full text-left p-3 rounded-lg transition-colors border ${
                      activeHistoryId === item.id
                        ? 'bg-navy-50 border-navy-200'
                        : 'border-transparent hover:bg-gray-50'
                    }`}
                  >
                    <p className="text-xs font-medium text-gray-700 line-clamp-2 mb-1">{item.question}</p>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">{item.jurisdiction}</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-xs text-gray-400">{formatDate(item.createdAt, { month: 'short', day: 'numeric' })}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
