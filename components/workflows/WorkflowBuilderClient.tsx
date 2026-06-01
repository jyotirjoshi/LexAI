'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, Reorder, AnimatePresence } from 'framer-motion';
import { Network, Plus, Save, GripVertical, Settings2, Trash2, ArrowRight, Play, CheckCircle2, CircleDashed, AlignLeft, CalendarClock, UserCheck } from 'lucide-react';

type WorkflowStep = {
  id?: string;
  title: string;
  description: string;
  daysFromStart: number;
  assignRole: string;
  taskType: string;
  dependsOnStep: string;
};

type Workflow = {
  id: string;
  name: string;
  description?: string | null;
  trigger: string;
  matterType?: string | null;
  conditions: string;
  actions: string;
  isActive: boolean;
  steps: WorkflowStep[];
};

const roleOptions = ['PARTNER', 'ATTORNEY', 'PARALEGAL', 'ASSOCIATE', 'CLIENT'];
const taskTypeOptions = ['deadline', 'document', 'billing', 'research'];

export default function WorkflowBuilderClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const workflowId = useMemo(() => String(params.id || ''), [params.id]);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function load() {
      const response = await fetch(`/api/workflows/${workflowId}`);
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setWorkflow(data.workflow);
      }
      setLoading(false);
    }
    if (workflowId) load();
  }, [workflowId]);

  function updateStep(index: number, patch: Partial<WorkflowStep>) {
    setWorkflow((current) => {
      if (!current) return current;
      const steps = [...current.steps];
      steps[index] = { ...steps[index], ...patch };
      return { ...current, steps };
    });
  }

  function addStep() {
    setWorkflow((current) => {
      if (!current) return current;
      return {
        ...current,
        steps: [
          ...current.steps,
          {
            id: `new-${Date.now()}`,
            title: 'New Action Step',
            description: '',
            daysFromStart: current.steps.length > 0 ? current.steps[current.steps.length - 1].daysFromStart + 5 : 5,
            assignRole: 'ATTORNEY',
            taskType: 'deadline',
            dependsOnStep: '',
          },
        ],
      };
    });
  }

  function deleteStep(index: number) {
    setWorkflow((current) => {
      if (!current) return current;
      const steps = [...current.steps];
      steps.splice(index, 1);
      return { ...current, steps };
    });
  }

  async function saveWorkflow() {
    if (!workflow) return;
    setSaving(true);
    setMessage('');

    const response = await fetch(`/api/workflows/${workflow.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...workflow,
        conditions: workflow.conditions ? (typeof workflow.conditions === 'string' ? JSON.parse(workflow.conditions) : workflow.conditions) : [],
        actions: workflow.actions ? (typeof workflow.actions === 'string' ? JSON.parse(workflow.actions) : workflow.actions) : [],
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      setMessage(data.error || 'Failed to save workflow');
    } else {
      setMessage('Workflow successfully published.');
      setTimeout(() => setMessage(''), 3000);
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Network className="w-12 h-12 text-primary animate-pulse mb-4" />
        <p className="text-muted-foreground font-bold uppercase tracking-widest">Loading Canvas...</p>
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground font-bold">Workflow not found.</p>
        <button onClick={() => router.push('/workflows')} className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-full font-bold">Go Back</button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg shadow-indigo-500/20">
            <Network className="w-7 h-7 text-white" />
          </span>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-500 text-[10px] font-black uppercase tracking-widest border border-indigo-500/20">Visual Builder</span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest border ${workflow.isActive ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-muted text-muted-foreground'}`}>
                {workflow.isActive ? 'Active' : 'Draft'}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">{workflow.name}</h1>
            <p className="text-sm font-medium text-muted-foreground mt-1">Drag and drop nodes to build your automation sequence.</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/workflows" className="px-5 py-2.5 rounded-xl border border-border/50 text-sm font-bold text-foreground bg-card/50 hover:bg-muted/50 transition-colors">
            Exit
          </Link>
          <button onClick={saveWorkflow} disabled={saving} className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 transition-all flex items-center gap-2 disabled:opacity-50">
            {saving ? <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Publishing...' : 'Publish Workflow'}
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {message && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 rounded-2xl text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" /> {message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid xl:grid-cols-[1fr_380px] gap-8">
        {/* Canvas Area */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2"><Network className="w-5 h-5 text-primary" /> Action Sequence</h2>
            <button onClick={addStep} className="px-4 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-bold flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Node
            </button>
          </div>

          <div className="relative">
            {/* Connecting line */}
            <div className="absolute left-[23px] top-6 bottom-6 w-1 bg-gradient-to-b from-primary/50 via-border to-transparent rounded-full" />

            <Reorder.Group axis="y" values={workflow.steps} onReorder={(steps) => setWorkflow({ ...workflow, steps })} className="space-y-6">
              {workflow.steps.map((step, index) => (
                <Reorder.Item key={step.id || index} value={step} className="relative z-10 pl-16">
                  {/* Node Dot */}
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-background border-4 border-primary shadow-md flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  </div>

                  <div className="group rounded-3xl border border-border/50 bg-card/80 backdrop-blur-md p-6 shadow-sm hover:shadow-md transition-all">
                    <div className="flex items-start gap-4">
                      <div className="cursor-grab active:cursor-grabbing p-2 bg-muted/50 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mt-1">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div className="flex-1 space-y-5">
                        <div className="flex items-center justify-between">
                          <input
                            className="text-xl font-bold bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-foreground placeholder:text-muted-foreground w-full"
                            value={step.title}
                            onChange={(e) => updateStep(index, { title: e.target.value })}
                            placeholder="Action Title"
                          />
                          <button onClick={() => deleteStep(index)} className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors opacity-0 group-hover:opacity-100">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-start gap-3">
                          <AlignLeft className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                          <textarea
                            className="w-full bg-muted/30 border border-transparent hover:border-border/50 focus:border-primary/50 focus:bg-background rounded-xl px-4 py-3 text-sm font-medium focus:outline-none transition-colors resize-none min-h-[80px]"
                            value={step.description}
                            onChange={(e) => updateStep(index, { description: e.target.value })}
                            placeholder="Describe what needs to happen in this step..."
                          />
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 rounded-2xl bg-muted/30 border border-border/50">
                          <div>
                            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1"><CalendarClock className="w-3 h-3" /> Timeline</label>
                            <div className="relative">
                              <input type="number" className="w-full bg-background border border-border/50 rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary pl-16" value={step.daysFromStart} onChange={(e) => updateStep(index, { daysFromStart: Number(e.target.value) })} />
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">+ Days</span>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1"><UserCheck className="w-3 h-3" /> Assignee</label>
                            <select className="w-full bg-background border border-border/50 rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary" value={step.assignRole} onChange={(e) => updateStep(index, { assignRole: e.target.value })}>
                              {roleOptions.map((role) => <option key={role}>{role}</option>)}
                            </select>
                          </div>
                          <div className="col-span-2 md:col-span-1">
                            <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5 flex items-center gap-1"><Settings2 className="w-3 h-3" /> Task Type</label>
                            <select className="w-full bg-background border border-border/50 rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary capitalize" value={step.taskType} onChange={(e) => updateStep(index, { taskType: e.target.value })}>
                              {taskTypeOptions.map((type) => <option key={type}>{type}</option>)}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </Reorder.Item>
              ))}
            </Reorder.Group>
            
            {workflow.steps.length === 0 && (
              <div className="ml-16 border-2 border-dashed border-border/50 rounded-3xl p-12 text-center bg-card/20 backdrop-blur-sm">
                <CircleDashed className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4" />
                <h3 className="text-lg font-bold text-foreground">Canvas is Empty</h3>
                <p className="text-sm text-muted-foreground font-medium mt-1 mb-6">Drop your first node to start building the workflow.</p>
                <button onClick={addStep} className="px-6 py-2.5 rounded-full bg-primary text-primary-foreground font-bold shadow-md hover:bg-primary/90 transition-all inline-flex items-center gap-2">
                  <Plus className="w-4 h-4" /> Add Action Node
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Preview Panel */}
        <div className="hidden xl:block relative">
          <div className="sticky top-8 bg-card/80 backdrop-blur-md border border-border/50 rounded-3xl p-6 shadow-sm overflow-hidden">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -z-10" />
            
            <h2 className="text-base font-bold text-foreground mb-6 flex items-center gap-2"><Play className="w-4 h-4 text-primary fill-primary/20" /> Execution Preview</h2>
            
            <div className="space-y-4 relative before:absolute before:inset-y-0 before:left-[11px] before:w-0.5 before:bg-border/50">
              {workflow.steps.map((step, index) => (
                <motion.div key={`preview-${index}`} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.1 }} className="relative pl-8">
                  <div className="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-background border-2 border-primary flex items-center justify-center">
                    <span className="text-[10px] font-black text-primary">{index + 1}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-muted/50 border border-border/50">
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <p className="text-sm font-bold text-foreground leading-tight">{step.title || 'Untitled Step'}</p>
                      <span className="shrink-0 text-[10px] font-black text-primary bg-primary/10 px-2 py-0.5 rounded-md">+{step.daysFromStart}d</span>
                    </div>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{step.assignRole} • {step.taskType}</p>
                  </div>
                </motion.div>
              ))}
              {workflow.steps.length === 0 && (
                <div className="pl-8 py-4">
                  <p className="text-xs font-medium text-muted-foreground italic">Add nodes to see the execution timeline.</p>
                </div>
              )}
            </div>
            
            {workflow.steps.length > 0 && (
              <div className="mt-6 pt-6 border-t border-border/50">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  <span>Total Duration</span>
                  <span className="text-foreground">{Math.max(...workflow.steps.map(s => s.daysFromStart))} Days</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
