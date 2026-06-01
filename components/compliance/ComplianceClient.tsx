'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, AlertTriangle, Lock, Clock, CheckCircle2, Download, Trash2, Search, FileText, Database } from 'lucide-react';

interface RetentionAlert {
  documentId: string;
  documentName: string;
  matterTitle?: string | null;
  retentionYears: number;
  ageYears: number;
  yearsRemaining: number;
  action: string;
}

interface NewsItem {
  title: string;
  link: string;
  source: string;
  publishedAt?: string;
}

interface ComplianceSummary {
  totalMatters: number;
  closedMatters: number;
  retentionAlerts: number;
  standardRetentionMatters: number;
  defaultRetentionYears: number;
}

const ACTION_CONFIG: Record<string, { bg: string; text: string; label: string; icon: any }> = {
  REVIEW_FOR_DELETION: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', label: 'Review for Deletion', icon: AlertTriangle },
  APPROACHING_RETENTION: { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-400', label: 'Approaching Limit', icon: Clock },
  RETAIN: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-400', label: 'Retain', icon: Lock },
};

const CHECKLIST = [
  { id: 'sra1', category: 'SRA (UK)', item: 'Client money held in separate IOLTA/client account', severity: 'CRITICAL' },
  { id: 'sra2', category: 'SRA (UK)', item: 'Annual client account reconciliation completed', severity: 'HIGH' },
  { id: 'sra3', category: 'SRA (UK)', item: 'SRA registration and PII insurance current', severity: 'CRITICAL' },
  { id: 'sra4', category: 'SRA (UK)', item: 'Conflict checks run and documented for all new matters', severity: 'HIGH' },
  { id: 'gdpr1', category: 'GDPR / UK GDPR', item: 'Article 30 processing register maintained and current', severity: 'CRITICAL' },
  { id: 'gdpr2', category: 'GDPR / UK GDPR', item: 'Data retention policies set per matter type', severity: 'HIGH' },
  { id: 'gdpr3', category: 'GDPR / UK GDPR', item: 'Subject Access Request (SAR) procedure documented', severity: 'HIGH' },
  { id: 'kyc1', category: 'KYC / AML', item: 'KYC completed for all new clients (Money Laundering Regulations)', severity: 'CRITICAL' },
  { id: 'kyc2', category: 'KYC / AML', item: 'Sanctions screening run on all clients', severity: 'CRITICAL' },
  { id: 'aba1', category: 'ABA (US)', item: 'IOLTA account registered with state bar', severity: 'CRITICAL' },
  { id: 'aba3', category: 'ABA (US)', item: 'AI billing narratives reviewed by attorney before sending', severity: 'HIGH' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function ComplianceClient() {
  const [alerts, setAlerts] = useState<RetentionAlert[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [summary, setSummary] = useState<ComplianceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'retention' | 'checklist' | 'gdpr' | 'news'>('gdpr');
  const [checked, setChecked] = useState<Set<string>>(new Set());

  // GDPR State
  const [dsarEmail, setDsarEmail] = useState('');
  const [dsarStatus, setDsarStatus] = useState<'idle'|'processing'|'success'|'error'>('idle');
  const [dsarResult, setDsarResult] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const [retRes, newsRes] = await Promise.all([
        fetch('/api/compliance/retention'),
        fetch('/api/compliance/news'),
      ]);
      if (retRes.ok) {
        const data = await retRes.json();
        setAlerts(data.alerts || []);
        setSummary(data.summary || null);
      }
      if (newsRes.ok) {
        const data = await newsRes.json();
        setNews(data.items || []);
      }
      setLoading(false);
    }
    load();
  }, []);

  const severityColor = (s: string) => {
    if (s === 'CRITICAL') return 'text-destructive bg-destructive/10 border-destructive/20';
    if (s === 'HIGH') return 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20';
  };

  async function handleDSAR(e: React.FormEvent) {
    e.preventDefault();
    if (!dsarEmail) return;
    setDsarStatus('processing');

    try {
      const res = await fetch('/api/compliance/gdpr/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: dsarEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setDsarResult(data);
        setDsarStatus('success');
      } else {
        setDsarStatus('error');
      }
    } catch {
      setDsarStatus('error');
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/20">
          <ShieldCheck className="w-6 h-6 text-white" />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Compliance & Risk Hub</h1>
          <p className="text-sm font-medium text-muted-foreground mt-1">SRA Accounts Rules · GDPR · KYC/AML · ABA Standards</p>
        </div>
      </motion.div>

      {/* Summary Stats */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-32 rounded-3xl bg-muted/50 animate-pulse border border-border/50" />)}
        </div>
      ) : summary ? (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid gap-6 sm:grid-cols-4">
          {[
            { label: 'Total Matters', value: summary.totalMatters, icon: FileText, color: 'text-blue-500' },
            { label: 'Closed Matters', value: summary.closedMatters, icon: CheckCircle2, color: 'text-emerald-500' },
            { label: 'Retention Alerts', value: summary.retentionAlerts, icon: AlertTriangle, color: summary.retentionAlerts > 0 ? 'text-destructive' : 'text-emerald-500' },
            { label: 'Default Retention', value: `${summary.defaultRetentionYears}y`, icon: Database, color: 'text-purple-500' },
          ].map((card) => (
            <motion.div key={card.label} variants={itemVariants} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-7 shadow-sm group hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-4">
                <card.icon className={`w-8 h-8 ${card.color} opacity-80 group-hover:opacity-100 transition-opacity`} />
              </div>
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">{card.label}</p>
              <p className="mt-2 text-3xl font-black text-foreground tabular-nums tracking-tight">{card.value}</p>
            </motion.div>
          ))}
        </motion.div>
      ) : null}

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 bg-muted/50 rounded-2xl w-fit">
        {[
          { id: 'gdpr', label: 'GDPR / DSAR', icon: Lock },
          { id: 'retention', label: 'Retention Alerts', icon: Database },
          { id: 'checklist', label: 'Checklist', icon: CheckCircle2 },
          { id: 'news', label: 'News', icon: FileText },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              activeTab === t.id 
                ? 'bg-background text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground hover:bg-background/50'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="min-h-[500px]">
        <AnimatePresence mode="wait">
          
          {/* GDPR / DSAR Hub */}
          {activeTab === 'gdpr' && (
            <motion.div key="gdpr" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="grid lg:grid-cols-2 gap-8">
              <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <Download className="w-6 h-6 text-primary" />
                  <h2 className="text-xl font-bold text-foreground">Subject Access Request (DSAR)</h2>
                </div>
                <p className="text-sm text-muted-foreground font-medium mb-6 leading-relaxed">
                  Generate a complete data export for a data subject to comply with GDPR Article 15. The export will include all linked matters, communications, and audit trails.
                </p>
                <form onSubmit={handleDSAR} className="space-y-5">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Subject Email Address</label>
                    <input type="email" required value={dsarEmail} onChange={(e) => setDsarEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. client@example.com" />
                  </div>
                  <button type="submit" disabled={dsarStatus === 'processing'} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
                    {dsarStatus === 'processing' ? <><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> Packaging Data...</> : 'Generate Export Archive'}
                  </button>
                </form>
                {dsarStatus === 'success' && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Archive Generated</p>
                      <p className="text-xs font-medium text-emerald-700/70 dark:text-emerald-400/80 mt-0.5">{dsarResult?.fileCount} files found. Ready for download.</p>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <Trash2 className="w-6 h-6 text-destructive" />
                  <h2 className="text-xl font-bold text-foreground">Right to Erasure (Article 17)</h2>
                </div>
                <p className="text-sm text-muted-foreground font-medium mb-6 leading-relaxed">
                  Initiate a secure deletion process for a data subject. This will permanently delete PII while preserving anonymized records necessary for statutory compliance.
                </p>
                <div className="p-6 rounded-2xl bg-destructive/5 border border-destructive/20 text-center">
                  <Lock className="w-10 h-10 text-destructive/50 mx-auto mb-4" />
                  <h3 className="text-sm font-bold text-destructive">Requires Admin Approval</h3>
                  <p className="text-xs font-medium text-muted-foreground mt-2">To prevent accidental destruction of legally mandated records, erasure requests must be approved by the firm's Data Protection Officer.</p>
                  <button className="mt-4 px-6 py-2.5 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold shadow-md hover:bg-destructive/90 transition-all">
                    Initiate Request
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Retention Alerts */}
          {activeTab === 'retention' && (
            <motion.div key="retention" variants={containerVariants} initial="hidden" animate="show" exit={{ opacity: 0 }}>
              {loading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => <div key={i} className="h-24 rounded-3xl bg-muted/50 animate-pulse" />)}
                </div>
              ) : alerts.length === 0 ? (
                <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-16 text-center shadow-sm">
                  <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-500/10 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  </div>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">All documents within retention periods</p>
                  <p className="text-sm text-muted-foreground font-medium mt-2">No action required at this time.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {alerts.map((alert, i) => {
                    const config = ACTION_CONFIG[alert.action] || ACTION_CONFIG.RETAIN;
                    const AlertIcon = config.icon;
                    const progress = Math.min(100, (alert.ageYears / alert.retentionYears) * 100);
                    return (
                      <motion.div
                        key={alert.documentId}
                        variants={itemVariants}
                        className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-6"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-base font-bold text-foreground">{alert.documentName}</p>
                          <p className="text-sm font-medium text-muted-foreground mt-1">{alert.matterTitle || 'Unlinked'} · {alert.retentionYears}yr limit · {alert.ageYears}yrs old</p>
                          
                          <div className="mt-4 flex items-center gap-4">
                            <div className="flex-1 h-2 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full ${alert.yearsRemaining <= 0 ? 'bg-destructive' : alert.yearsRemaining <= 1 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest shrink-0 w-24 text-right">
                              {alert.yearsRemaining > 0 ? `${alert.yearsRemaining}yr left` : 'Overdue'}
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 flex items-center gap-3">
                          <span className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3.5 py-1.5 rounded-full border ${config.bg} ${config.text} border-${config.bg.split('-')[1]}-200`}>
                            <AlertIcon className="w-3.5 h-3.5" />
                            {config.label}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {/* Checklist */}
          {activeTab === 'checklist' && (
            <motion.div key="checklist" variants={containerVariants} initial="hidden" animate="show" exit={{ opacity: 0 }} className="space-y-6">
              {['SRA (UK)', 'GDPR / UK GDPR', 'KYC / AML', 'ABA (US)'].map((cat) => {
                const items = CHECKLIST.filter(c => c.category === cat);
                const done = items.filter(i => checked.has(i.id)).length;
                return (
                  <motion.div variants={itemVariants} key={cat} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-border/50 bg-background/50 flex items-center justify-between">
                      <p className="text-sm font-bold text-foreground">{cat}</p>
                      <div className="flex items-center gap-4">
                        <div className="w-32 h-2 rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${(done / items.length) * 100}%` }} />
                        </div>
                        <span className="text-xs font-bold text-muted-foreground">{done}/{items.length}</span>
                      </div>
                    </div>
                    <div className="divide-y divide-border/50">
                      {items.map((item) => (
                        <label key={item.id} className="flex items-center gap-5 px-6 py-4 cursor-pointer hover:bg-muted/30 transition-colors group">
                          <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${checked.has(item.id) ? 'bg-primary border-primary text-primary-foreground' : 'border-input group-hover:border-primary'}`}>
                            {checked.has(item.id) && <CheckCircle2 className="w-3.5 h-3.5" />}
                          </div>
                          <input
                            type="checkbox"
                            checked={checked.has(item.id)}
                            onChange={(e) => {
                              const next = new Set(checked);
                              if (e.target.checked) next.add(item.id);
                              else next.delete(item.id);
                              setChecked(next);
                            }}
                            className="hidden"
                          />
                          <span className={`text-sm font-semibold flex-1 transition-colors ${checked.has(item.id) ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{item.item}</span>
                          <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-md uppercase tracking-widest border ${severityColor(item.severity)}`}>{item.severity}</span>
                        </label>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}

          {/* News */}
          {activeTab === 'news' && (
            <motion.div key="news" variants={containerVariants} initial="hidden" animate="show" exit={{ opacity: 0 }}>
              {loading ? (
                <div className="space-y-4">
                  {[...Array(4)].map((_, i) => <div key={i} className="h-20 rounded-3xl bg-muted/50 animate-pulse" />)}
                </div>
              ) : news.length === 0 ? (
                <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-16 text-center shadow-sm">
                  <p className="text-sm font-medium text-muted-foreground">No regulatory news available.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {news.map((item, i) => (
                    <motion.a
                      key={`${item.source}-${i}`}
                      variants={itemVariants}
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start gap-5 rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-5 shadow-sm hover:border-primary/50 hover:shadow-md transition-all group"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
                        <FileText className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <p className="text-base font-bold text-foreground leading-snug group-hover:text-primary transition-colors">{item.title}</p>
                        <p className="text-xs font-medium text-muted-foreground mt-1.5 uppercase tracking-wider">{item.source}{item.publishedAt ? ` · ${new Date(item.publishedAt).toLocaleDateString()}` : ''}</p>
                      </div>
                    </motion.a>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
