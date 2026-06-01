'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Briefcase, Calendar, Clock, ChevronRight, Plus, Search, Filter, AlertCircle, FileText, X } from 'lucide-react';
import Link from 'next/link';
import { MATTER_TYPES } from '@/types';
import { formatDateShort, getStatusColor, getMatterTypeLabel } from '@/lib/utils';

interface Matter {
  id: string;
  title: string;
  type: string;
  status: string;
  clientName: string;
  jurisdiction?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  _count?: { documents: number; deadlines: number; timeEntries: number };
}

const timelineVariants: any = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const cardVariants: any = {
  hidden: { opacity: 0, x: -20 },
  show: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function MattersClient() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  
  const [formData, setFormData] = useState({
    title: '',
    type: 'LITIGATION',
    clientName: '',
    jurisdiction: 'New York',
    description: '',
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchMatters();
  }, []);

  async function fetchMatters() {
    try {
      const res = await fetch('/api/matters');
      if (res.ok) {
        const data = await res.json();
        setMatters(data.matters || []);
      }
    } catch {
      console.error('Failed to fetch matters');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/matters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        const data = await res.json();
        setMatters((prev) => [data.matter, ...prev]);
        setShowCreateModal(false);
        setFormData({ title: '', type: 'LITIGATION', clientName: '', jurisdiction: 'New York', description: '' });
      }
    } catch {
      console.error('Failed to create matter');
    } finally {
      setCreating(false);
    }
  }

  const filtered = matters.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (searchQuery && !m.title.toLowerCase().includes(searchQuery.toLowerCase()) && !m.clientName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const stats = {
    open: matters.filter((m) => m.status === 'OPEN').length,
    active: matters.filter((m) => ['ACTIVE', 'IN_PROGRESS'].includes(m.status)).length,
    closed: matters.filter((m) => m.status === 'CLOSED').length,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-navy-500 to-navy-700 shadow-lg shadow-navy-500/20">
            <Briefcase className="w-6 h-6 text-white" />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Matters Timeline</h1>
            <p className="text-sm font-medium text-muted-foreground mt-1">Track case progress, deadlines, and milestones</p>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 transition-all"
        >
          <Plus className="w-4 h-4" />
          New Matter
        </motion.button>
      </motion.div>

      {/* Stats Board */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Open', value: stats.open, color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-900/10', border: 'border-emerald-200 dark:border-emerald-800', status: 'OPEN' },
          { label: 'Active', value: stats.active, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/10', border: 'border-blue-200 dark:border-blue-800', status: 'ACTIVE' },
          { label: 'Closed', value: stats.closed, color: 'text-muted-foreground', bg: 'bg-muted/50', border: 'border-border/50', status: 'CLOSED' },
        ].map((stat) => (
          <button
            key={stat.status}
            onClick={() => setStatusFilter(statusFilter === stat.status ? 'all' : stat.status)}
            className={`rounded-3xl border p-6 text-left transition-all ${
              statusFilter === stat.status ? `ring-2 ring-primary ring-offset-2 ring-offset-background ${stat.bg} ${stat.border}` : `bg-card/50 backdrop-blur-md border-border/50 hover:${stat.bg}`
            } shadow-sm group`}
          >
            <p className={`text-4xl font-black tabular-nums tracking-tighter ${stat.color}`}>{stat.value}</p>
            <p className="text-xs font-bold text-muted-foreground mt-2 uppercase tracking-widest">{stat.label} Matters</p>
          </button>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search matters or clients..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-input bg-card/50 backdrop-blur-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
          />
        </div>
        <div className="flex items-center gap-2 px-4 py-3 rounded-2xl border border-border/50 bg-card/50 backdrop-blur-md">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-bold text-foreground">Showing: {filtered.length}</span>
        </div>
      </div>

      {/* Interactive Timeline View */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <svg className="w-8 h-8 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-border/50 rounded-3xl bg-card/20">
          <Briefcase className="w-12 h-12 text-muted-foreground opacity-50 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground">No Matters Found</h3>
          <p className="text-sm text-muted-foreground mt-1">Adjust your filters or create a new matter to get started.</p>
        </div>
      ) : (
        <div className="relative pl-4 sm:pl-8 py-8">
          {/* Vertical Timeline Track */}
          <div className="absolute top-0 bottom-0 left-8 sm:left-12 w-px bg-gradient-to-b from-primary/50 via-border to-transparent" />

          <motion.div variants={timelineVariants} initial="hidden" animate="show" className="space-y-8">
            {filtered.map((matter, idx) => (
              <motion.div key={matter.id} variants={cardVariants} className="relative pl-12 sm:pl-16 pr-4">
                {/* Timeline Node */}
                <div className="absolute left-[30px] sm:left-[46px] top-6 w-4 h-4 rounded-full bg-background border-4 border-primary shadow-sm z-10" />

                {/* Matter Card */}
                <Link href={`/matters/${matter.id}`} className="block group">
                  <div className="rounded-3xl border border-border/50 bg-card/80 backdrop-blur-md p-6 shadow-sm hover:shadow-md hover:border-primary/50 transition-all">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest bg-muted border ${getStatusColor(matter.status)}`}>
                            {matter.status}
                          </span>
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            {getMatterTypeLabel(matter.type)}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold text-foreground truncate group-hover:text-primary transition-colors">
                          {matter.title}
                        </h3>
                        <p className="text-sm font-medium text-muted-foreground mt-1">
                          Client: <span className="text-foreground">{matter.clientName}</span>
                          {matter.jurisdiction && <span className="ml-2 pl-2 border-l border-border/50">{matter.jurisdiction}</span>}
                        </p>
                      </div>

                      <div className="flex items-center gap-6 shrink-0 bg-muted/30 px-5 py-3 rounded-2xl">
                        <div className="text-center">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1 justify-center"><AlertCircle className="w-3 h-3" /> Deadlines</p>
                          <p className="text-lg font-black text-foreground tabular-nums">{matter._count?.deadlines ?? 0}</p>
                        </div>
                        <div className="w-px h-8 bg-border/50" />
                        <div className="text-center">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1 justify-center"><FileText className="w-3 h-3" /> Docs</p>
                          <p className="text-lg font-black text-foreground tabular-nums">{matter._count?.documents ?? 0}</p>
                        </div>
                        <div className="w-px h-8 bg-border/50" />
                        <div className="text-center">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1 justify-center"><Clock className="w-3 h-3" /> Time</p>
                          <p className="text-lg font-black text-foreground tabular-nums">{matter._count?.timeEntries ?? 0}</p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground ml-2 group-hover:text-primary transition-colors" />
                      </div>
                    </div>
                    
                    <div className="mt-4 flex items-center gap-2 text-xs font-medium text-muted-foreground bg-background/50 px-3 py-2 rounded-xl w-fit">
                      <Calendar className="w-3.5 h-3.5" />
                      Updated {formatDateShort(matter.updatedAt)}
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      )}

      {/* Create Matter Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-lg bg-card border border-border shadow-2xl rounded-3xl p-7">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-foreground">Open New Matter</h3>
                <button onClick={() => setShowCreateModal(false)} className="text-muted-foreground hover:text-foreground bg-muted p-1.5 rounded-full"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleCreate} className="space-y-5">
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Matter Title *</label>
                  <input required value={formData.title} onChange={(e) => setFormData(p => ({...p, title: e.target.value}))} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. Smith v. Jones Contract Dispute" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Type</label>
                    <select value={formData.type} onChange={(e) => setFormData(p => ({...p, type: e.target.value}))} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm">
                      {MATTER_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Jurisdiction</label>
                    <select value={formData.jurisdiction} onChange={(e) => setFormData(p => ({...p, jurisdiction: e.target.value}))} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm">
                      {['New York', 'California', 'Texas', 'Florida', 'Delaware', 'Federal', 'UK/England', 'EU'].map(j => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Client Name *</label>
                  <input required value={formData.clientName} onChange={(e) => setFormData(p => ({...p, clientName: e.target.value}))} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="Client or company name" />
                </div>
                <button type="submit" disabled={creating} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all mt-4">
                  {creating ? 'Initializing Workflow...' : 'Create Matter & Build Timeline'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
