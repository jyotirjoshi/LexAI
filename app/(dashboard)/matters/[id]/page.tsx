'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatDate, formatDateShort, formatRelativeDate, getDaysUntil, getPriorityColor, getStatusColor, getMatterTypeLabel } from '@/lib/utils';

interface Deadline {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  status: string;
  priority: string;
  dependsOn?: string;
}

interface Document {
  id: string;
  originalName: string;
  riskScore?: number;
  createdAt: string;
}

interface TimeEntry {
  id: string;
  description: string;
  narrative?: string;
  hours: number;
  billableHours?: number;
  rate?: number;
  billable: boolean;
  billed: boolean;
  date: string;
}

interface Communication {
  id: string;
  direction: string;
  subject: string;
  body: string;
  from: string;
  to?: string | null;
  sentAt?: string | null;
  importedAt: string;
  createdBy?: { name?: string | null; email?: string | null } | null;
}

interface Matter {
  id: string;
  title: string;
  type: string;
  status: string;
  clientName: string;
  jurisdiction?: string;
  description?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  deadlines: Deadline[];
  documents: Document[];
  timeEntries: TimeEntry[];
}

export default function MatterDetailPage() {
  const params = useParams();
  const [matter, setMatter] = useState<Matter | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'deadlines' | 'documents' | 'billing' | 'health' | 'court-calc' | 'communications'>('overview');
  const [showAddDeadline, setShowAddDeadline] = useState(false);
  const [deadlineForm, setDeadlineForm] = useState({ title: '', description: '', dueDate: '', priority: 'MEDIUM', dependsOn: [] as string[] });
  const [addingDeadline, setAddingDeadline] = useState(false);
  // Communications state
  const [communications, setCommunications] = useState<Communication[]>([]);
  const [commLoading, setCommLoading] = useState(false);
  const [commForm, setCommForm] = useState({ subject: '', body: '', direction: 'INTERNAL', to: '' });
  const [sendingComm, setSendingComm] = useState(false);
  const [healthData, setHealthData] = useState<{ score: number; factors: string[]; risks: string[]; recommendations: string[] } | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [courtForm, setCourtForm] = useState({ eventType: 'Filing', eventDate: '', jurisdiction: '', courtType: 'Civil Court' });
  const [courtDeadlines, setCourtDeadlines] = useState<{ title: string; daysFromEvent: number; date: string; type: string; mandatory: boolean; rule: string }[]>([]);
  const [calculatingDeadlines, setCalculatingDeadlines] = useState(false);
  const [addingCourtDeadlines, setAddingCourtDeadlines] = useState(false);

  useEffect(() => {
    fetchMatter();
  }, [params.id]);

  async function fetchMatter() {
    try {
      const res = await fetch(`/api/matters/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setMatter(data.matter);
      }
    } catch {
      console.error('Failed to fetch matter');
    } finally {
      setLoading(false);
    }
  }

  async function fetchCommunications() {
    setCommLoading(true);
    try {
      const res = await fetch(`/api/matters/${params.id}/communications`);
      if (res.ok) {
        const data = await res.json();
        setCommunications(data.communications || []);
      }
    } catch {
      console.error('Failed to fetch communications');
    } finally {
      setCommLoading(false);
    }
  }

  async function sendCommunication(e: React.FormEvent) {
    e.preventDefault();
    if (!commForm.body.trim()) return;
    setSendingComm(true);
    try {
      const res = await fetch(`/api/matters/${params.id}/communications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(commForm),
      });
      if (res.ok) {
        setCommForm({ subject: '', body: '', direction: 'INTERNAL', to: '' });
        await fetchCommunications();
      }
    } catch {
      console.error('Failed to send communication');
    } finally {
      setSendingComm(false);
    }
  }

  async function fetchHealth() {
    setLoadingHealth(true);
    const res = await fetch(`/api/matters/${params.id}/health`);
    if (res.ok) { const data = await res.json(); setHealthData(data.health); }
    setLoadingHealth(false);
  }

  async function calculateCourtDeadlines() {
    if (!courtForm.eventDate || !courtForm.jurisdiction) return;
    setCalculatingDeadlines(true);
    const res = await fetch(`/api/matters/${params.id}/court-deadlines`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(courtForm),
    });
    if (res.ok) { const data = await res.json(); setCourtDeadlines(data.deadlines || []); }
    setCalculatingDeadlines(false);
  }

  async function addAllCourtDeadlines() {
    setAddingCourtDeadlines(true);
    for (const d of courtDeadlines) {
      await fetch(`/api/matters/${params.id}/deadlines`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: d.title, dueDate: d.date, priority: d.mandatory ? 'HIGH' : 'MEDIUM', description: `Rule: ${d.rule}` }),
      });
    }
    await fetchMatter();
    setCourtDeadlines([]);
    setAddingCourtDeadlines(false);
  }

  async function handleAddDeadline(e: React.FormEvent) {
    e.preventDefault();
    setAddingDeadline(true);
    try {
      const res = await fetch(`/api/matters/${params.id}/deadlines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...deadlineForm,
          dependsOn: deadlineForm.dependsOn,
        }),
      });
      if (res.ok) {
        await fetchMatter();
        setShowAddDeadline(false);
        setDeadlineForm({ title: '', description: '', dueDate: '', priority: 'MEDIUM', dependsOn: [] });
      }
    } catch {
      console.error('Failed to add deadline');
    } finally {
      setAddingDeadline(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="h-32 bg-white rounded-xl shadow-card animate-pulse"></div>
        <div className="h-64 bg-white rounded-xl shadow-card animate-pulse"></div>
      </div>
    );
  }

  if (!matter) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Matter not found.</p>
        <Link href="/matters" className="text-navy-600 hover:underline text-sm mt-2 block">← Back to Matters</Link>
      </div>
    );
  }

  const totalBillableHours = matter.timeEntries.reduce((sum, e) => sum + (e.billable ? (e.billableHours || e.hours) : 0), 0);
  const totalRevenue = matter.timeEntries.reduce((sum, e) => sum + (e.billable ? (e.billableHours || e.hours) * (e.rate || 350) : 0), 0);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back Nav */}
      <Link href="/matters" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-navy-800">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Matters
      </Link>

      {/* Matter Header */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className={`badge border ${getStatusColor(matter.status)}`}>{matter.status}</span>
              <span className="text-xs text-gray-400">{getMatterTypeLabel(matter.type)}</span>
              {matter.jurisdiction && <span className="text-xs text-gray-400">{matter.jurisdiction}</span>}
            </div>
            <h1 className="text-2xl font-bold text-navy-800 mb-1">{matter.title}</h1>
            <p className="text-gray-500">Client: <span className="font-medium text-gray-700">{matter.clientName}</span></p>
            {matter.description && (
              <p className="text-sm text-gray-500 mt-3 leading-relaxed max-w-2xl">{matter.description}</p>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-gray-400">Created {formatDate(matter.createdAt, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
            <p className="text-xs text-gray-400 mt-0.5">Updated {formatRelativeDate(matter.updatedAt)}</p>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-gray-100">
          <div className="text-center">
            <p className="text-2xl font-bold text-navy-800">{matter.deadlines.length}</p>
            <p className="text-xs text-gray-500">Deadlines</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-navy-800">{matter.documents.length}</p>
            <p className="text-xs text-gray-500">Documents</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-navy-800">{totalBillableHours.toFixed(1)}</p>
            <p className="text-xs text-gray-500">Billable Hours</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 flex-wrap">
        {(['overview', 'deadlines', 'documents', 'billing', 'health', 'court-calc', 'communications'] as const).map((tab) => (
          <button key={tab} onClick={() => {
            setActiveTab(tab);
            if (tab === 'health' && !healthData) fetchHealth();
            if (tab === 'communications' && communications.length === 0) fetchCommunications();
          }}
            className={`px-5 py-3 text-sm font-medium capitalize transition-colors whitespace-nowrap ${activeTab === tab ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab === 'billing' ? 'Time & Billing' : tab === 'health' ? '❤ Health Score' : tab === 'court-calc' ? '⚖ Court Calculator' : tab === 'communications' ? '💬 Communications' : tab}
          </button>
        ))}
        <Link href={`/matters/${matter.id}/prediction`}
          className="px-5 py-3 text-sm font-medium whitespace-nowrap text-gray-500 hover:text-gray-700 transition-colors">
          🧠 Case Intelligence
        </Link>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Upcoming Deadlines Preview */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-sm font-semibold text-navy-800 mb-4">Upcoming Deadlines</h3>
            {matter.deadlines.filter(d => d.status !== 'COMPLETED').slice(0, 4).length === 0 ? (
              <p className="text-sm text-gray-400">No pending deadlines</p>
            ) : (
              <div className="space-y-2">
                {matter.deadlines.filter(d => d.status !== 'COMPLETED').slice(0, 4).map((d) => {
                  const daysLeft = getDaysUntil(d.dueDate);
                  return (
                    <div key={d.id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${daysLeft <= 3 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                        {daysLeft}d
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 truncate">{d.title}</p>
                        <p className="text-xs text-gray-400">{formatDateShort(d.dueDate)}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${getPriorityColor(d.priority)}`}>{d.priority}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Revenue Summary */}
          <div className="bg-white rounded-xl shadow-card p-5">
            <h3 className="text-sm font-semibold text-navy-800 mb-4">Billing Summary</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Total Hours</span>
                <span className="font-medium">{matter.timeEntries.reduce((s, e) => s + e.hours, 0).toFixed(1)} hrs</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Billable Hours</span>
                <span className="font-medium">{totalBillableHours.toFixed(1)} hrs</span>
              </div>
              <div className="flex justify-between text-sm border-t border-gray-100 pt-3">
                <span className="text-gray-500">Total Value</span>
                <span className="font-bold text-navy-800">${totalRevenue.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'deadlines' && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-semibold text-navy-800">Deadline Timeline</h3>
            <button
              onClick={() => setShowAddDeadline(true)}
              className="flex items-center gap-1.5 text-sm text-navy-600 hover:text-navy-800 font-medium"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Deadline
            </button>
          </div>

          {matter.deadlines.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p className="text-sm">No deadlines yet</p>
              <button onClick={() => setShowAddDeadline(true)} className="text-navy-600 text-sm hover:underline mt-1">Add first deadline</button>
            </div>
          ) : (
            <div className="space-y-4">
              {matter.deadlines.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).map((deadline, index) => {
                const daysLeft = getDaysUntil(deadline.dueDate);
                const deps = JSON.parse(deadline.dependsOn || '[]') as string[];
                const depTitles = deps.map((depId: string) => {
                  const dep = matter.deadlines.find(d => d.id === depId);
                  return dep?.title || depId;
                });
                return (
                  <div key={deadline.id} className={`relative flex items-start gap-4 pl-4 ${index < matter.deadlines.length - 1 ? 'pb-4 border-b border-gray-100' : ''}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold text-sm ${
                      deadline.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                      daysLeft < 0 ? 'bg-red-100 text-red-700' :
                      daysLeft <= 3 ? 'bg-red-50 text-red-600' :
                      'bg-amber-50 text-amber-700'
                    }`}>
                      {deadline.status === 'COMPLETED' ? '✓' : daysLeft < 0 ? '!' : `${daysLeft}d`}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium text-gray-800">{deadline.title}</p>
                        <span className={`badge border text-xs ${getPriorityColor(deadline.priority)}`}>{deadline.priority}</span>
                        <span className={`badge border text-xs ${getStatusColor(deadline.status)}`}>{deadline.status}</span>
                      </div>
                      {deadline.description && <p className="text-sm text-gray-500 mb-1">{deadline.description}</p>}
                      {depTitles.length > 0 && (
                        <p className="text-xs text-navy-600">Depends on: {depTitles.join(', ')}</p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">{formatDate(deadline.dueDate)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-semibold text-navy-800">Related Documents</h3>
            <Link href="/documents" className="text-sm text-navy-600 hover:text-navy-800">Upload document →</Link>
          </div>
          {matter.documents.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p className="text-sm">No documents uploaded for this matter</p>
            </div>
          ) : (
            <div className="space-y-3">
              {matter.documents.map((doc) => (
                <Link key={doc.id} href={`/documents/${doc.id}`} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors border border-gray-100">
                  <div className="w-8 h-8 bg-navy-50 rounded-lg flex items-center justify-center">
                    <svg className="w-4 h-4 text-navy-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{doc.originalName}</p>
                    <p className="text-xs text-gray-400">{formatDateShort(doc.createdAt)}</p>
                  </div>
                  {doc.riskScore !== undefined && (
                    <span className={`badge border text-xs ${doc.riskScore > 60 ? 'text-red-700 bg-red-50 border-red-200' : doc.riskScore > 30 ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-green-700 bg-green-50 border-green-200'}`}>
                      Risk: {doc.riskScore}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'billing' && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-base font-semibold text-navy-800">Time Entries</h3>
            <Link href="/billing" className="text-sm text-navy-600 hover:text-navy-800">Log time →</Link>
          </div>
          {matter.timeEntries.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <p className="text-sm">No time entries for this matter</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-100">
                  <tr>
                    <th className="text-left py-2.5 px-3 text-xs text-gray-500 font-medium">Date</th>
                    <th className="text-left py-2.5 px-3 text-xs text-gray-500 font-medium">Narrative</th>
                    <th className="text-right py-2.5 px-3 text-xs text-gray-500 font-medium">Hours</th>
                    <th className="text-right py-2.5 px-3 text-xs text-gray-500 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {matter.timeEntries.map((entry) => (
                    <tr key={entry.id} className="border-b border-gray-50">
                      <td className="py-3 px-3 text-gray-500 whitespace-nowrap">{formatDateShort(entry.date)}</td>
                      <td className="py-3 px-3 text-gray-700 max-w-xs">
                        <p className="truncate">{entry.narrative || entry.description}</p>
                        {!entry.billable && <span className="text-xs text-gray-400">(non-billable)</span>}
                      </td>
                      <td className="py-3 px-3 text-right font-medium">{entry.hours.toFixed(1)}</td>
                      <td className="py-3 px-3 text-right font-medium text-navy-800">
                        {entry.billable ? `$${((entry.billableHours || entry.hours) * (entry.rate || 350)).toLocaleString()}` : '—'}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-semibold border-t-2 border-gray-200">
                    <td colSpan={2} className="py-3 px-3 text-gray-700">Total</td>
                    <td className="py-3 px-3 text-right">{matter.timeEntries.reduce((s, e) => s + e.hours, 0).toFixed(1)}</td>
                    <td className="py-3 px-3 text-right text-navy-800">${totalRevenue.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Health Score Tab */}
      {activeTab === 'health' && (
        <div className="space-y-4">
          {loadingHealth ? (
            <div className="bg-white rounded-xl shadow-card p-12 text-center"><svg className="w-8 h-8 spinner mx-auto mb-3 text-navy-600" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg><p className="text-sm text-gray-500">Calculating matter health...</p></div>
          ) : healthData ? (
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-white rounded-xl shadow-card p-6 flex flex-col items-center justify-center">
                <div className="relative w-32 h-32 mb-3">
                  <svg className="w-32 h-32 -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e5e7eb" strokeWidth="3.5" />
                    <circle cx="18" cy="18" r="15.9" fill="none" strokeWidth="3.5" strokeLinecap="round"
                      stroke={healthData.score >= 70 ? '#16a34a' : healthData.score >= 40 ? '#d97706' : '#dc2626'}
                      strokeDasharray={`${healthData.score} ${100 - healthData.score}`} />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-3xl font-bold ${healthData.score >= 70 ? 'text-green-600' : healthData.score >= 40 ? 'text-amber-600' : 'text-red-600'}`}>{healthData.score}</span>
                    <span className="text-xs text-gray-500">/100</span>
                  </div>
                </div>
                <p className={`text-sm font-semibold ${healthData.score >= 70 ? 'text-green-600' : healthData.score >= 40 ? 'text-amber-600' : 'text-red-600'}`}>{healthData.score >= 70 ? 'Healthy' : healthData.score >= 40 ? 'Needs Attention' : 'At Risk'}</p>
                <button onClick={fetchHealth} className="mt-3 text-xs text-navy-600 hover:underline">Refresh Score</button>
              </div>
              <div className="md:col-span-2 space-y-4">
                {healthData.factors.length > 0 && (
                  <div className="bg-white rounded-xl shadow-card p-5">
                    <h3 className="text-sm font-semibold text-green-700 mb-3">✓ Positive Factors</h3>
                    <ul className="space-y-1">{healthData.factors.map((f, i) => <li key={i} className="text-xs text-gray-700 flex items-start gap-2"><span className="text-green-500 mt-0.5">•</span>{f}</li>)}</ul>
                  </div>
                )}
                {healthData.risks.length > 0 && (
                  <div className="bg-white rounded-xl shadow-card p-5">
                    <h3 className="text-sm font-semibold text-red-700 mb-3">⚠ Risk Factors</h3>
                    <ul className="space-y-1">{healthData.risks.map((r, i) => <li key={i} className="text-xs text-gray-700 flex items-start gap-2"><span className="text-red-500 mt-0.5">•</span>{r}</li>)}</ul>
                  </div>
                )}
                {healthData.recommendations.length > 0 && (
                  <div className="bg-white rounded-xl shadow-card p-5">
                    <h3 className="text-sm font-semibold text-navy-700 mb-3">→ Recommendations</h3>
                    <ul className="space-y-1">{healthData.recommendations.map((r, i) => <li key={i} className="text-xs text-gray-700 flex items-start gap-2"><span className="text-navy-500 mt-0.5">{i + 1}.</span>{r}</li>)}</ul>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-card p-12 text-center text-gray-400"><p className="text-sm">Failed to load health score.</p></div>
          )}
        </div>
      )}

      {/* Court Deadline Calculator Tab */}
      {activeTab === 'court-calc' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-card p-6">
            <h3 className="text-base font-semibold text-navy-800 mb-4">Court Deadline Calculator</h3>
            <p className="text-xs text-gray-500 mb-4">Enter a triggering event and jurisdiction to auto-calculate all related court deadlines with rule references.</p>
            <div className="grid md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Event Type</label>
                <select value={courtForm.eventType} onChange={(e) => setCourtForm({ ...courtForm, eventType: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                  {['Filing', 'Service', 'Hearing', 'Judgment', 'Appeal Filed', 'Discovery Request', 'Complaint Filed'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Event Date *</label>
                <input type="date" value={courtForm.eventDate} onChange={(e) => setCourtForm({ ...courtForm, eventDate: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Jurisdiction *</label>
                <input value={courtForm.jurisdiction} onChange={(e) => setCourtForm({ ...courtForm, jurisdiction: e.target.value })} placeholder="e.g., Delhi High Court, New York Federal" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Court Type</label>
                <select value={courtForm.courtType} onChange={(e) => setCourtForm({ ...courtForm, courtType: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                  {['Civil Court', 'Criminal Court', 'High Court', 'Supreme Court', 'Commercial Court', 'Family Court', 'Tribunal'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <button onClick={calculateCourtDeadlines} disabled={!courtForm.eventDate || !courtForm.jurisdiction || calculatingDeadlines}
              className="flex items-center gap-2 px-5 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
              {calculatingDeadlines ? 'Calculating...' : '⚖ Calculate Deadlines'}
            </button>
          </div>

          {courtDeadlines.length > 0 && (
            <div className="bg-white rounded-xl shadow-card overflow-hidden">
              <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-navy-800">{courtDeadlines.length} Calculated Deadlines</h3>
                <button onClick={addAllCourtDeadlines} disabled={addingCourtDeadlines} className="px-4 py-1.5 bg-green-600 text-white rounded-lg text-xs font-semibold hover:bg-green-700 disabled:opacity-50">
                  {addingCourtDeadlines ? 'Adding...' : '+ Add All to Matter'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50"><tr>{['Deadline', 'Date', 'Days', 'Type', 'Rule', 'Mandatory'].map((h) => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-gray-50">
                    {courtDeadlines.map((d, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-xs font-medium text-navy-800">{d.title}</td>
                        <td className="px-4 py-3 text-xs text-gray-700">{d.date}</td>
                        <td className="px-4 py-3 text-xs text-gray-600">+{d.daysFromEvent}d</td>
                        <td className="px-4 py-3 text-xs text-gray-600">{d.type}</td>
                        <td className="px-4 py-3 text-xs text-gray-500 max-w-xs">{d.rule}</td>
                        <td className="px-4 py-3">{d.mandatory ? <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">Mandatory</span> : <span className="text-xs text-gray-400">Optional</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Deadline Modal */}
      {showAddDeadline && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-navy-800">Add Deadline</h2>
              <button onClick={() => setShowAddDeadline(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleAddDeadline} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Title *</label>
                <input type="text" value={deadlineForm.title} onChange={(e) => setDeadlineForm(p => ({...p, title: e.target.value}))} required className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" placeholder="e.g., File Answer to Complaint" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                <textarea value={deadlineForm.description} onChange={(e) => setDeadlineForm(p => ({...p, description: e.target.value}))} rows={2} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none" placeholder="Optional details..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Due Date *</label>
                  <input type="date" value={deadlineForm.dueDate} onChange={(e) => setDeadlineForm(p => ({...p, dueDate: e.target.value}))} required className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Priority</label>
                  <select value={deadlineForm.priority} onChange={(e) => setDeadlineForm(p => ({...p, priority: e.target.value}))} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white">
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>
              {matter.deadlines.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Depends On (optional)</label>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {matter.deadlines.map((d) => (
                      <label key={d.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={deadlineForm.dependsOn.includes(d.id)} onChange={(e) => {
                          if (e.target.checked) {
                            setDeadlineForm(p => ({...p, dependsOn: [...p.dependsOn, d.id]}));
                          } else {
                            setDeadlineForm(p => ({...p, dependsOn: p.dependsOn.filter(id => id !== d.id)}));
                          }
                        }} className="rounded" />
                        <span className="text-gray-700 truncate">{d.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAddDeadline(false)} className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={addingDeadline} className="flex-1 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
                  {addingDeadline ? 'Adding...' : 'Add Deadline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
