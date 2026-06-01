'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDateShort, getStatusColor, truncateText } from '@/lib/utils';

interface Matter {
  id: string;
  title: string;
  clientName: string;
}

interface ActivityCapture {
  id: string;
  sourcePlatform: string;
  sourceApp?: string | null;
  sourceDevice?: string | null;
  sourceLabel?: string | null;
  workType: string;
  title: string;
  description: string;
  narrative?: string | null;
  subject?: string | null;
  participantName?: string | null;
  participantEmail?: string | null;
  durationMinutes: number;
  matterId?: string | null;
  confidence: number;
  matchReason?: string | null;
  status: 'PENDING' | 'MATCHED' | 'APPROVED' | 'DISMISSED';
  createdAt: string;
  matter?: { id: string; title: string; clientName: string } | null;
  timeEntry?: { id: string; hours: number; narrative?: string | null; date: string } | null;
}

const SOURCE_OPTIONS = ['MANUAL', 'WORD', 'OUTLOOK', 'GMAIL', 'CHROME', 'SAFARI', 'EDGE', 'TEAMS', 'ZOOM', 'PHONE'];
const WORK_TYPE_OPTIONS = ['DRAFTING', 'REVIEWING', 'COMMUNICATING', 'RESEARCHING', 'MEETING', 'CALL', 'OTHER'];

function confidenceLabel(value: number): string {
  if (value >= 0.85) return 'High confidence';
  if (value >= 0.6) return 'Likely match';
  if (value >= 0.3) return 'Possible match';
  return 'Needs review';
}

function confidenceBar(value: number): string {
  if (value >= 0.85) return 'bg-green-500';
  if (value >= 0.6) return 'bg-amber-500';
  return 'bg-red-500';
}

export default function ActivityInboxPage() {
  const [activities, setActivities] = useState<ActivityCapture[]>([]);
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [ingest, setIngest] = useState({
    sourcePlatform: 'MANUAL',
    sourceApp: '',
    sourceLabel: '',
    title: '',
    description: '',
    durationMinutes: '30',
    workType: 'OTHER',
    participantName: '',
    participantEmail: '',
    matterId: '',
  });

  useEffect(() => {
    async function load() {
      try {
        const [activitiesRes, mattersRes] = await Promise.all([fetch('/api/activity'), fetch('/api/matters')]);
        if (activitiesRes.ok) {
          const data = await activitiesRes.json();
          setActivities(data.activities || []);
        }
        if (mattersRes.ok) {
          const data = await mattersRes.json();
          setMatters(data.matters || []);
        }
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const stats = useMemo(() => {
    const pending = activities.filter((item) => item.status === 'PENDING').length;
    const matched = activities.filter((item) => item.status === 'MATCHED').length;
    const approved = activities.filter((item) => item.status === 'APPROVED').length;
    const hours = activities.reduce((sum, item) => sum + item.durationMinutes / 60, 0);
    return { pending, matched, approved, hours };
  }, [activities]);

  async function refresh() {
    const res = await fetch('/api/activity');
    if (res.ok) {
      const data = await res.json();
      setActivities(data.activities || []);
    }
  }

  async function ingestActivity(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourcePlatform: ingest.sourcePlatform,
          sourceApp: ingest.sourceApp,
          sourceLabel: ingest.sourceLabel,
          title: ingest.title,
          description: ingest.description,
          durationMinutes: Number(ingest.durationMinutes) || 30,
          workType: ingest.workType,
          participantName: ingest.participantName,
          participantEmail: ingest.participantEmail,
          matterId: ingest.matterId || null,
        }),
      });

      if (res.ok) {
        await refresh();
        setIngest({ sourcePlatform: 'MANUAL', sourceApp: '', sourceLabel: '', title: '', description: '', durationMinutes: '30', workType: 'OTHER', participantName: '', participantEmail: '', matterId: '' });
      }
    } finally {
      setSaving(false);
    }
  }

  async function approveActivity(id: string) {
    setApprovingId(id);
    try {
      const res = await fetch(`/api/activity/${id}/approve`, { method: 'POST' });
      if (res.ok) await refresh();
    } finally {
      setApprovingId(null);
    }
  }

  async function dismissActivity(id: string) {
    setDismissingId(id);
    try {
      const res = await fetch(`/api/activity/${id}`, { method: 'DELETE' });
      if (res.ok) await refresh();
    } finally {
      setDismissingId(null);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-gray-500">Loading activity inbox...</div>;
  }

  const pendingActivities = activities.filter((item) => item.status !== 'APPROVED' && item.status !== 'DISMISSED');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Activity Inbox</h1>
        <p className="text-sm text-gray-500 mt-1">Capture work from email, documents, calls, and browser activity, then approve it into billing.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pending', value: pendingActivities.length },
          { label: 'Matched', value: stats.matched },
          { label: 'Approved', value: stats.approved },
          { label: 'Captured Hours', value: `${stats.hours.toFixed(1)} hrs` },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
            <p className="text-2xl font-bold mt-1 text-navy-800">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">Simulate a Captured Activity</h2>
          <form onSubmit={ingestActivity} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Source</label>
                <select value={ingest.sourcePlatform} onChange={(e) => setIngest((p) => ({ ...p, sourcePlatform: e.target.value }))} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white">
                  {SOURCE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Work Type</label>
                <select value={ingest.workType} onChange={(e) => setIngest((p) => ({ ...p, workType: e.target.value }))} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white">
                  {WORK_TYPE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Matter</label>
              <select value={ingest.matterId} onChange={(e) => setIngest((p) => ({ ...p, matterId: e.target.value }))} className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white">
                <option value="">Auto-match only</option>
                {matters.map((matter) => <option key={matter.id} value={matter.id}>{matter.title}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input value={ingest.sourceApp} onChange={(e) => setIngest((p) => ({ ...p, sourceApp: e.target.value }))} placeholder="App name" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
              <input value={ingest.sourceLabel} onChange={(e) => setIngest((p) => ({ ...p, sourceLabel: e.target.value }))} placeholder="Window / subject" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input value={ingest.participantName} onChange={(e) => setIngest((p) => ({ ...p, participantName: e.target.value }))} placeholder="Participant name" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
              <input value={ingest.participantEmail} onChange={(e) => setIngest((p) => ({ ...p, participantEmail: e.target.value }))} placeholder="Participant email" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
            </div>

            <input value={ingest.title} onChange={(e) => setIngest((p) => ({ ...p, title: e.target.value }))} placeholder="Short title" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
            <textarea value={ingest.description} onChange={(e) => setIngest((p) => ({ ...p, description: e.target.value }))} rows={4} placeholder="Describe the captured activity" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm resize-none" />

            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="1" value={ingest.durationMinutes} onChange={(e) => setIngest((p) => ({ ...p, durationMinutes: e.target.value }))} placeholder="Minutes" className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm" />
              <button type="submit" disabled={saving} className="w-full py-2.5 rounded-lg bg-navy-800 text-white text-sm font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Capture Activity'}</button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {pendingActivities.length === 0 ? (
            <div className="bg-white rounded-xl p-6 shadow-card text-sm text-gray-500">No pending activity. Capture a sample above or wait for your desktop agent to send events.</div>
          ) : pendingActivities.map((activity) => (
            <div key={activity.id} className="bg-white rounded-xl shadow-card p-5 space-y-4">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold border ${getStatusColor(activity.status)}`}>{activity.status}</span>
                    <span className="px-2 py-1 rounded-full text-xs font-semibold border border-gray-200 text-gray-700 bg-gray-50">{activity.sourcePlatform}</span>
                    <span className="px-2 py-1 rounded-full text-xs font-semibold border border-gray-200 text-gray-700 bg-gray-50">{activity.workType}</span>
                  </div>
                  <h3 className="text-base font-semibold text-navy-800">{activity.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">{truncateText(activity.description, 220)}</p>
                </div>
                <div className="min-w-[220px] space-y-2">
                  <div>
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                      <span>{confidenceLabel(activity.confidence)}</span>
                      <span>{Math.round(activity.confidence * 100)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className={`h-full ${confidenceBar(activity.confidence)}`} style={{ width: `${Math.max(4, Math.round(activity.confidence * 100))}%` }} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">{activity.matchReason || 'Awaiting match reasoning.'}</p>
                </div>
              </div>

              <div className="grid md:grid-cols-3 gap-3 text-sm">
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Matter</p>
                  <p className="font-semibold text-gray-800">{activity.matter?.title || 'Unmatched'}</p>
                  <p className="text-xs text-gray-500 mt-1">{activity.matter?.clientName || 'No client linked'}</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">People</p>
                  <p className="font-semibold text-gray-800">{activity.participantName || 'Unknown'}</p>
                  <p className="text-xs text-gray-500 mt-1">{activity.participantEmail || 'No email captured'}</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs text-gray-500">Duration</p>
                  <p className="font-semibold text-gray-800">{(activity.durationMinutes / 60).toFixed(1)} hrs</p>
                  <p className="text-xs text-gray-500 mt-1">Captured {formatDateShort(activity.createdAt)}</p>
                </div>
              </div>

              {activity.timeEntry && (
                <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">
                  Approved into billing as {activity.timeEntry.hours.toFixed(1)} hrs on {formatDateShort(activity.timeEntry.date)}.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button onClick={() => approveActivity(activity.id)} disabled={approvingId === activity.id || !activity.matterId} className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold disabled:opacity-50">
                  {approvingId === activity.id ? 'Approving...' : 'Approve into Billing'}
                </button>
                <button onClick={() => dismissActivity(activity.id)} disabled={dismissingId === activity.id} className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-semibold disabled:opacity-50">
                  {dismissingId === activity.id ? 'Dismissing...' : 'Dismiss'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
