'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CreditCard, FileText, CheckCircle, Percent, Receipt, AlertCircle, Sparkles, ChevronDown } from 'lucide-react';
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

export default function BillingClient() {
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
  const [selectedEntries, setSelectedEntries] = useState<string[]>([]);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [invoiceCreated, setInvoiceCreated] = useState<{ invoiceNo: string; amount: number } | null>(null);

  // Invoice form state with VAT and Discount
  const [invoiceForm, setInvoiceForm] = useState({ 
    matterId: '', 
    taxRate: '20', // Default UK VAT 
    discountPercent: '0', 
    dueDate: '',
    notes: '' 
  });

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
    try {
      const res = await fetch('/api/billing/review', { method: 'POST' });
      if (res.ok) { 
        const data = await res.json(); 
        setReviewResult(data.result); 
      }
    } catch {
      console.error('Review failed');
    }
    setReviewing(false);
  }

  async function handleCreateInvoice() {
    if (!invoiceForm.matterId || selectedEntries.length === 0) return;
    setCreatingInvoice(true);
    
    // Add discount to notes
    const finalNotes = Number(invoiceForm.discountPercent) > 0 
      ? `Applied Discount: ${invoiceForm.discountPercent}%.\n${invoiceForm.notes}`
      : invoiceForm.notes;

    try {
      const res = await fetch('/api/billing/invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          matterId: invoiceForm.matterId, 
          entryIds: selectedEntries, 
          taxRate: parseFloat(invoiceForm.taxRate), 
          dueDate: invoiceForm.dueDate,
          notes: finalNotes 
        }),
      });
      if (res.ok) {
        const data = await res.json();
        // Calculate simulated discounted total for UI display
        let displayedAmount = data.invoice.amount;
        if (Number(invoiceForm.discountPercent) > 0) {
           const discountFactor = 1 - (Number(invoiceForm.discountPercent) / 100);
           displayedAmount = displayedAmount * discountFactor;
        }

        setInvoiceCreated({ invoiceNo: data.invoice.invoiceNo, amount: displayedAmount });
        setEntries((prev) => prev.map((e) => selectedEntries.includes(e.id) ? { ...e, billed: true } : e));
      }
    } catch {
      console.error('Failed to create invoice');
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

  // Write-off risk
  const vagueEntries = entries.filter(e => e.description.split(' ').length < 4 && !e.narrative);

  // Invoice calculations
  const invoiceSubtotal = entries
    .filter(e => selectedEntries.includes(e.id))
    .reduce((s, e) => s + (e.billableHours || e.hours) * (e.rate || 350), 0);
  const discountAmount = invoiceSubtotal * (Number(invoiceForm.discountPercent) / 100);
  const subtotalAfterDiscount = invoiceSubtotal - discountAmount;
  const vatAmount = subtotalAfterDiscount * (Number(invoiceForm.taxRate) / 100);
  const invoiceTotal = subtotalAfterDiscount + vatAmount;

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-lg shadow-emerald-500/20">
            <CreditCard className="w-6 h-6 text-white" />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Financials & Billing</h1>
            <p className="text-sm font-medium text-muted-foreground mt-1">Time capture, LEDES exports, and automated invoicing</p>
          </div>
        </div>
      </motion.div>

      {/* Write-off Risk Alert */}
      <AnimatePresence>
        {vagueEntries.length > 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-600 dark:text-amber-500">Write-off Risk Detected</p>
              <p className="text-sm font-medium text-amber-700 dark:text-amber-400 mt-1">{vagueEntries.length} time entr{vagueEntries.length === 1 ? 'y has' : 'ies have'} vague descriptions that may lead to billing disputes. Use "Generate Narrative" to improve them.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Board */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Hours', value: `${totalHours.toFixed(1)} hrs`, color: 'text-foreground' },
          { label: 'Billable Hours', value: `${billableHours.toFixed(1)} hrs`, color: 'text-blue-500' },
          { label: 'Unbilled (WIP)', value: formatCurrency(unbilledAmount), color: 'text-amber-500' },
          { label: 'Billed Amount', value: formatCurrency(billedAmount), color: 'text-emerald-500' },
        ].map((stat, idx) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.1 }} className="bg-card/50 backdrop-blur-md border border-border/50 rounded-3xl p-6 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{stat.label}</p>
            <p className={`text-3xl font-black mt-2 tracking-tighter ${stat.color}`}>{stat.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Time Logger Form */}
        <div className="lg:col-span-2 bg-card/50 backdrop-blur-md border border-border/50 rounded-3xl p-6 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2"><ClockIcon /> Log Time</h2>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Matter *</label>
              <select value={formData.matterId} onChange={(e) => setFormData(p => ({ ...p, matterId: e.target.value }))} required className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm">
                <option value="">Select matter...</option>
                {matters.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Date</label>
              <input type="date" value={formData.date} onChange={(e) => setFormData(p => ({ ...p, date: e.target.value }))} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Description *</label>
              <textarea value={formData.description} onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))} required rows={3} placeholder="What did you work on?" className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm resize-none" />
            </div>

            <div className="p-4 rounded-2xl bg-muted/50 border border-border/50 space-y-4">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-primary" /> AI Narrative</label>
                <button type="button" onClick={handleGenerateNarrative} disabled={!formData.description.trim() || generatingNarrative} className="text-[11px] text-primary font-bold uppercase tracking-widest hover:text-primary/80 disabled:opacity-50 transition-colors">
                  {generatingNarrative ? 'Generating...' : 'Enhance'}
                </button>
              </div>
              <textarea value={narrative} onChange={(e) => setNarrative(e.target.value)} rows={3} placeholder="Click Enhance to create a professional billing narrative..." className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm resize-none" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Hours *</label>
                <input type="number" value={formData.hours} onChange={(e) => setFormData(p => ({ ...p, hours: e.target.value }))} required min="0.1" step="0.1" max="24" placeholder="0.0" className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Rate ($/hr)</label>
                <input type="number" value={formData.rate} onChange={(e) => setFormData(p => ({ ...p, rate: e.target.value }))} min="0" step="10" className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
              </div>
            </div>

            <label className="flex items-center gap-3 p-3 border border-border/50 rounded-xl cursor-pointer hover:bg-muted/30 transition-colors">
              <input type="checkbox" checked={formData.billable} onChange={(e) => setFormData(p => ({ ...p, billable: e.target.checked }))} className="w-5 h-5 rounded-md accent-primary" />
              <span className="text-sm font-bold text-foreground">Billable time</span>
              {formData.hours && formData.billable && (
                <span className="ml-auto text-sm font-black text-primary bg-primary/10 px-2 py-1 rounded-md">
                  {formatCurrency(parseFloat(formData.hours || '0') * parseFloat(formData.rate || '350'))}
                </span>
              )}
            </label>

            <button type="submit" disabled={submitting || !formData.matterId} className="w-full py-4 bg-primary text-primary-foreground rounded-xl text-sm font-bold shadow-md hover:bg-primary/90 transition-all disabled:opacity-50">
              {submitting ? 'Saving...' : 'Log Time Entry'}
            </button>
          </form>
        </div>

        {/* Dynamic Panels */}
        <div className="lg:col-span-3 space-y-6">
          <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-2">
            {(['log', 'entries', 'review', 'invoice'] as const).map(tab => (
              <button 
                key={tab} 
                onClick={() => { setActiveTab(tab); if(tab === 'review') handleReview(); }} 
                className={`px-5 py-2.5 rounded-full text-sm font-bold transition-all whitespace-nowrap ${activeTab === tab ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-card/50 backdrop-blur-md border border-border/50 text-muted-foreground hover:bg-muted'}`}
              >
                {tab === 'log' ? 'All Entries' : tab === 'entries' ? 'Unbilled' : tab === 'review' ? '⚡ AI Review' : 'Create Invoice'}
              </button>
            ))}
          </div>

          <div className="bg-card/50 backdrop-blur-md border border-border/50 rounded-3xl shadow-sm overflow-hidden min-h-[500px]">
            {activeTab === 'log' || activeTab === 'entries' ? (
              loading ? (
                <div className="p-6 space-y-4">
                  {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" />)}
                </div>
              ) : entries.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                  <ClockIcon className="w-12 h-12 mb-4 opacity-50" />
                  <p className="font-bold">No time entries found</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 text-[10px] uppercase tracking-widest text-muted-foreground font-bold border-b border-border/50">
                      <tr>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Narrative</th>
                        <th className="px-6 py-4">Matter</th>
                        <th className="px-6 py-4 text-right">Amount</th>
                        <th className="px-6 py-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {entries.filter(e => activeTab === 'log' ? true : !e.billed).map(entry => {
                        const isVague = entry.description.split(' ').length < 4 && !entry.narrative;
                        return (
                          <tr key={entry.id} className={`hover:bg-muted/30 transition-colors ${isVague ? 'bg-amber-500/5' : ''}`}>
                            <td className="px-6 py-4 whitespace-nowrap font-medium text-muted-foreground">{formatDateShort(entry.date)}</td>
                            <td className="px-6 py-4 max-w-xs">
                              <p className="font-medium text-foreground line-clamp-2">{entry.narrative || entry.description}</p>
                              {isVague && <span className="text-[10px] uppercase tracking-widest font-bold text-amber-500 flex items-center gap-1 mt-1"><AlertCircle className="w-3 h-3" /> Risk</span>}
                            </td>
                            <td className="px-6 py-4">
                              <span className="bg-muted px-2.5 py-1 rounded-md text-xs font-bold text-muted-foreground truncate max-w-[120px] inline-block">{entry.matter?.title}</span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <p className="font-bold text-foreground">{entry.billable ? formatCurrency((entry.billableHours || entry.hours) * (entry.rate || 350)) : '—'}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">{entry.hours.toFixed(1)}h</p>
                            </td>
                            <td className="px-6 py-4 text-center">
                              <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border ${entry.billed ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : entry.billable ? 'bg-amber-500/10 border-amber-500/20 text-amber-500' : 'bg-muted border-border text-muted-foreground'}`}>
                                {entry.billed ? 'Billed' : entry.billable ? 'WIP' : 'N/A'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : activeTab === 'review' ? (
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-foreground flex items-center gap-2"><Sparkles className="text-primary w-5 h-5"/> AI Write-off Analysis</h3>
                  {reviewResult && <span className="px-4 py-1.5 rounded-full bg-destructive/10 text-destructive text-sm font-bold border border-destructive/20">Risk: {formatCurrency(reviewResult.totalWriteOffRisk)}</span>}
                </div>
                {reviewing ? (
                  <div className="py-20 text-center flex flex-col items-center">
                    <Sparkles className="w-10 h-10 text-primary animate-pulse mb-4" />
                    <p className="font-bold text-foreground">AI reviewing entries...</p>
                  </div>
                ) : reviewResult ? (
                  <div className="space-y-4">
                    <p className="p-4 rounded-xl bg-muted/50 border border-border/50 text-sm font-medium text-foreground">{reviewResult.summary}</p>
                    {reviewResult.entries.filter(e => e.risk !== 'LOW').map(e => {
                      const entry = entries.find(en => en.id === e.id);
                      const isHigh = e.risk === 'HIGH';
                      return (
                        <div key={e.id} className={`p-5 rounded-2xl border ${isHigh ? 'bg-destructive/5 border-destructive/20' : 'bg-amber-500/5 border-amber-500/20'}`}>
                          <div className="flex justify-between items-start mb-2">
                            <p className="text-sm font-bold text-foreground">{entry?.narrative || entry?.description || e.id}</p>
                            <span className={`shrink-0 text-[10px] uppercase tracking-widest font-bold px-2.5 py-1 rounded-md border ${isHigh ? 'bg-destructive/10 text-destructive border-destructive/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'}`}>{e.risk}</span>
                          </div>
                          {e.issue && <p className="text-xs font-medium text-muted-foreground mb-2 flex gap-1.5"><AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5"/> {e.issue}</p>}
                          {e.suggestion && <p className="text-xs font-bold text-primary bg-primary/5 p-2 rounded-lg">{e.suggestion}</p>}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-20 text-center text-muted-foreground font-medium">Click AI Review to analyze.</div>
                )}
              </div>
            ) : (
              // INVOICE BUILDER
              <div className="p-6">
                <h3 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2"><Receipt className="text-primary w-5 h-5"/> Draft Invoice</h3>
                {invoiceCreated ? (
                  <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center py-12">
                    <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                      <CheckCircle className="w-10 h-10 text-emerald-500" />
                    </div>
                    <h2 className="text-2xl font-black text-foreground mb-2">Invoice Generated</h2>
                    <p className="text-lg font-bold text-muted-foreground mb-8">{invoiceCreated.invoiceNo} · {formatCurrency(invoiceCreated.amount)}</p>
                    <div className="flex justify-center gap-4">
                      <button onClick={() => { setInvoiceCreated(null); setSelectedEntries([]); }} className="px-6 py-3 border border-border/50 rounded-xl text-sm font-bold text-foreground hover:bg-muted/50 transition-colors">Draft Another</button>
                      <button onClick={() => handleLedesExport(invoiceForm.matterId)} className="px-6 py-3 bg-primary text-primary-foreground rounded-xl text-sm font-bold shadow-md hover:bg-primary/90 transition-colors">Export LEDES</button>
                    </div>
                  </motion.div>
                ) : (
                  <div className="grid lg:grid-cols-2 gap-8">
                    <div className="space-y-5">
                      <div>
                        <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Select Matter *</label>
                        <div className="relative">
                          <select value={invoiceForm.matterId} onChange={(e) => { setInvoiceForm({ ...invoiceForm, matterId: e.target.value }); setSelectedEntries([]); }} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm appearance-none">
                            <option value="">Choose matter...</option>
                            {matters.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                          </select>
                          <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">VAT Rate (%)</label>
                          <div className="relative">
                            <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input type="number" value={invoiceForm.taxRate} onChange={(e) => setInvoiceForm({ ...invoiceForm, taxRate: e.target.value })} min="0" max="40" className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Discount (%)</label>
                          <div className="relative">
                            <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input type="number" value={invoiceForm.discountPercent} onChange={(e) => setInvoiceForm({ ...invoiceForm, discountPercent: e.target.value })} min="0" max="100" className="w-full pl-10 pr-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Due Date</label>
                        <input type="date" value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Internal Notes</label>
                        <textarea value={invoiceForm.notes} onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })} rows={2} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm resize-none" placeholder="Add custom notes..." />
                      </div>
                    </div>

                    <div className="flex flex-col h-full">
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 flex justify-between">
                        <span>Select Entries</span>
                        <span className="text-primary">{selectedEntries.length} chosen</span>
                      </label>
                      <div className="flex-1 border border-border/50 rounded-2xl bg-background/50 overflow-y-auto max-h-[250px] mb-4 hide-scrollbar p-2 space-y-1">
                        {entries.filter(e => e.billable && !e.billed && (!invoiceForm.matterId || e.matter?.title === matters.find(m => m.id === invoiceForm.matterId)?.title)).map(e => (
                          <label key={e.id} className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-colors ${selectedEntries.includes(e.id) ? 'bg-primary/5 border border-primary/20' : 'hover:bg-muted/50 border border-transparent'}`}>
                            <input type="checkbox" checked={selectedEntries.includes(e.id)} onChange={(ev) => setSelectedEntries(ev.target.checked ? [...selectedEntries, e.id] : selectedEntries.filter(id => id !== e.id))} className="w-4 h-4 rounded text-primary accent-primary" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-foreground truncate">{e.narrative || e.description}</p>
                              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">{e.hours}h · {formatCurrency((e.billableHours || e.hours) * (e.rate || 350))}</p>
                            </div>
                          </label>
                        ))}
                        {entries.filter((e) => e.billable && !e.billed).length === 0 && <p className="p-4 text-xs font-bold text-muted-foreground text-center">No unbilled entries for this matter.</p>}
                      </div>

                      {/* Invoice Summary */}
                      <div className="bg-muted/30 p-4 rounded-2xl border border-border/50 mb-4 space-y-2">
                        <div className="flex justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                          <span>Subtotal</span>
                          <span className="text-foreground">{formatCurrency(invoiceSubtotal)}</span>
                        </div>
                        {Number(invoiceForm.discountPercent) > 0 && (
                          <div className="flex justify-between text-xs font-bold text-amber-500 uppercase tracking-wider">
                            <span>Discount ({invoiceForm.discountPercent}%)</span>
                            <span>-{formatCurrency(discountAmount)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider pb-2 border-b border-border/50">
                          <span>VAT ({invoiceForm.taxRate}%)</span>
                          <span className="text-foreground">+{formatCurrency(vatAmount)}</span>
                        </div>
                        <div className="flex justify-between text-base font-black text-foreground pt-1">
                          <span>Total</span>
                          <span className="text-primary">{formatCurrency(invoiceTotal)}</span>
                        </div>
                      </div>

                      <button onClick={handleCreateInvoice} disabled={!invoiceForm.matterId || selectedEntries.length === 0 || creatingInvoice} className="w-full py-4 bg-primary text-primary-foreground rounded-xl text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all">
                        {creatingInvoice ? 'Creating Invoice...' : `Issue Invoice for ${formatCurrency(invoiceTotal)}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ClockIcon(props: any) {
  return (
    <svg {...props} className={`w-5 h-5 ${props.className || ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
