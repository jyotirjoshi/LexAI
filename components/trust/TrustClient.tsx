'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, ArrowDownLeft, ArrowUpRight, ArrowRightLeft, CheckCircle, AlertTriangle, Download, Plus, Scale, Wallet, FileText, X } from 'lucide-react';

interface TrustAccount {
  id: string;
  balance: number;
  currency: string;
  client: { name: string; email?: string | null };
  matter?: { title: string } | null;
  transactions: TrustTransaction[];
}

interface TrustTransaction {
  id: string;
  type: string;
  amount: number;
  description: string;
  balanceBefore: number;
  balanceAfter: number;
  createdAt: string;
  authorizedBy?: { name?: string | null } | null;
}

interface ReconcileResult {
  bankBalance: number;
  clientLedgerTotal: number;
  accountBalance: number;
  discrepancy: number;
  matched: boolean;
}

type TxType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'FEE_EARNED';

const TX_CONFIG: Record<TxType, { bg: string; text: string; icon: any; sign: string }> = {
  DEPOSIT: { bg: 'bg-emerald-100 dark:bg-emerald-900/30', text: 'text-emerald-700 dark:text-emerald-400', icon: ArrowDownLeft, sign: '+' },
  WITHDRAWAL: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', icon: ArrowUpRight, sign: '-' },
  TRANSFER: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-400', icon: ArrowRightLeft, sign: '' },
  FEE_EARNED: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-700 dark:text-purple-400', icon: CheckCircle, sign: '' },
};

function AnimatedBalance({ value, currency }: { value: number; currency: string }) {
  const formatted = new Intl.NumberFormat('en-GB', { style: 'currency', currency, minimumFractionDigits: 2 }).format(value);
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-4xl font-black text-foreground tabular-nums tracking-tighter block mt-1"
    >
      {formatted}
    </motion.span>
  );
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function TrustClient() {
  const [accounts, setAccounts] = useState<TrustAccount[]>([]);
  const [selected, setSelected] = useState<TrustAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'accounts' | 'reconcile'>('accounts');

  // New transaction form
  const [txType, setTxType] = useState<TxType>('DEPOSIT');
  const [txAmount, setTxAmount] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [txError, setTxError] = useState('');
  const [txSuccess, setTxSuccess] = useState('');

  // New account form
  const [showNewAccount, setShowNewAccount] = useState(false);
  const [clientId, setClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [matterId, setMatterId] = useState('');
  const [currency, setCurrency] = useState('GBP');
  const [creatingAccount, setCreatingAccount] = useState(false);

  // Reconcile
  const [bankBalance, setBankBalance] = useState('');
  const [reconcileResult, setReconcileResult] = useState<ReconcileResult | null>(null);
  const [reconciling, setReconciling] = useState(false);

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const totalAccounts = accounts.length;

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/trust');
    if (res.ok) {
      const data = await res.json();
      const fetchedAccounts: TrustAccount[] = data.accounts || [];
      setAccounts(fetchedAccounts);
      if (selected) {
        const refreshed = fetchedAccounts.find(a => a.id === selected.id);
        setSelected(refreshed || null);
      }
    }
    setLoading(false);
  }, [selected]);

  useEffect(() => { load(); }, [load]);

  async function addTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setTxError('');
    setTxSuccess('');

    const res = await fetch('/api/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trustAccountId: selected.id,
        type: txType,
        amount: parseFloat(txAmount),
        description: txDescription,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setTxError(err.error || 'Transaction failed');
    } else {
      setTxSuccess('Transaction recorded successfully');
      setTxAmount('');
      setTxDescription('');
      await load();
      setTimeout(() => setTxSuccess(''), 3000);
    }
    setSubmitting(false);
  }

  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setCreatingAccount(true);
    const res = await fetch('/api/trust', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, clientName, matterId: matterId || undefined, currency }),
    });
    if (res.ok) {
      setShowNewAccount(false);
      setClientId('');
      setClientName('');
      setMatterId('');
      await load();
    }
    setCreatingAccount(false);
  }

  async function runReconcile(e: React.FormEvent) {
    e.preventDefault();
    setReconciling(true);
    const res = await fetch('/api/trust/reconcile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankStatementBalance: parseFloat(bankBalance) }),
    });
    if (res.ok) {
      const data = await res.json();
      setReconcileResult(data.reconciliation);
    }
    setReconciling(false);
  }

  function exportCSV() {
    if (!selected) return;
    const rows = [
      ['Date', 'Type', 'Description', 'Amount', 'Balance Before', 'Balance After', 'Authorized By'],
      ...selected.transactions.map(t => [
        new Date(t.createdAt).toLocaleDateString(),
        t.type,
        t.description,
        t.amount.toFixed(2),
        t.balanceBefore.toFixed(2),
        t.balanceAfter.toFixed(2),
        t.authorizedBy?.name || '',
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trust-${selected.client.name}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/20">
              <Building2 className="w-6 h-6 text-white" />
            </span>
            <div>
              <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Trust Accounting</h1>
              <p className="text-sm font-medium text-muted-foreground mt-1">SRA Accounts Rules 2019 (UK) · IOLTA Compliant (US)</p>
            </div>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowNewAccount(true)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 transition-all"
        >
          <Plus className="w-4 h-4" />
          New Trust Account
        </motion.button>
      </motion.div>

      {/* Summary Cards */}
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid gap-6 sm:grid-cols-3">
        {[
          { label: 'Total Client Funds Held', value: `£${totalBalance.toLocaleString('en-GB', { minimumFractionDigits: 2 })}`, icon: Wallet, color: 'text-emerald-500' },
          { label: 'Active Trust Accounts', value: totalAccounts.toString(), icon: Building2, color: 'text-primary' },
          { label: 'Accounts Requiring Review', value: accounts.filter(a => a.balance < 0).length.toString(), icon: AlertTriangle, color: 'text-amber-500' },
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

      {/* Tabs */}
      <div className="flex gap-2 p-1.5 bg-muted/50 rounded-2xl w-fit">
        {[
          { id: 'accounts', label: 'Client Ledgers', icon: FileText },
          { id: 'reconcile', label: 'Three-Way Reconcile', icon: Scale }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as 'accounts' | 'reconcile')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
              tab === t.id 
                ? 'bg-background text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground hover:bg-background/50'
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'accounts' && (
        <div className="grid gap-8 xl:grid-cols-[0.9fr_1.1fr]">
          {/* Account List */}
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md shadow-sm overflow-hidden flex flex-col h-[600px]">
            <div className="px-6 py-5 border-b border-border/50 bg-background/50">
              <p className="text-sm font-bold text-foreground">Client Trust Ledgers</p>
            </div>
            {loading ? (
              <div className="p-12 flex-1 flex items-center justify-center">
                <svg className="w-8 h-8 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
            ) : accounts.length === 0 ? (
              <div className="p-12 flex-1 flex flex-col items-center justify-center">
                <div className="w-16 h-16 mb-4 rounded-full bg-muted flex items-center justify-center">
                  <Building2 className="w-8 h-8 text-muted-foreground opacity-50" />
                </div>
                <p className="text-sm font-bold text-foreground">No trust accounts</p>
                <p className="text-xs text-muted-foreground mt-1">Create an account to manage client funds.</p>
              </div>
            ) : (
              <div className="overflow-y-auto flex-1">
                {accounts.map((account) => (
                  <button
                    key={account.id}
                    onClick={() => setSelected(account.id === selected?.id ? null : account)}
                    className={`w-full text-left px-6 py-5 transition-all border-b border-border/50 last:border-0 flex items-center justify-between gap-4 ${
                      account.id === selected?.id 
                        ? 'bg-primary/5 border-l-4 border-l-primary' 
                        : 'hover:bg-muted/30 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{account.client.name}</p>
                      {account.matter && (
                        <p className="text-xs font-medium text-muted-foreground truncate mt-1">{account.matter.title}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-sm font-black tabular-nums ${account.balance < 0 ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {new Intl.NumberFormat('en-GB', { style: 'currency', currency: account.currency }).format(account.balance)}
                      </p>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mt-1">{account.currency} · {account.transactions.length} txns</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* Transaction Panel */}
          <div className="space-y-6 h-[600px] overflow-y-auto pr-2">
            <AnimatePresence mode="wait">
              {selected ? (
                <motion.div key="selected" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                  {/* Account Header */}
                  <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 shadow-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-1">{selected.client.name}</p>
                        <AnimatedBalance value={selected.balance} currency={selected.currency} />
                        {selected.matter && <p className="text-xs font-medium text-muted-foreground mt-2 bg-muted px-2 py-1 rounded-md inline-block">{selected.matter.title}</p>}
                      </div>
                      <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={exportCSV} className="flex items-center gap-2 text-xs font-bold text-foreground bg-background border border-border px-4 py-2 rounded-xl hover:bg-muted transition-colors shadow-sm">
                        <Download className="w-4 h-4" />
                        CSV Export
                      </motion.button>
                    </div>
                  </div>

                  {/* Add Transaction */}
                  <form onSubmit={addTransaction} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 shadow-sm space-y-5">
                    <p className="text-sm font-bold text-foreground">Record Transaction</p>
                    <div className="grid grid-cols-2 gap-3">
                      {(['DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'FEE_EARNED'] as TxType[]).map((t) => {
                        const c = TX_CONFIG[t];
                        const Icon = c.icon;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTxType(t)}
                            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-bold transition-all ${
                              txType === t 
                                ? `${c.bg} ${c.text} border-transparent ring-2 ring-primary/20 shadow-sm` 
                                : 'border-border bg-background text-muted-foreground hover:border-primary/30'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            {t.replace('_', ' ')}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Amount *</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-black text-muted-foreground">{selected.currency === 'GBP' ? '£' : selected.currency === 'EUR' ? '€' : '$'}</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            value={txAmount}
                            onChange={(e) => setTxAmount(e.target.value)}
                            className="w-full pl-9 pr-4 py-3 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Description *</label>
                        <input
                          required
                          value={txDescription}
                          onChange={(e) => setTxDescription(e.target.value)}
                          className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
                          placeholder="e.g., Retainer received"
                        />
                      </div>
                    </div>
                    <AnimatePresence>
                      {txError && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="text-xs font-bold text-destructive flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />{txError}</motion.p>}
                      {txSuccess && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="text-xs font-bold text-emerald-600 flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5" />{txSuccess}</motion.p>}
                    </AnimatePresence>
                    <button
                      type="submit"
                      disabled={submitting || !txAmount || !txDescription}
                      className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> Recording...</>
                      ) : 'Record Transaction'}
                    </button>
                    <p className="text-[10px] font-bold text-muted-foreground text-center uppercase tracking-wider">No deletions — only reversals. Immutable audit trail.</p>
                  </form>

                  {/* Transaction History */}
                  <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-border/50 bg-background/50">
                      <p className="text-sm font-bold text-foreground">Transaction Ledger</p>
                    </div>
                    {selected.transactions.length === 0 ? (
                      <p className="p-6 text-sm text-muted-foreground font-medium text-center">No transactions yet.</p>
                    ) : (
                      <div className="divide-y divide-border/50">
                        {selected.transactions.slice().reverse().map((tx) => {
                          const c = TX_CONFIG[tx.type as TxType] || TX_CONFIG.DEPOSIT;
                          const TxIcon = c.icon;
                          return (
                            <div key={tx.id} className="px-6 py-4 flex items-center gap-4 hover:bg-muted/20 transition-colors">
                              <div className={`w-10 h-10 rounded-xl ${c.bg} ${c.text} flex items-center justify-center shrink-0 shadow-sm`}>
                                <TxIcon className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-foreground truncate">{tx.description}</p>
                                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mt-1">{new Date(tx.createdAt).toLocaleDateString()} · {tx.authorizedBy?.name || 'System'}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className={`text-sm font-black tabular-nums ${tx.type === 'WITHDRAWAL' ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                  {c.sign}{new Intl.NumberFormat('en-GB', { style: 'currency', currency: selected.currency }).format(tx.amount)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-border/50 rounded-3xl">
                  <div className="w-20 h-20 bg-muted/50 rounded-full flex items-center justify-center mb-6">
                    <FileText className="w-10 h-10 text-muted-foreground opacity-50" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground">Select a Ledger</h3>
                  <p className="text-sm text-muted-foreground mt-2 max-w-[250px] font-medium">
                    Choose a client trust account from the list to view transactions or record new activity.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Reconcile Tab */}
      {tab === 'reconcile' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto space-y-8">
          <div className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-8 shadow-sm">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Scale className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">Three-Way Reconciliation</h2>
              <p className="text-sm font-medium text-muted-foreground mt-2">
                Reconcile the physical bank statement balance against the aggregate client ledgers.
              </p>
            </div>
            
            <form onSubmit={runReconcile} className="space-y-6">
              <div>
                <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 text-center">
                  Ending Bank Statement Balance
                </label>
                <div className="relative max-w-sm mx-auto">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-black text-muted-foreground">£</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={bankBalance}
                    onChange={(e) => setBankBalance(e.target.value)}
                    className="w-full pl-9 pr-4 py-4 rounded-2xl border-2 border-input bg-background text-xl font-black text-center text-foreground focus:outline-none focus:ring-4 focus:ring-primary/20 focus:border-primary shadow-sm"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={reconciling || !bankBalance}
                className="w-full max-w-sm mx-auto flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-4 text-sm font-bold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all"
              >
                {reconciling ? 'Reconciling...' : 'Run Reconciliation'}
              </button>
            </form>

            <AnimatePresence>
              {reconcileResult && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-8 pt-8 border-t border-border/50">
                  <div className={`p-6 rounded-2xl border ${reconcileResult.matched ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-900/20' : 'bg-red-50 border-red-200 dark:bg-red-900/20'}`}>
                    <div className="flex items-center gap-3 mb-6">
                      {reconcileResult.matched ? <CheckCircle className="w-6 h-6 text-emerald-600" /> : <AlertTriangle className="w-6 h-6 text-red-600" />}
                      <h3 className={`text-lg font-bold ${reconcileResult.matched ? 'text-emerald-800 dark:text-emerald-400' : 'text-red-800 dark:text-red-400'}`}>
                        {reconcileResult.matched ? 'Reconciliation Successful' : 'Discrepancy Found'}
                      </h3>
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-muted-foreground">Bank Statement</span>
                        <span className="font-bold text-foreground">£{reconcileResult.bankBalance.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm font-medium">
                        <span className="text-muted-foreground">Client Ledgers (Sum)</span>
                        <span className="font-bold text-foreground">£{reconcileResult.clientLedgerTotal.toFixed(2)}</span>
                      </div>
                      <div className="h-px bg-border/50 w-full" />
                      <div className="flex justify-between items-center text-sm">
                        <span className="font-bold text-foreground uppercase tracking-widest text-[11px]">Variance</span>
                        <span className={`font-black ${reconcileResult.discrepancy === 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                          £{Math.abs(reconcileResult.discrepancy).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}

      {/* New Account Modal Overlay */}
      <AnimatePresence>
        {showNewAccount && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setShowNewAccount(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} className="relative w-full max-w-md bg-card border border-border shadow-2xl rounded-3xl p-7">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-foreground">New Trust Account</h3>
                <button onClick={() => setShowNewAccount(false)} className="text-muted-foreground hover:text-foreground bg-muted p-1.5 rounded-full"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={createAccount} className="space-y-5">
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Client ID (CRM Link)</label>
                  <input required value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. CLI-001" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Client Name</label>
                  <input required value={clientName} onChange={(e) => setClientName(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. Acme Corp" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Matter ID (Optional)</label>
                  <input value={matterId} onChange={(e) => setMatterId(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm" placeholder="e.g. MAT-102" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Currency</label>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-input bg-background text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary shadow-sm">
                    <option value="GBP">GBP (£)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
                <button type="submit" disabled={creatingAccount || !clientId || !clientName} className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all mt-4">
                  {creatingAccount ? 'Opening Account...' : 'Open Trust Account'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
