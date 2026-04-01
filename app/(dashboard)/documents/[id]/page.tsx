'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatDate, formatFileSize, getRiskColor } from '@/lib/utils';

interface DocumentDetail {
  id: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  content?: string;
  summary?: string;
  riskScore?: number;
  riskFactors?: string;
  keyTerms?: string;
  parties?: string;
  matter?: { id: string; title: string };
  createdAt: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export default function DocumentDetailPage() {
  const params = useParams();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [querying, setQuerying] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'qa' | 'clauses' | 'obligations'>('overview');
  const [clauses, setClauses] = useState<{ id: string; clauseType: string; content: string; riskLevel: string; notes: string; isDeviation: boolean }[]>([]);
  const [obligations, setObligations] = useState<{ party: string; obligation: string; deadline?: string; consequence: string; priority: string }[]>([]);
  const [extractingClauses, setExtractingClauses] = useState(false);
  const [extractingObligations, setExtractingObligations] = useState(false);

  useEffect(() => {
    async function fetchDocument() {
      try {
        const res = await fetch(`/api/documents/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setDoc(data.document);
        }
      } catch {
        console.error('Failed to fetch document');
      } finally {
        setLoading(false);
      }
    }
    fetchDocument();
  }, [params.id]);

  async function handleExtractClauses() {
    setExtractingClauses(true);
    const res = await fetch(`/api/documents/${params.id}/extract-clauses`, { method: 'POST' });
    if (res.ok) { const data = await res.json(); setClauses(data.clauses || []); }
    setExtractingClauses(false);
  }

  async function handleExtractObligations() {
    setExtractingObligations(true);
    const res = await fetch(`/api/documents/${params.id}/extract-obligations`, { method: 'POST' });
    if (res.ok) { const data = await res.json(); setObligations(data.obligations || []); }
    setExtractingObligations(false);
  }

  async function handleAskQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || querying) return;

    const userMessage = question.trim();
    setQuestion('');
    setChatMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setQuerying(true);

    try {
      const res = await fetch(`/api/documents/${params.id}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userMessage }),
      });

      if (res.ok) {
        const data = await res.json();
        setChatMessages((prev) => [...prev, { role: 'assistant', content: data.answer }]);
      } else {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I could not process your question. Please try again.' }]);
      }
    } catch {
      setChatMessages((prev) => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }]);
    } finally {
      setQuerying(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl p-6 shadow-card animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-1/3 mb-3"></div>
            <div className="h-3 bg-gray-100 rounded mb-2"></div>
            <div className="h-3 bg-gray-100 rounded w-2/3"></div>
          </div>
        ))}
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Document not found.</p>
        <Link href="/documents" className="text-navy-600 hover:underline text-sm mt-2 block">
          ← Back to Documents
        </Link>
      </div>
    );
  }

  const riskFactors: string[] = JSON.parse(doc.riskFactors || '[]');
  const keyTerms: string[] = JSON.parse(doc.keyTerms || '[]');
  const parties: string[] = JSON.parse(doc.parties || '[]');
  const risk = getRiskColor(doc.riskScore ?? 0);

  const suggestedQuestions = [
    'Who are the parties to this agreement?',
    'What are the payment terms?',
    'When does this agreement expire?',
    'What are the termination conditions?',
    'What are the liability limitations?',
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back Navigation */}
      <Link href="/documents" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-navy-800 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Documents
      </Link>

      {/* Header Card */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-navy-50 rounded-xl flex items-center justify-center shrink-0">
              <svg className="w-7 h-7 text-navy-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-navy-800">{doc.originalName}</h1>
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                <span className="text-sm text-gray-500">{formatFileSize(doc.size)}</span>
                <span className="text-gray-300">·</span>
                <span className="text-sm text-gray-500">{formatDate(doc.createdAt)}</span>
                {doc.matter && (
                  <>
                    <span className="text-gray-300">·</span>
                    <Link href={`/matters/${doc.matter.id}`} className="text-sm text-navy-600 hover:underline">
                      {doc.matter.title}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
          {doc.riskScore !== undefined && (
            <div className={`text-center p-4 rounded-xl border ${risk.bg} ${risk.border}`}>
              <div className={`text-3xl font-bold ${risk.text}`}>{doc.riskScore}</div>
              <div className={`text-xs font-medium mt-0.5 ${risk.text}`}>{risk.label}</div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-6 py-3 text-sm font-medium transition-colors ${activeTab === 'overview' ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}
        >
          AI Analysis
        </button>
        <button onClick={() => setActiveTab('qa')} className={`px-6 py-3 text-sm font-medium transition-colors ${activeTab === 'qa' ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}>Ask Questions</button>
        <button onClick={() => setActiveTab('clauses')} className={`px-6 py-3 text-sm font-medium transition-colors ${activeTab === 'clauses' ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}>Clause Extraction</button>
        <button onClick={() => setActiveTab('obligations')} className={`px-6 py-3 text-sm font-medium transition-colors ${activeTab === 'obligations' ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}>Obligations</button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Summary */}
          {doc.summary && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h2 className="text-base font-semibold text-navy-800 mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-navy-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                AI Summary
              </h2>
              <p className="text-gray-700 leading-relaxed">{doc.summary}</p>
            </div>
          )}

          {/* Risk Score Visual */}
          {doc.riskScore !== undefined && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h2 className="text-base font-semibold text-navy-800 mb-4">Risk Assessment</h2>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex-1">
                  <div className="w-full bg-gray-100 rounded-full h-4">
                    <div
                      className={`h-4 rounded-full transition-all ${doc.riskScore > 60 ? 'bg-red-500' : doc.riskScore > 30 ? 'bg-amber-500' : 'bg-green-500'}`}
                      style={{ width: `${doc.riskScore}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>Low Risk</span>
                    <span>Moderate</span>
                    <span>High Risk</span>
                  </div>
                </div>
                <div className={`text-4xl font-bold ${risk.text}`}>{doc.riskScore}/100</div>
              </div>
            </div>
          )}

          {/* Risk Factors */}
          {riskFactors.length > 0 && (
            <div className="bg-white rounded-xl shadow-card p-6">
              <h2 className="text-base font-semibold text-navy-800 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Risk Factors
              </h2>
              <div className="space-y-3">
                {riskFactors.map((factor, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-red-50 rounded-lg">
                    <span className="w-5 h-5 bg-red-100 text-red-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <p className="text-sm text-red-800">{factor}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            {/* Key Terms */}
            {keyTerms.length > 0 && (
              <div className="bg-white rounded-xl shadow-card p-6">
                <h2 className="text-base font-semibold text-navy-800 mb-4">Key Legal Terms</h2>
                <div className="flex flex-wrap gap-2">
                  {keyTerms.map((term, index) => (
                    <span key={index} className="px-3 py-1 bg-navy-50 text-navy-700 rounded-full text-xs font-medium border border-navy-100">
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Parties */}
            {parties.length > 0 && (
              <div className="bg-white rounded-xl shadow-card p-6">
                <h2 className="text-base font-semibold text-navy-800 mb-4">Identified Parties</h2>
                <div className="space-y-2">
                  {parties.map((party, index) => (
                    <div key={index} className="flex items-center gap-2 text-sm text-gray-700">
                      <div className="w-6 h-6 bg-gold-100 text-gold-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0">
                        {index + 1}
                      </div>
                      {party}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'clauses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">{clauses.length > 0 ? `${clauses.length} clauses extracted` : 'Extract and classify all clauses from this document'}</p>
            <button onClick={handleExtractClauses} disabled={extractingClauses} className="flex items-center gap-2 px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
              {extractingClauses ? <><svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Extracting...</> : '⚡ Extract Clauses'}
            </button>
          </div>
          {clauses.length === 0 && !extractingClauses && (
            <div className="text-center py-16 bg-white rounded-xl shadow-card text-gray-400">
              <p className="text-sm">Click &quot;Extract Clauses&quot; to identify and classify all legal clauses</p>
            </div>
          )}
          <div className="grid md:grid-cols-2 gap-4">
            {clauses.map((c, i) => (
              <div key={i} className={`bg-white rounded-xl shadow-card p-5 border-l-4 ${c.riskLevel === 'HIGH' ? 'border-red-500' : c.riskLevel === 'MEDIUM' ? 'border-amber-500' : 'border-green-500'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-navy-700 bg-navy-50 px-2 py-0.5 rounded">{c.clauseType}</span>
                  <div className="flex items-center gap-2">
                    {c.isDeviation && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">⚠ Deviation</span>}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.riskLevel === 'HIGH' ? 'bg-red-100 text-red-700' : c.riskLevel === 'MEDIUM' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>{c.riskLevel}</span>
                  </div>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed mb-2">{c.content}</p>
                {c.notes && <p className="text-xs text-gray-500 italic">{c.notes}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'obligations' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">{obligations.length > 0 ? `${obligations.length} obligations found` : 'Extract all obligations, deadlines, and consequences'}</p>
            <button onClick={handleExtractObligations} disabled={extractingObligations} className="flex items-center gap-2 px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
              {extractingObligations ? 'Extracting...' : '⚡ Extract Obligations'}
            </button>
          </div>
          {obligations.length === 0 && !extractingObligations && (
            <div className="text-center py-16 bg-white rounded-xl shadow-card text-gray-400">
              <p className="text-sm">Click &quot;Extract Obligations&quot; to identify all party obligations and deadlines</p>
            </div>
          )}
          {obligations.length > 0 && (
            <div className="bg-white rounded-xl shadow-card overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>{['Party', 'Obligation', 'Deadline', 'Consequence', 'Priority'].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {obligations.map((ob, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs font-medium text-navy-800">{ob.party}</td>
                      <td className="px-4 py-3 text-xs text-gray-700 max-w-xs">{ob.obligation}</td>
                      <td className="px-4 py-3 text-xs text-gray-600">{ob.deadline || '—'}</td>
                      <td className="px-4 py-3 text-xs text-gray-600 max-w-xs">{ob.consequence}</td>
                      <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ob.priority === 'HIGH' ? 'bg-red-100 text-red-700' : ob.priority === 'MEDIUM' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>{ob.priority}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'qa' && (
        <div className="bg-white rounded-xl shadow-card flex flex-col" style={{ height: '500px' }}>
          <div className="p-4 border-b border-gray-100">
            <h2 className="text-base font-semibold text-navy-800">Ask Questions About This Document</h2>
            <p className="text-xs text-gray-500 mt-0.5">AI will answer based on the document content</p>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {chatMessages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-gray-500 text-center">Try asking:</p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuestion(q)}
                      className="text-xs bg-navy-50 text-navy-700 px-3 py-1.5 rounded-full border border-navy-100 hover:bg-navy-100 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chatMessages.map((msg, index) => (
              <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-3 rounded-xl text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-navy-800 text-white rounded-br-sm'
                    : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {querying && (
              <div className="flex justify-start">
                <div className="bg-gray-100 p-3 rounded-xl rounded-bl-sm">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form onSubmit={handleAskQuestion} className="p-4 border-t border-gray-100 flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about this document..."
              className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent"
              disabled={querying}
            />
            <button
              type="submit"
              disabled={!question.trim() || querying}
              className="px-4 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-medium hover:bg-navy-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Ask
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
