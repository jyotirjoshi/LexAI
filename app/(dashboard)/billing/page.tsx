'use client';

import { useState, useEffect } from 'react';
import { formatDateShort, formatCurrency } from '@/lib/utils';

interface Matter {
  id: string;
  title: string;
  clientName: string;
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
  matter?: { title: string };
}

export default function BillingPage() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generatingNarrative, setGeneratingNarrative] = useState(false);
  const [formData, setFormData] = useState({
    matterId: '',
    description: '',
    hours: '',
    rate: '350',
    billable: true,
    date: new Date().toISOString().split('T')[0],
  });
  const [narrative, setNarrative] = useState('');
  const [activeTab, setActiveTab] = useState<'log' | 'entries' | 'review' | 'invoice'>('log');
  const [reviewResult, setReviewResult] = useState<{ entries: { id: string; risk: string; issue?: string; suggestion?: string }[]; totalWriteOffRisk: number; summary: string } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({ matterId: '', taxRate: '0', dueDate: '' });
  const [selectedEntries, setSelectedEntries] = useState<string[]>([]);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [invoiceCreated, setInvoiceCreated] = useState<{ invoiceNo: string; amount: number } | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [entriesRes, mattersRes] = await Promise.all([
          fetch('/api/billing'),
          fetch('/api/matters'),
        ]);
        if (entriesRes.ok) {
          const data = await entriesRes.json();
          setEntries(data.entries || []);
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

  async function handleReview() {
    setReviewing(true);
    const res = await fetch('/api/billing/review', { method: 'POST' });
    if (res.ok) { const data = await res.json(); setReviewResult(data.result); }
    setReviewing(false);
  }

  async function handleCreateInvoice() {
    if (!invoiceForm.matterId || selectedEntries.length === 0) return;
    setCreatingInvoice(true);
    const res = await fetch('/api/billing/invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matterId: invoiceForm.matterId, entryIds: selectedEntries, taxRate: parseFloat(invoiceForm.taxRate), dueDate: invoiceForm.dueDate }),
    });
    if (res.ok) {
      const data = await res.json();
      setInvoiceCreated({ invoiceNo: data.invoice.invoiceNo, amount: data.invoice.amount });
      setEntries((prev) => prev.map((e) => selectedEntries.includes(e.id) ? { ...e, billed: true } : e));
    }
    setCreatingInvoice(false);
  }

  async function handleLedesExport(matterId: string) {
    window.open(`/api/billing/ledes?matterId=${matterId}`, '_blank');
  }

  async function handleGenerateNarrative() {
    if (!formData.description.trim() || generatingNarrative) return;
    setGeneratingNarrative(true);
    try {
      const matter = matters.find((m) => m.id === formData.matterId);
      const res = await fetch('/api/billing/narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: formData.description,
          matter: matter?.title || 'General',
          hours: parseFloat(formData.hours) || 1,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNarrative(data.narrative);
      }
    } catch {
      console.error('Failed to generate narrative');
    } finally {
      setGeneratingNarrative(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.matterId || !formData.hours || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          hours: parseFloat(formData.hours),
          rate: parseFloat(formData.rate),
          narrative: narrative || formData.description,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEntries((prev) => [data.entry, ...prev]);
        setFormData({
          matterId: '',
          description: '',
          hours: '',
          rate: '350',
          billable: true,
          date: new Date().toISOString().split('T')[0],
        });
        setNarrative('');
        setActiveTab('entries');
      }
    } catch {
      console.error('Failed to log time');
    } finally {
      setSubmitting(false);
    }
  }

  // Stats
  const totalHours = entries.reduce((s, e) => s + e.hours, 0);
  const billableHours = entries.filter(e => e.billable).reduce((s, e) => s + (e.billableHours || e.hours), 0);
  const billedAmount = entries.filter(e => e.billed && e.billable).reduce((s, e) => s + (e.billableHours || e.hours) * (e.rate || 350), 0);
  const unbilledAmount = entries.filter(e => !e.billed && e.billable).reduce((s, e) => s + (e.billableHours || e.hours) * (e.rate || 350), 0);

  // Write-off risk: entries with short/vague descriptions
  const vagueEntries = entries.filter(e => e.description.split(' ').length < 4 && !e.narrative);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Billing & Time Capture</h1>
        <p className="text-gray-500 text-sm mt-1">Log time and generate professional billing narratives</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Hours', value: `${totalHours.toFixed(1)} hrs`, color: 'text-navy-800' },
          { label: 'Billable Hours', value: `${billableHours.toFixed(1)} hrs`, color: 'text-blue-600' },
          { label: 'Unbilled', value: formatCurrency(unbilledAmount), color: 'text-amber-600' },
          { label: 'Billed (MTD)', value: formatCurrency(billedAmount), color: 'text-green-600' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl p-5 shadow-card">
            <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
            <p className={`text-2xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Write-off Risk Alert */}
      {vagueEntries.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-amber-800">Write-off Risk Detected</p>
            <p className="text-sm text-amber-700">{vagueEntries.length} time entr{vagueEntries.length === 1 ? 'y has' : 'ies have'} vague descriptions that may lead to billing disputes. Use &quot;Generate Narrative&quot; to improve them.</p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Time Logger Form */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-5">Log Time</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Matter *</label>
              <select
                value={formData.matterId}
                onChange={(e) => setFormData((p) => ({ ...p, matterId: e.target.value }))}
                required
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
              >
                <option value="">Select matter...</option>
                {matters.map((m) => (
                  <option key={m.id} value={m.id}>{m.title}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Description *</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                required
                rows={3}
                placeholder="What did you work on?"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
              />
            </div>

            {/* AI Narrative Generator */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-gray-700">Billing Narrative</label>
                <button
                  type="button"
                  onClick={handleGenerateNarrative}
                  disabled={!formData.description.trim() || generatingNarrative}
                  className="text-xs text-navy-600 hover:text-navy-800 font-medium flex items-center gap-1 disabled:opacity-50"
                >
                  {generatingNarrative ? (
                    <>
                      <svg className="w-3 h-3 spinner" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Generating...
                    </>
                  ) : (
                    <>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      AI Generate
                    </>
                  )}
                </button>
              </div>
              <textarea
                value={narrative}
                onChange={(e) => setNarrative(e.target.value)}
                rows={3}
                placeholder="Click 'AI Generate' to create a professional billing narrative, or write your own"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Hours *</label>
                <input
                  type="number"
                  value={formData.hours}
                  onChange={(e) => setFormData((p) => ({ ...p, hours: e.target.value }))}
                  required
                  min="0.1"
                  step="0.1"
                  max="24"
                  placeholder="0.0"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Rate ($/hr)</label>
                <input
                  type="number"
                  value={formData.rate}
                  onChange={(e) => setFormData((p) => ({ ...p, rate: e.target.value }))}
                  min="0"
                  step="10"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>
            </div>

            {/* Amount preview */}
            {formData.hours && formData.billable && (
              <div className="p-3 bg-green-50 rounded-lg border border-green-100 text-sm flex justify-between">
                <span className="text-green-700">Billable amount</span>
                <span className="font-semibold text-green-800">
                  {formatCurrency(parseFloat(formData.hours || '0') * parseFloat(formData.rate || '350'))}
                </span>
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.billable}
                onChange={(e) => setFormData((p) => ({ ...p, billable: e.target.checked }))}
                className="w-4 h-4 rounded text-navy-800"
              />
              <span className="text-sm text-gray-700">Billable time</span>
            </label>

            <button
              type="submit"
              disabled={submitting || !formData.matterId}
              className="w-full py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Saving...
                </>
              ) : (
                'Log Time Entry'
              )}
            </button>
          </form>
        </div>

        {/* Time Entries Table */}
        <div className="lg:col-span-3 bg-white rounded-xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-semibold text-navy-800">Time Entries</h2>
            <div className="flex gap-2">
              <button onClick={() => setActiveTab('log')} className={`text-xs px-3 py-1.5 rounded-lg font-medium ${activeTab === 'log' ? 'bg-navy-800 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>All Entries</button>
              <button onClick={() => setActiveTab('entries')} className={`text-xs px-3 py-1.5 rounded-lg font-medium ${activeTab === 'entries' ? 'bg-navy-800 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>Unbilled</button>
              <button onClick={() => { setActiveTab('review'); handleReview(); }} className={`text-xs px-3 py-1.5 rounded-lg font-medium ${activeTab === 'review' ? 'bg-red-600 text-white' : 'text-red-600 border border-red-200 hover:bg-red-50'}`}>⚡ Pre-Bill Review</button>
              <button onClick={() => setActiveTab('invoice')} className={`text-xs px-3 py-1.5 rounded-lg font-medium ${activeTab === 'invoice' ? 'bg-green-600 text-white' : 'text-green-700 border border-green-200 hover:bg-green-50'}`}>Generate Invoice</button>
            </div>
          </div>

          {loading ? (
            <div className="p-5 space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 bg-gray-100 rounded animate-pulse"></div>
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm">No time entries yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Date</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Narrative</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Matter</th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Hrs</th>
                    <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Amount</th>
                    <th className="text-center py-3 px-4 text-xs font-semibold text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {entries
                    .filter(e => activeTab === 'log' ? true : !e.billed)
                    .map((entry) => {
                      const isVague = entry.description.split(' ').length < 4 && !entry.narrative;
                      return (
                        <tr key={entry.id} className={`border-b border-gray-50 ${isVague ? 'bg-amber-50/40' : 'hover:bg-gray-50'} transition-colors`}>
                          <td className="py-3.5 px-4 text-gray-500 whitespace-nowrap text-xs">{formatDateShort(entry.date)}</td>
                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="text-sm text-gray-700 line-clamp-2 leading-relaxed">{entry.narrative || entry.description}</p>
                            {isVague && (
                              <span className="text-xs text-amber-600 flex items-center gap-1 mt-0.5">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                Write-off risk
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-gray-500 text-xs truncate max-w-[120px]">{entry.matter?.title}</td>
                          <td className="py-3.5 px-4 text-right font-medium text-gray-700">{entry.hours.toFixed(1)}</td>
                          <td className="py-3.5 px-4 text-right font-medium text-navy-800">
                            {entry.billable ? formatCurrency((entry.billableHours || entry.hours) * (entry.rate || 350)) : <span className="text-gray-400">N/B</span>}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {entry.billed ? (
                              <span className="badge border text-green-700 bg-green-50 border-green-200 text-xs">Billed</span>
                            ) : entry.billable ? (
                              <span className="badge border text-amber-700 bg-amber-50 border-amber-200 text-xs">Unbilled</span>
                            ) : (
                              <span className="badge border text-gray-500 bg-gray-50 border-gray-200 text-xs">N/B</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Pre-Bill Review Panel */}
      {activeTab === 'review' && (
        <div className="bg-white rounded-xl shadow-card overflow-hidden">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-base font-semibold text-navy-800">Pre-Bill Write-off Risk Review</h3>
            {reviewResult && <span className="text-sm text-red-600 font-semibold">Write-off Risk: {formatCurrency(reviewResult.totalWriteOffRisk)}</span>}
          </div>
          {reviewing ? (
            <div className="p-12 text-center text-gray-400">
              <svg className="w-8 h-8 spinner mx-auto mb-3 text-navy-600" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              <p className="text-sm">AI reviewing your unbilled entries...</p>
            </div>
          ) : reviewResult ? (
            <div className="p-5 space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">{reviewResult.summary}</div>
              <div className="space-y-2">
                {reviewResult.entries.filter((e) => e.risk !== 'LOW').map((e) => {
                  const entry = entries.find((en) => en.id === e.id);
                  return (
                    <div key={e.id} className={`p-4 rounded-lg border ${e.risk === 'HIGH' ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium text-gray-800">{entry?.narrative || entry?.description || e.id}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${e.risk === 'HIGH' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{e.risk} Risk</span>
                      </div>
                      {e.issue && <p className="text-xs text-gray-600 mb-1">Issue: {e.issue}</p>}
                      {e.suggestion && <p className="text-xs text-green-700">Suggestion: {e.suggestion}</p>}
                    </div>
                  );
                })}
                {reviewResult.entries.filter((e) => e.risk !== 'LOW').length === 0 && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">All entries look good — no significant write-off risk detected.</div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-gray-400"><p className="text-sm">Click &quot;Pre-Bill Review&quot; to analyze unbilled entries</p></div>
          )}
        </div>
      )}

      {/* Invoice Generation Panel */}
      {activeTab === 'invoice' && (
        <div className="bg-white rounded-xl shadow-card p-6">
          <h3 className="text-base font-semibold text-navy-800 mb-4">Generate Invoice</h3>
          {invoiceCreated ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg>
              </div>
              <p className="text-lg font-bold text-navy-800">Invoice Created!</p>
              <p className="text-sm text-gray-600 mt-1">{invoiceCreated.invoiceNo} · {formatCurrency(invoiceCreated.amount)}</p>
              <div className="flex justify-center gap-3 mt-4">
                <button onClick={() => { setInvoiceCreated(null); setSelectedEntries([]); }} className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600">New Invoice</button>
                {invoiceForm.matterId && <button onClick={() => handleLedesExport(invoiceForm.matterId)} className="px-4 py-2 bg-navy-800 text-white rounded-lg text-sm font-semibold">Export LEDES 1998B</button>}
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Matter *</label>
                  <select value={invoiceForm.matterId} onChange={(e) => { setInvoiceForm({ ...invoiceForm, matterId: e.target.value }); setSelectedEntries([]); }} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800">
                    <option value="">Select matter...</option>
                    {matters.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Tax Rate (%)</label>
                    <input type="number" value={invoiceForm.taxRate} onChange={(e) => setInvoiceForm({ ...invoiceForm, taxRate: e.target.value })} min="0" max="30" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Due Date</label>
                    <input type="date" value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800" />
                  </div>
                </div>
                <button onClick={handleCreateInvoice} disabled={!invoiceForm.matterId || selectedEntries.length === 0 || creatingInvoice}
                  className="w-full py-2.5 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50">
                  {creatingInvoice ? 'Creating...' : `Create Invoice (${selectedEntries.length} entries selected)`}
                </button>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-700 mb-2">Select Entries to Invoice</p>
                <div className="border border-gray-200 rounded-lg max-h-64 overflow-y-auto divide-y divide-gray-50">
                  {entries.filter((e) => e.billable && !e.billed && (!invoiceForm.matterId || e.matter?.title === matters.find((m) => m.id === invoiceForm.matterId)?.title)).map((e) => (
                    <label key={e.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" checked={selectedEntries.includes(e.id)} onChange={(ev) => setSelectedEntries(ev.target.checked ? [...selectedEntries, e.id] : selectedEntries.filter((id) => id !== e.id))} className="rounded" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-800 truncate">{e.narrative || e.description}</p>
                        <p className="text-xs text-gray-500">{e.hours}h · {formatCurrency((e.billableHours || e.hours) * (e.rate || 350))}</p>
                      </div>
                    </label>
                  ))}
                  {entries.filter((e) => e.billable && !e.billed).length === 0 && <p className="px-3 py-4 text-xs text-gray-400 text-center">No unbilled entries</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
