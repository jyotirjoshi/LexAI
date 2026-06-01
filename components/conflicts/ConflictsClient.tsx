'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertTriangle, XCircle, Search, Clock, FileText, Database, Plus, ShieldAlert, ArrowRight } from 'lucide-react';

type ConflictSeverity = 'CLEAR' | 'POTENTIAL' | 'CONFLICT';

interface ConflictHit {
  source: string;
  entityId: string;
  label: string;
  score: number;
  matchField: string;
  details: string;
  severity: ConflictSeverity;
}

interface ConflictCheckRecord {
  id: string;
  checkedAt: string;
  matter?: { id: string; title: string } | null;
  checkedBy?: { name?: string | null; email?: string | null } | null;
  cleared: boolean;
  result: string;
}

const SEVERITY_CONFIG: Record<ConflictSeverity, { bg: string; border: string; text: string; badge: string; icon: any; label: string }> = {
  CLEAR: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    border: 'border-emerald-200 dark:border-emerald-800',
    text: 'text-emerald-800 dark:text-emerald-200',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
    icon: CheckCircle,
    label: 'Clear',
  },
  POTENTIAL: {
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-amber-200 dark:border-amber-800',
    text: 'text-amber-800 dark:text-amber-200',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    icon: AlertTriangle,
    label: 'Potential',
  },
  CONFLICT: {
    bg: 'bg-red-50 dark:bg-red-950/30',
    border: 'border-red-200 dark:border-red-800',
    text: 'text-red-800 dark:text-red-200',
    badge: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    icon: XCircle,
    label: 'Conflict',
  },
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function ConflictsClient() {
  const [newClientName, setNewClientName] = useState('');
  const [opposingParty, setOpposingParty] = useState('');
  const [relatedEntities, setRelatedEntities] = useState('');
  const [matterDescription, setMatterDescription] = useState('');
  const [matterId, setMatterId] = useState('');
  const [waiverDocument, setWaiverDocument] = useState('');
  const [results, setResults] = useState<ConflictHit[]>([]);
  const [overallSeverity, setOverallSeverity] = useState<ConflictSeverity>('CLEAR');
  const [history, setHistory] = useState<ConflictCheckRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [hasChecked, setHasChecked] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    const res = await fetch('/api/conflicts/check');
    if (res.ok) {
      const data = await res.json();
      setHistory(data.checks || []);
    }
    setHistoryLoading(false);
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  async function runCheck(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setResults([]);
    setHasChecked(false);

    const response = await fetch('/api/conflicts/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        newClientName,
        opposingParty,
        relatedEntities: relatedEntities.split(',').map((i) => i.trim()).filter(Boolean),
        matterDescription,
        matterId: matterId || undefined,
        waiverDocument: waiverDocument || undefined,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      setMessage({ text: err.error || 'Conflict check failed', type: 'error' });
      setLoading(false);
      return;
    }

    const data = await response.json();
    setResults(data.results || []);
    setOverallSeverity(data.overallSeverity || 'CLEAR');
    setHasChecked(true);
    setMessage({ text: `Conflict check saved — ID: ${data.conflictCheck?.id?.slice(0, 8) ?? '—'}`, type: 'success' });
    await loadHistory();
    setLoading(false);
  }

  const CfgIcon = SEVERITY_CONFIG[overallSeverity].icon;
  const cfg = SEVERITY_CONFIG[overallSeverity];

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/20">
              <ShieldAlert className="w-6 h-6 text-primary-foreground" />
            </span>
            <div>
              <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Conflict of Interest Check</h1>
              <p className="text-sm font-medium text-muted-foreground mt-1">SRA Rule 6.1–6.5 · ABA Model Rules 1.7, 1.9, 1.10</p>
            </div>
          </div>
        </div>
        {hasChecked && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`flex items-center gap-2.5 px-5 py-2.5 rounded-full border-2 font-bold text-sm shadow-sm ${cfg.bg} ${cfg.border} ${cfg.text}`}
          >
            <CfgIcon className="w-5 h-5" />
            Overall: {cfg.label}
          </motion.div>
        )}
      </motion.div>

      {/* Toast message */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className={`rounded-xl px-5 py-3.5 text-sm font-bold flex items-center gap-3 ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-sm'
                : 'bg-destructive/10 text-destructive border border-destructive/20 shadow-sm'
            }`}
          >
            {message.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {message.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid gap-8 xl:grid-cols-[1.1fr_0.9fr]">
        {/* Search Form */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-7 shadow-sm">
          <div className="flex items-center gap-2.5 mb-8">
            <Search className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">New Matter Search</h2>
            <span className="ml-auto text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 py-1 bg-muted rounded-md">pg_trgm fuzzy matching</span>
          </div>

          <form onSubmit={runCheck} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                  New Client Name <span className="text-destructive">*</span>
                </label>
                <input
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm"
                  placeholder="e.g., Acme Corporation"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                  Opposing Party
                </label>
                <input
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm"
                  placeholder="e.g., Smith & Partners Ltd"
                  value={opposingParty}
                  onChange={(e) => setOpposingParty(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                Related Entities
              </label>
              <input
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm"
                placeholder="Comma-separated: subsidiaries, parent companies..."
                value={relatedEntities}
                onChange={(e) => setRelatedEntities(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                Matter Description
              </label>
              <textarea
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm resize-none"
                rows={3}
                placeholder="Brief description of the matter and legal issue..."
                value={matterDescription}
                onChange={(e) => setMatterDescription(e.target.value)}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                  Link to Matter ID
                </label>
                <input
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-mono font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm"
                  placeholder="Optional matter ID"
                  value={matterId}
                  onChange={(e) => setMatterId(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-2 uppercase tracking-wider">
                  Conflict Waiver Ref
                </label>
                <input
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-shadow shadow-sm"
                  placeholder="Waiver doc ref (if applicable)"
                  value={waiverDocument}
                  onChange={(e) => setWaiverDocument(e.target.value)}
                />
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading || !newClientName.trim()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              {loading ? (
                <>
                  <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Scanning database...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Run Conflict Check
                </>
              )}
            </motion.button>
          </form>
        </motion.div>

        {/* Results Panel */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-7 shadow-sm flex flex-col h-full">
          <div className="flex items-center gap-2.5 mb-6">
            <Database className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Search Results</h2>
            {results.length > 0 && (
              <span className="ml-auto text-xs font-bold px-2.5 py-1 rounded-full bg-muted text-muted-foreground">
                {results.length} hit{results.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            {!hasChecked ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-muted-foreground opacity-50" />
                </div>
                <h3 className="text-sm font-bold text-foreground">Awaiting Search</h3>
                <p className="text-sm text-muted-foreground mt-2 max-w-[250px]">
                  Enter client details on the left to scan across all matters, contacts, and historical records.
                </p>
              </motion.div>
            ) : results.length === 0 ? (
              <motion.div
                key="no-results"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex-1 flex flex-col items-center justify-center py-16 text-center"
              >
                <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mb-4 text-emerald-500">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold text-emerald-700 dark:text-emerald-400">Clear!</h3>
                <p className="text-sm text-muted-foreground mt-2 max-w-[250px]">
                  No conflicts found for this client and related parties.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="results"
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="space-y-3 flex-1 overflow-y-auto pr-2"
              >
                {results.map((hit, idx) => {
                  const HitIcon = SEVERITY_CONFIG[hit.severity].icon;
                  const hitCfg = SEVERITY_CONFIG[hit.severity];
                  return (
                    <motion.div
                      variants={itemVariants}
                      key={`${hit.entityId}-${idx}`}
                      className={`p-4 rounded-2xl border bg-background/50 transition-shadow hover:shadow-md ${hitCfg.border}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <HitIcon className={`w-5 h-5 mt-0.5 shrink-0 ${hitCfg.text.split(' ')[0]}`} />
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              {hit.label}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Matched <span className="font-semibold text-foreground">{hit.matchField}</span> in {hit.source}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed bg-muted/50 p-2 rounded-lg">
                              {hit.details}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${hitCfg.badge}`}>
                            {hit.severity}
                          </span>
                          <span className="text-[10px] font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                            Match: {(hit.score * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* History Table */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-7 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Recent Conflict Checks</h2>
          </div>
          <button onClick={loadHistory} className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors">
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          {historyLoading ? (
            <div className="py-12 flex justify-center">
              <svg className="w-6 h-6 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm font-medium">No recent checks found.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Date</th>
                  <th className="text-left py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Requested By</th>
                  <th className="text-left py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Matter Link</th>
                  <th className="text-left py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-left py-3 px-4 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">ID</th>
                </tr>
              </thead>
              <tbody>
                {history.map((record) => {
                  let badgeClass = 'bg-muted text-muted-foreground';
                  let statusText = 'Unknown';
                  try {
                    const parsed = JSON.parse(record.result);
                    const isClear = record.cleared || parsed.overallSeverity === 'CLEAR';
                    badgeClass = isClear ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300';
                    statusText = isClear ? 'Cleared' : 'Conflict Found';
                  } catch { }

                  return (
                    <motion.tr variants={itemVariants} initial="hidden" animate="show" key={record.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="py-4 px-4 text-muted-foreground font-medium">
                        {new Date(record.checkedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-4 px-4 font-semibold text-foreground">
                        {record.checkedBy?.name || record.checkedBy?.email || 'System'}
                      </td>
                      <td className="py-4 px-4">
                        {record.matter ? (
                          <span className="font-medium text-primary hover:underline cursor-pointer">{record.matter.title}</span>
                        ) : (
                          <span className="text-muted-foreground text-xs italic">Unlinked</span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${badgeClass}`}>
                          {statusText}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-muted-foreground font-mono text-xs">
                        {record.id.split('-')[0]}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </motion.div>
    </div>
  );
}
