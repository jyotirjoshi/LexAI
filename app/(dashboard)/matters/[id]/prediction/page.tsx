'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface PredictionResult {
  probability: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  settlementRecommendation: string;
  comparableCases: Array<{ citation: string; outcome: string; similarity: string }>;
  strategicRecommendations: string[];
  riskFactors: string[];
  strengths: string[];
  estimatedTimelineMonths?: number;
  estimatedCostRange?: { low: number; high: number };
  disclaimer: string;
}

const CONFIDENCE_CONFIG = {
  HIGH: { color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-900/30', label: 'High Confidence' },
  MEDIUM: { color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-900/30', label: 'Medium Confidence' },
  LOW: { color: 'text-red-600', bg: 'bg-red-100 dark:bg-red-900/30', label: 'Low Confidence — insufficient data' },
};

function ProbabilityGauge({ probability, confidence }: { probability: number; confidence: string }) {
  const radius = 80;
  const stroke = 12;
  const circumference = Math.PI * radius;
  const offset = circumference - (probability / 100) * circumference;
  const color = probability >= 65 ? '#16a34a' : probability >= 40 ? '#d97706' : '#dc2626';

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={220} height={130} viewBox={`0 0 ${(radius + stroke) * 2} ${radius + stroke + 20}`}>
        {/* Background arc */}
        <path
          d={`M ${stroke} ${radius + stroke} A ${radius} ${radius} 0 0 1 ${(radius + stroke) * 2 - stroke} ${radius + stroke}`}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={stroke}
          strokeLinecap="round"
        />
        {/* Value arc */}
        <path
          d={`M ${stroke} ${radius + stroke} A ${radius} ${radius} 0 0 1 ${(radius + stroke) * 2 - stroke} ${radius + stroke}`}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.5s cubic-bezier(0.4,0,0.2,1)' }}
        />
        {/* Center text */}
        <text x="50%" y="75%" textAnchor="middle" dominantBaseline="central">
          <tspan x="50%" fontSize="32" fontWeight="700" fill={color}>{probability}%</tspan>
        </text>
        <text x="50%" y="93%" textAnchor="middle" fontSize="10" fill="#6b7280">Win Probability</text>
      </svg>
      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${CONFIDENCE_CONFIG[confidence as keyof typeof CONFIDENCE_CONFIG]?.bg} ${CONFIDENCE_CONFIG[confidence as keyof typeof CONFIDENCE_CONFIG]?.color}`}>
        {CONFIDENCE_CONFIG[confidence as keyof typeof CONFIDENCE_CONFIG]?.label}
      </span>
    </div>
  );
}

export default function CaseIntelligencePage() {
  const params = useParams();
  const matterId = params.id as string;
  const [matter, setMatter] = useState<{ title: string; type: string; jurisdiction?: string; description?: string } | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');

  useEffect(() => {
    async function loadMatter() {
      const res = await fetch(`/api/matters/${matterId}`);
      if (res.ok) {
        const data = await res.json();
        setMatter(data.matter);
      }
    }
    loadMatter();
  }, [matterId]);

  async function runPrediction() {
    setLoading(true);
    setError('');
    const res = await fetch(`/api/matters/${matterId}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ additionalContext }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error || 'Prediction failed');
      setLoading(false);
      return;
    }
    const data = await res.json();
    setResult(data.prediction);
    setLoading(false);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-1">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href={`/matters/${matterId}`} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back to Matter
        </Link>
        <span className="text-gray-300 dark:text-gray-600">·</span>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">🧠 Case Intelligence</h1>
          {matter && <p className="text-sm text-gray-500 dark:text-gray-400">{matter.title}</p>}
        </div>
      </div>

      {/* AI Disclaimer Banner */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-5 py-4"
      >
        <div className="flex gap-3">
          <span className="text-amber-500 text-lg mt-0.5">⚠</span>
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">AI Analysis Disclaimer</p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5 leading-relaxed">
              This analysis is generated by AI based on comparable cases and pattern matching. It does <strong>not</strong> constitute legal advice. All probabilities and recommendations must be reviewed and verified by a qualified attorney before use in client counsel or court filings. Citations must be verified in official legal databases (BAILII, Google Scholar, EUR-Lex).
            </p>
          </div>
        </div>
      </motion.div>

      {/* Trigger Card */}
      {!result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-8 shadow-sm"
        >
          <div className="max-w-2xl mx-auto text-center">
            <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-xl">
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Run AI Case Prediction</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 leading-relaxed">
              Lex will analyze this matter&apos;s type, jurisdiction, key facts, and comparable cases to generate a probability estimate, strategic recommendations, and settlement guidance.
            </p>

            {matter && (
              <div className="grid grid-cols-3 gap-3 mb-6 text-xs">
                {[
                  { label: 'Matter Type', value: matter.type },
                  { label: 'Jurisdiction', value: matter.jurisdiction || 'Not specified' },
                  { label: 'Status', value: 'Analyzing...' },
                ].map(({ label, value }) => (
                  <div key={label} className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3">
                    <p className="text-gray-400 uppercase tracking-wide mb-1">{label}</p>
                    <p className="font-semibold text-gray-700 dark:text-gray-200 truncate">{value}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="mb-6">
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-wide text-left">
                Additional Context (optional)
              </label>
              <textarea
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition resize-none"
                rows={3}
                placeholder="Add key facts, opposing counsel strengths/weaknesses, judge name, settlement offers received..."
                value={additionalContext}
                onChange={(e) => setAdditionalContext(e.target.value)}
              />
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              onClick={runPrediction}
              disabled={loading}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold text-sm shadow-lg hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 transition-all duration-200"
            >
              {loading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Lex is analyzing...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Run Case Prediction
                </>
              )}
            </button>
          </div>
        </motion.div>
      )}

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Top: Gauge + Settlement */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm flex flex-col items-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">Win Probability</p>
                <ProbabilityGauge probability={result.probability} confidence={result.confidence} />
                <div className="mt-4 w-full grid grid-cols-2 gap-3 text-xs">
                  {result.estimatedTimelineMonths && (
                    <div className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3 text-center">
                      <p className="text-gray-400 mb-1">Est. Timeline</p>
                      <p className="font-semibold text-gray-700 dark:text-gray-200">{result.estimatedTimelineMonths} months</p>
                    </div>
                  )}
                  {result.estimatedCostRange && (
                    <div className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3 text-center">
                      <p className="text-gray-400 mb-1">Cost Range</p>
                      <p className="font-semibold text-gray-700 dark:text-gray-200">
                        ${result.estimatedCostRange.low.toLocaleString()}–${result.estimatedCostRange.high.toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-indigo-100 dark:border-indigo-900 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/30 dark:to-purple-950/30 p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-3">Settlement Recommendation</p>
                <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed">{result.settlementRecommendation}</p>
                <button
                  onClick={() => { setResult(null); }}
                  className="mt-4 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Re-run with additional context →
                </button>
              </div>
            </div>

            {/* Strengths and Risks */}
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-500 mb-4">✓ Case Strengths</p>
                <ul className="space-y-2">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <span className="text-emerald-500 mt-0.5 shrink-0">•</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-widest text-red-500 mb-4">⚠ Risk Factors</p>
                <ul className="space-y-2">
                  {result.riskFactors.map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <span className="text-red-500 mt-0.5 shrink-0">•</span>
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Strategic Recommendations */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">Strategic Recommendations</p>
              <div className="space-y-3">
                {result.strategicRecommendations.map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
                    <span className="w-6 h-6 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Comparable Cases */}
            {result.comparableCases.length > 0 && (
              <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Comparable Cases</p>
                  <p className="text-xs text-amber-600 dark:text-amber-400">⚠ Verify citations before use in filings</p>
                </div>
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800/50">
                    <tr>
                      {['Citation', 'Outcome', 'Similarity', 'Verify'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {result.comparableCases.map((c, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-gray-700 dark:text-gray-300">{c.citation}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{c.outcome}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 rounded-full">
                            {c.similarity}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <a
                              href={`https://www.bailii.org/cgi-bin/form.cgi?query=${encodeURIComponent(c.citation)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              BAILII
                            </a>
                            <a
                              href={`https://scholar.google.com/scholar?q=${encodeURIComponent(c.citation)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              Scholar
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Disclaimer footer */}
            <p className="text-xs text-gray-400 leading-relaxed text-center px-8">{result.disclaimer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
