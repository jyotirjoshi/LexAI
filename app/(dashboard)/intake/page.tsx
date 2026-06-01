'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { formatDate } from '@/lib/utils';

interface Intake {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  matterType: string;
  description: string;
  urgency: string;
  status: string;
  source?: string;
  aiScore?: number;
  aiNotes?: string;
  createdAt: string;
}

const STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'CLOSED'];
const MATTER_TYPES = ['LITIGATION', 'CORPORATE', 'EMPLOYMENT', 'REAL_ESTATE', 'MERGERS_ACQUISITIONS', 'INTELLECTUAL_PROPERTY', 'FAMILY_LAW', 'CRIMINAL', 'IMMIGRATION', 'TAX', 'OTHER'];
const SOURCES = ['Referral', 'Website', 'Google', 'Bar Association', 'Walk-in', 'Social Media', 'Other'];

const STATUS_STYLES: Record<string, string> = {
  NEW: 'bg-blue-100 text-blue-700',
  CONTACTED: 'bg-yellow-100 text-yellow-700',
  QUALIFIED: 'bg-green-100 text-green-700',
  CONVERTED: 'bg-navy-100 text-navy-700',
  CLOSED: 'bg-gray-100 text-gray-500',
};

const URGENCY_STYLES: Record<string, string> = {
  LOW: 'bg-gray-100 text-gray-500',
  NORMAL: 'bg-blue-100 text-blue-600',
  HIGH: 'bg-amber-100 text-amber-700',
  URGENT: 'bg-red-100 text-red-700',
};

export default function IntakePage() {
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [qualifying, setQualifying] = useState<string | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  const [selected, setSelected] = useState<Intake | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', matterType: MATTER_TYPES[0], description: '', source: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/intake').then((r) => r.json()).then((d) => { setIntakes(d.intakes || []); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  async function handleCreate() {
    if (!form.firstName || !form.email || !form.description) return;
    setSaving(true);
    const res = await fetch('/api/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) {
      const data = await res.json();
      setIntakes((prev) => [data.intake, ...prev]);
      setShowModal(false);
      setForm({ firstName: '', lastName: '', email: '', phone: '', matterType: MATTER_TYPES[0], description: '', source: '' });
    }
    setSaving(false);
  }

  async function handleQualify(id: string) {
    setQualifying(id);
    const res = await fetch(`/api/intake/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'qualify' }) });
    if (res.ok) {
      const data = await res.json();
      setIntakes((prev) => prev.map((i) => i.id === id ? { ...i, ...data.intake } : i));
      if (selected?.id === id) setSelected((s) => s ? { ...s, ...data.intake } : s);
    }
    setQualifying(null);
  }

  async function handleConvert(id: string) {
    setConverting(id);
    const res = await fetch(`/api/intake/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'convert' }) });
    if (res.ok) {
      setIntakes((prev) => prev.map((i) => i.id === id ? { ...i, status: 'CONVERTED' } : i));
      if (selected?.id === id) setSelected((s) => s ? { ...s, status: 'CONVERTED' } : s);
    }
    setConverting(null);
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/intake/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    setIntakes((prev) => prev.map((i) => i.id === id ? { ...i, status } : i));
    if (selected?.id === id) setSelected((s) => s ? { ...s, status } : s);
  }

  const stats = { total: intakes.length, qualified: intakes.filter((i) => i.status === 'QUALIFIED' || i.status === 'CONVERTED').length, converted: intakes.filter((i) => i.status === 'CONVERTED').length, pending: intakes.filter((i) => i.status === 'NEW' || i.status === 'CONTACTED').length };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Client Intake CRM</h1>
          <p className="text-gray-500 text-sm mt-1">Qualify, track, and convert potential clients</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          New Intake
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total Leads', value: stats.total, color: 'text-navy-800' },
          { label: 'Pending', value: stats.pending, color: 'text-amber-600' },
          { label: 'Qualified', value: stats.qualified, color: 'text-green-600' },
          { label: 'Conversion Rate', value: stats.total > 0 ? `${Math.round((stats.converted / stats.total) * 100)}%` : '0%', color: 'text-blue-600' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl shadow-card p-5">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-6">
        {/* Intake List */}
        <div className="flex-1 space-y-3">
          {loading ? (
            [...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse h-24"></div>)
          ) : intakes.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl shadow-card text-gray-400">
              <p className="text-sm">No intakes yet — click &quot;New Intake&quot; to get started</p>
            </div>
          ) : (
            intakes.map((intake) => (
              <div key={intake.id} onClick={() => setSelected(intake)}
                className={`bg-white rounded-xl shadow-card p-5 cursor-pointer transition-all border-2 ${selected?.id === intake.id ? 'border-navy-800' : 'border-transparent hover:border-gray-200'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-navy-800">{intake.firstName} {intake.lastName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[intake.status] || 'bg-gray-100 text-gray-500'}`}>{intake.status}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${URGENCY_STYLES[intake.urgency] || ''}`}>{intake.urgency}</span>
                    </div>
                    <p className="text-xs text-gray-500">{intake.matterType.replace(/_/g, ' ')} · {intake.email}</p>
                    <p className="text-xs text-gray-400 mt-1 line-clamp-1">{intake.description}</p>
                  </div>
                  <div className="text-right shrink-0">
                    {intake.aiScore !== null && intake.aiScore !== undefined && (
                      <div className={`text-lg font-bold ${intake.aiScore >= 70 ? 'text-green-600' : intake.aiScore >= 40 ? 'text-amber-600' : 'text-gray-400'}`}>{intake.aiScore}<span className="text-xs font-normal text-gray-400">/100</span></div>
                    )}
                    <p className="text-xs text-gray-400">{formatDate(intake.createdAt, { month: 'short', day: 'numeric' })}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Detail Panel */}
        {selected && (
          <div className="w-80 shrink-0 space-y-4">
            <div className="bg-white rounded-xl shadow-card p-5">
              <h3 className="text-base font-semibold text-navy-800 mb-3">{selected.firstName} {selected.lastName}</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Email</span><span className="text-gray-800">{selected.email}</span></div>
                {selected.phone && <div className="flex justify-between"><span className="text-gray-500">Phone</span><span>{selected.phone}</span></div>}
                <div className="flex justify-between"><span className="text-gray-500">Matter Type</span><span className="text-gray-800">{selected.matterType.replace(/_/g, ' ')}</span></div>
                {selected.source && <div className="flex justify-between"><span className="text-gray-500">Source</span><span>{selected.source}</span></div>}
                <div className="flex justify-between"><span className="text-gray-500">Received</span><span>{formatDate(selected.createdAt)}</span></div>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Status</label>
                <select value={selected.status} onChange={(e) => updateStatus(selected.id, e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>

              <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                <p className="text-xs font-medium text-gray-600 mb-2">Description</p>
                <p className="text-xs text-gray-600 leading-relaxed">{selected.description}</p>
              </div>
            </div>

            {/* AI Score */}
            <div className="bg-white rounded-xl shadow-card p-5">
              <h3 className="text-sm font-semibold text-navy-800 mb-3">AI Qualification</h3>
              {selected.aiScore !== null && selected.aiScore !== undefined ? (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex-1 bg-gray-100 rounded-full h-3">
                      <div className={`h-3 rounded-full ${selected.aiScore >= 70 ? 'bg-green-500' : selected.aiScore >= 40 ? 'bg-amber-500' : 'bg-red-400'}`} style={{ width: `${selected.aiScore}%` }}></div>
                    </div>
                    <span className={`text-lg font-bold ${selected.aiScore >= 70 ? 'text-green-600' : selected.aiScore >= 40 ? 'text-amber-600' : 'text-red-500'}`}>{selected.aiScore}/100</span>
                  </div>
                  {selected.aiNotes && <p className="text-xs text-gray-600 leading-relaxed">{selected.aiNotes}</p>}
                </>
              ) : (
                <p className="text-xs text-gray-400 mb-3">Not yet qualified by AI</p>
              )}
              <button onClick={() => handleQualify(selected.id)} disabled={qualifying === selected.id}
                className="w-full mt-2 py-2 border border-navy-800 text-navy-800 rounded-lg text-xs font-semibold hover:bg-navy-50 transition-colors disabled:opacity-50">
                {qualifying === selected.id ? 'Qualifying...' : '✦ Re-qualify with AI'}
              </button>
            </div>

            {selected.status !== 'CONVERTED' && selected.status !== 'CLOSED' && (
              <div className="space-y-2">
                <Link href={`/intake/${selected.id}/kyc`} className="block w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                  Run KYC / AML Check
                </Link>
                <button onClick={() => handleConvert(selected.id)} disabled={converting === selected.id}
                  className="w-full py-2.5 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors disabled:opacity-50">
                  {converting === selected.id ? 'Converting...' : '→ Convert to Matter & Client'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* New Intake Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-navy-800">New Client Intake</h2>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">First Name *</label>
                  <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Last Name</label>
                  <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Email *</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Source</label>
                  <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                    <option value="">Select source</option>
                    {SOURCES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Matter Type *</label>
                  <select value={form.matterType} onChange={(e) => setForm({ ...form, matterType: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                    {MATTER_TYPES.map((t) => <option key={t}>{t.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Description *</label>
                  <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} placeholder="Describe the client's legal issue or need..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none" />
                </div>
              </div>
              <p className="text-xs text-gray-400">AI will automatically qualify this intake and assign a score.</p>
            </div>
            <div className="p-6 border-t border-gray-100 flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              <button onClick={handleCreate} disabled={!form.firstName || !form.email || !form.description || saving}
                className="px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50">
                {saving ? 'Saving...' : 'Submit Intake'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
