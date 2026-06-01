'use client';

import { useState } from 'react';

export default function PortalLandingPage() {
  const [clientId, setClientId] = useState('');
  const [matterId, setMatterId] = useState('');
  const [email, setEmail] = useState('');
  const [link, setLink] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLink('');

    const res = await fetch('/api/portal/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, matterId, email }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Could not generate portal link');
      return;
    }

    setLink(data.link || '');
    setSent(Boolean(data.sent));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="space-y-6 rounded-3xl border border-black/5 bg-white/75 p-8 shadow-[0_18px_60px_rgba(15,23,42,0.08)] backdrop-blur">
        <div className="space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Secure client portal</p>
          <h2 className="max-w-xl text-4xl font-bold tracking-tight text-slate-900">Send a one-time link and keep client communications off email.</h2>
          <p className="max-w-2xl text-base leading-7 text-slate-600">
            Clients can use the portal to review matter progress, messages, and shared documents without a password.
          </p>
        </div>

        <form onSubmit={sendLink} className="space-y-4 rounded-2xl border border-black/5 bg-slate-50/90 p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="space-y-2 text-sm">
              <span className="font-medium text-slate-700">Client ID</span>
              <input className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3" value={clientId} onChange={(e) => setClientId(e.target.value)} />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium text-slate-700">Matter ID</span>
              <input className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3" value={matterId} onChange={(e) => setMatterId(e.target.value)} />
            </label>
            <label className="space-y-2 text-sm">
              <span className="font-medium text-slate-700">Client Email</span>
              <input className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">
              Send portal link
            </button>
            <p className="text-sm text-slate-500">The link expires in 7 days and can be used once.</p>
          </div>

          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {link && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {sent ? 'Magic link sent.' : 'Email delivery not configured; copy this link manually.'} {link}
            </div>
          )}
        </form>
      </section>

      <aside className="space-y-4 rounded-3xl border border-black/5 bg-slate-900 p-8 text-white shadow-[0_18px_60px_rgba(15,23,42,0.18)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-300">Portal benefits</p>
        <ul className="space-y-3 text-sm leading-6 text-slate-200">
          <li>• Matter status, deadlines, and documents in one place.</li>
          <li>• Secure attorney-client messaging with encrypted storage.</li>
          <li>• Shared documents tracked with audit-friendly views.</li>
          <li>• No passwords for clients to remember.</li>
        </ul>
      </aside>
    </div>
  );
}
