'use client';

import { useEffect, useState } from 'react';

interface Matter {
  id: string;
  title: string;
  clientName: string;
  status: string;
}

interface Client {
  id: string;
  name: string;
  email?: string | null;
}

interface PortalToken {
  id: string;
  token: string;
  matterId?: string | null;
  clientId?: string | null;
  expiresAt: string;
  usedAt?: string | null;
  createdAt: string;
  client?: { name?: string | null; email?: string | null } | null;
  matter?: { title?: string | null } | null;
}

export default function PortalManagementPage() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [tokens, setTokens] = useState<PortalToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [generatedLink, setGeneratedLink] = useState('');

  // Form state
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedMatterId, setSelectedMatterId] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [sendEmail, setSendEmail] = useState(true);

  async function load() {
    setLoading(true);
    const [mattersRes, tokensRes] = await Promise.all([
      fetch('/api/matters'),
      fetch('/api/portal'),
    ]);

    if (mattersRes.ok) {
      const data = await mattersRes.json();
      setMatters(data.matters || []);
    }

    if (tokensRes.ok) {
      const data = await tokensRes.json();
      setTokens(data.tokens || data.shares || []);
    }

    // Load clients
    try {
      const clientsRes = await fetch('/api/intake');
      if (clientsRes.ok) {
        const data = await clientsRes.json();
        // Extract unique clients from intakes
        const clientMap = new Map<string, Client>();
        for (const intake of (data.intakes || [])) {
          if (intake.clientId && intake.client) {
            clientMap.set(intake.clientId, { id: intake.clientId, name: intake.client.name, email: intake.client.email });
          }
        }
        setClients(Array.from(clientMap.values()));
      }
    } catch {
      // clients optional
    }

    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  // Auto-fill email when client is selected
  useEffect(() => {
    const client = clients.find((c) => c.id === selectedClientId);
    if (client?.email) setClientEmail(client.email);
  }, [selectedClientId, clients]);

  async function generatePortalLink(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClientId || !clientEmail) {
      setMessage('Client ID and email are required.');
      setMessageType('error');
      return;
    }

    setSending(true);
    setMessage('');
    setGeneratedLink('');

    const res = await fetch('/api/portal/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: selectedClientId,
        matterId: selectedMatterId || null,
        email: clientEmail,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setMessage(data.error || 'Failed to generate portal link.');
      setMessageType('error');
      setSending(false);
      return;
    }

    setGeneratedLink(data.link || '');
    setMessage(
      data.sent
        ? `Portal link sent to ${data.recipient}. Link expires in 7 days.`
        : `Portal link generated. Email sending not configured — copy the link below.`
    );
    setMessageType('success');
    await load();
    setSending(false);
  }

  async function revokeToken(tokenId: string) {
    const res = await fetch(`/api/portal/${tokenId}`, { method: 'DELETE' });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
    }
  }

  const activeTokens = tokens.filter((t) => !t.usedAt && new Date(t.expiresAt) > new Date());
  const expiredTokens = tokens.filter((t) => t.usedAt || new Date(t.expiresAt) <= new Date());

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800">Client Portal</h1>
        <p className="text-sm text-gray-500 mt-1">
          Generate secure magic-link portals for clients to view matter status, documents, and send messages — no password required.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        {/* Generate link form */}
        <div className="rounded-xl bg-white p-6 shadow-card">
          <h2 className="text-base font-semibold text-navy-800 mb-1">Generate Portal Access</h2>
          <p className="text-xs text-gray-500 mb-5">
            A time-limited magic link is emailed to the client. No account or password needed.
          </p>

          <form onSubmit={generatePortalLink} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Client</label>
              {clients.length > 0 ? (
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800"
                >
                  <option value="">Select a client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}{c.email ? ` (${c.email})` : ''}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Client ID"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Client Email *</label>
              <input
                type="email"
                required
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@example.com"
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Matter (optional)</label>
              <select
                value={selectedMatterId}
                onChange={(e) => setSelectedMatterId(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800"
              >
                <option value="">All matters for this client</option>
                {matters.map((m) => (
                  <option key={m.id} value={m.id}>{m.title} — {m.clientName}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
                className="rounded"
              />
              Send magic link via email automatically
            </label>

            <button
              type="submit"
              disabled={sending || !selectedClientId || !clientEmail}
              className="flex items-center gap-2 px-5 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 disabled:opacity-50 transition-colors"
            >
              {sending ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Generating...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  Generate Portal Link
                </>
              )}
            </button>
          </form>

          {message && (
            <div className={`mt-4 rounded-lg border px-4 py-3 text-sm ${messageType === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
              {message}
            </div>
          )}

          {generatedLink && (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-medium text-gray-700">Portal link (copy to share manually):</p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={generatedLink}
                  className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-mono text-gray-700"
                />
                <button
                  onClick={() => navigator.clipboard.writeText(generatedLink)}
                  className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
        </div>

        {/* How it works */}
        <div className="rounded-xl bg-slate-900 p-6 text-white">
          <h2 className="text-base font-semibold mb-4">How the portal works</h2>
          <div className="space-y-4">
            {[
              { step: '1', title: 'Generate link', desc: 'A unique, time-limited token is created and emailed to the client.' },
              { step: '2', title: 'Client clicks link', desc: 'The magic link authenticates them instantly — no password required.' },
              { step: '3', title: 'Secure access', desc: 'Client sees matter status, shared documents, deadlines, and can send messages.' },
              { step: '4', title: 'Expires automatically', desc: 'Links expire after 7 days. Generate a new one at any time.' },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold">{item.step}</span>
                <div>
                  <p className="font-semibold text-sm">{item.title}</p>
                  <p className="text-xs text-slate-300 mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
            <strong className="text-white">GDPR note:</strong> Portal messages are stored encrypted and never transmitted via email body — only a notification is sent. This meets UK GDPR requirements for secure client communication.
          </div>
        </div>
      </div>

      {/* Active tokens */}
      <div className="rounded-xl bg-white p-6 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-navy-800">Active Portal Links</h2>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">{activeTokens.length} active</span>
        </div>

        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : activeTokens.length === 0 ? (
          <p className="text-sm text-gray-500">No active portal links. Generate one above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                  <th className="px-2 py-2">Client</th>
                  <th className="px-2 py-2">Matter</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">Expires</th>
                  <th className="px-2 py-2">Link</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {activeTokens.map((t) => (
                  <tr key={t.id} className="border-b border-gray-50 align-middle">
                    <td className="px-2 py-2 font-medium">{t.client?.name || '—'}</td>
                    <td className="px-2 py-2 text-gray-600">{t.matter?.title || 'All matters'}</td>
                    <td className="px-2 py-2 text-xs text-gray-500">{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td className="px-2 py-2 text-xs text-gray-500">{new Date(t.expiresAt).toLocaleDateString()}</td>
                    <td className="px-2 py-2">
                      <button
                        onClick={() => navigator.clipboard.writeText(`${window.location.origin}/portal/${t.token}`)}
                        className="text-xs text-navy-600 hover:underline"
                      >
                        Copy link
                      </button>
                    </td>
                    <td className="px-2 py-2">
                      <button
                        onClick={() => revokeToken(t.id)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Revoke
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Expired / used tokens */}
      {expiredTokens.length > 0 && (
        <div className="rounded-xl bg-white p-6 shadow-card">
          <h2 className="text-base font-semibold text-navy-800 mb-4">
            Expired / Used Links
            <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500">{expiredTokens.length}</span>
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                  <th className="px-2 py-2">Client</th>
                  <th className="px-2 py-2">Matter</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {expiredTokens.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-gray-50 text-gray-500">
                    <td className="px-2 py-2">{t.client?.name || '—'}</td>
                    <td className="px-2 py-2">{t.matter?.title || 'All matters'}</td>
                    <td className="px-2 py-2 text-xs">{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td className="px-2 py-2 text-xs">{t.usedAt ? 'Used' : 'Expired'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
