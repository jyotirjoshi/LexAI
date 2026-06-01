'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Network, Plus, Zap, ArrowRight, Layers, Workflow as WorkflowIcon } from 'lucide-react';

interface Workflow {
  id: string;
  name: string;
  trigger: string;
  matterType?: string | null;
  actions: string;
  conditions: string;
  isActive: boolean;
  steps?: Array<{ id: string; title: string; daysFromStart: number; assignRole: string; taskType: string }>;
}

export default function WorkflowsClient() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('document_uploaded');
  const [matterType, setMatterType] = useState('');
  const [conditions, setConditions] = useState('risk > 60');
  const [actions, setActions] = useState('assign task, send alert');
  const [creating, setCreating] = useState(false);

  async function load() {
    try {
      const res = await fetch('/api/workflows');
      if (res.ok) {
        const data = await res.json();
        setWorkflows(data.workflows || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createWorkflow(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const res = await fetch('/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        trigger,
        matterType,
        conditions: conditions.split(',').map((v) => v.trim()).filter(Boolean),
        actions: actions.split(',').map((v) => v.trim()).filter(Boolean),
      }),
    });
    if (res.ok) {
      setName('');
      await load();
    }
    setCreating(false);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg shadow-indigo-500/20">
            <WorkflowIcon className="w-6 h-6 text-white" />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Workflow Automation</h1>
            <p className="text-sm font-medium text-muted-foreground mt-1">Automate routine legal processes with trigger-based rules</p>
          </div>
        </div>
      </motion.div>

      <div className="grid lg:grid-cols-[350px_1fr] gap-8">
        {/* Create Workflow Form */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
          <div className="rounded-3xl border border-border/50 bg-card/80 backdrop-blur-md p-6 shadow-sm">
            <h2 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2"><Zap className="w-5 h-5 text-primary" /> Quick Create</h2>
            <form onSubmit={createWorkflow} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Workflow Name *</label>
                <input required className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. High Risk Document Alert" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Trigger Event</label>
                <select className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" value={trigger} onChange={(e) => setTrigger(e.target.value)}>
                  <option value="document_uploaded">Document Uploaded</option>
                  <option value="deadline_approaching">Deadline Approaching</option>
                  <option value="matter_created">Matter Created</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Matter Type (Optional)</label>
                <input className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. LITIGATION" value={matterType} onChange={(e) => setMatterType(e.target.value)} />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Conditions (Comma separated)</label>
                <input className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. risk > 60" value={conditions} onChange={(e) => setConditions(e.target.value)} />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Actions (Comma separated)</label>
                <input className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. assign task, send alert" value={actions} onChange={(e) => setActions(e.target.value)} />
              </div>

              <button type="submit" disabled={!name || creating} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all mt-6 flex items-center justify-center gap-2">
                {creating ? 'Initializing...' : <><Plus className="w-4 h-4"/> Create Base Workflow</>}
              </button>
            </form>
          </div>
        </motion.div>

        {/* Workflows List */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          {loading ? (
            <div className="grid gap-4">
              {[...Array(3)].map((_, i) => <div key={i} className="h-32 rounded-3xl bg-card/50 border border-border/50 animate-pulse" />)}
            </div>
          ) : workflows.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-border/50 p-16 text-center bg-card/20 backdrop-blur-md h-full flex flex-col items-center justify-center">
              <Layers className="w-16 h-16 text-muted-foreground/30 mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">No Workflows Yet</h3>
              <p className="text-sm font-medium text-muted-foreground">Use the Quick Create form to generate your first automation rule.</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {workflows.map((wf) => (
                <div key={wf.id} className="group rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 shadow-sm hover:shadow-md hover:border-primary/50 transition-all">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest border ${wf.isActive ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-muted text-muted-foreground'}`}>
                          {wf.isActive ? 'Active' : 'Draft'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-500 text-[10px] font-black uppercase tracking-widest border border-indigo-500/20 flex items-center gap-1"><Zap className="w-3 h-3"/> {wf.trigger}</span>
                      </div>
                      <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">{wf.name}</h3>
                      {wf.matterType && <p className="text-sm font-medium text-muted-foreground mt-1">Applies to: <span className="text-foreground">{wf.matterType}</span></p>}
                    </div>
                    
                    <Link href={`/workflows/${wf.id}/builder`} className="shrink-0 px-5 py-2.5 rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground text-sm font-bold transition-all flex items-center gap-2 border border-primary/20">
                      Open Visual Builder <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                  
                  <div className="grid sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Conditions</p>
                      <p className="text-sm font-bold text-foreground">{wf.conditions || 'None'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Base Actions</p>
                      <p className="text-sm font-bold text-foreground">{wf.actions || 'None'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Action Nodes</p>
                      <p className="text-sm font-bold text-primary">{wf.steps?.length || 0} configured</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
