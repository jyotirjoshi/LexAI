'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { PortalMessenger } from '@/components/portal/PortalMessenger';

interface PortalDeadline {
  id: string;
  title: string;
  dueDate: string;
  priority: string;
  status: string;
}

interface PortalDocument {
  id: string;
  originalName: string;
  summary?: string | null;
  createdAt: string;
  sharedWithClientAt?: string | null;
  signatureStatus?: string;
}

interface PortalMessage {
  id: string;
  subject: string;
  from: string;
  to?: string | null;
  direction: string;
  body: string;
  importedAt: string;
}

interface PortalHome {
  portalToken: {
    firmName: string;
    client: { id: string; name: string; email?: string | null } | null;
    matter: { id: string; title: string; status: string; type: string; jurisdiction?: string | null; description?: string | null } | null;
    expiresAt: string;
  };
  matter: { id: string; title: string; status: string; type: string; jurisdiction?: string | null; description?: string | null } | null;
  deadlines: PortalDeadline[];
  documents: PortalDocument[];
  messages: PortalMessage[];
}

function severityClass(status: string): string {
  switch (status.toUpperCase()) {
    case 'OPEN':
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PENDING':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'CLOSED':
    case 'COMPLETED':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export default function PortalMatterPage() {
  const params = useParams();
  const token = useMemo(() => String(params.token || ''), [params.token]);
  const [home, setHome] = useState<PortalHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    async function initialize() {
      if (!token) return;

      setLoading(true);
      setError('');

      const authResponse = await fetch(`/api/portal/auth?token=${encodeURIComponent(token)}`);
      if (!authResponse.ok) {
        setError('Invalid or expired portal link.');
        setLoading(false);
        return;
      }

      const homeResponse = await fetch('/api/portal/home', { credentials: 'include' });
      if (!homeResponse.ok) {
        setError('Unable to load portal data.');
        setLoading(false);
        return;
      }

      const data = (await homeResponse.json()) as PortalHome;
      setHome(data);
      setLoading(false);
    }

    initialize();
  }, [token]);

  async function sendMessage(payload: { subject: string; message: string }) {
    if (!payload.message.trim()) return;

    setSending(true);
    const response = await fetch('/api/portal/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const homeResponse = await fetch('/api/portal/home', { credentials: 'include' });
      if (homeResponse.ok) {
        setHome((await homeResponse.json()) as PortalHome);
      }
    }
    setSending(false);
  }

  if (loading) {
    return <div className="rounded-3xl border border-black/5 bg-white/80 p-8 text-sm text-slate-500 shadow-sm">Loading secure portal...</div>;
  }

  if (error) {
    return <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-sm text-red-700">{error}</div>;
  }

  if (!home) {
    return null;
  }

  const matter = home.matter || home.portalToken.matter;

  return (
    <div className="space-y-6">
      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4 rounded-3xl border border-black/5 bg-white/80 p-8 shadow-[0_18px_60px_rgba(15,23,42,0.08)] backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Matter overview</p>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-3xl font-bold text-slate-900">{matter?.title || 'Client portal'}</h2>
              <p className="mt-2 text-sm text-slate-600">{home.portalToken.firmName}</p>
            </div>
            {matter && <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${severityClass(matter.status)}`}>{matter.status}</span>}
          </div>
          {matter?.description && <p className="max-w-3xl text-sm leading-7 text-slate-600">{matter.description}</p>}
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Matters</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{matter?.type || 'General'}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Jurisdiction</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{matter?.jurisdiction || 'Not specified'}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Access expires</p>
              <p className="mt-2 text-lg font-semibold text-slate-900">{new Date(home.portalToken.expiresAt).toLocaleDateString()}</p>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-3xl border border-black/5 bg-slate-900 p-8 text-white shadow-[0_18px_60px_rgba(15,23,42,0.18)]">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-300">Upcoming deadlines</p>
          {home.deadlines.length === 0 ? (
            <p className="text-sm text-slate-300">No non-confidential deadlines are currently shared.</p>
          ) : (
            <div className="space-y-3">
              {home.deadlines.map((deadline) => (
                <div key={deadline.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{deadline.title}</p>
                    <span className="rounded-full bg-white/10 px-2 py-1 text-[11px] uppercase tracking-[0.16em]">{deadline.priority}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">Due {new Date(deadline.dueDate).toLocaleDateString()} · {deadline.status}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-3xl border border-black/5 bg-white/80 p-8 shadow-[0_18px_60px_rgba(15,23,42,0.08)] backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Shared documents</p>
          <div className="mt-4 space-y-3">
            {home.documents.map((document) => (
              <div key={document.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{document.originalName}</p>
                    <p className="mt-1 text-xs text-slate-500">Shared {document.sharedWithClientAt ? new Date(document.sharedWithClientAt).toLocaleDateString() : 'recently'}</p>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600">
                    {document.signatureStatus || 'NONE'}
                  </span>
                </div>
                {document.summary && <p className="mt-3 text-sm leading-6 text-slate-600">{document.summary}</p>}
              </div>
            ))}
            {home.documents.length === 0 && <p className="text-sm text-slate-500">No documents have been shared yet.</p>}
          </div>
        </div>

        <PortalMessenger messages={home.messages} sending={sending} onSend={sendMessage} />
      </section>
    </div>
  );
}
