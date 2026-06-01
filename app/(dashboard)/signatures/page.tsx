'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';

interface SignatureRequest {
  id: string;
  signingToken: string;
  status: string;
  provider: string;
  recipients: string;
  createdAt: string;
  document?: { id: string; originalName?: string | null; signatureStatus?: string | null } | null;
  createdBy?: { name?: string | null; email?: string | null } | null;
}

export default function SignaturesPage() {
  const [requests, setRequests] = useState<SignatureRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ documentId: '', provider: 'INTERNAL', recipients: '[]' });

  async function load() {
    setLoading(true);
    const res = await fetch('/api/signatures');
    if (res.ok) {
      const data = await res.json();
      setRequests(data.signatureRequests || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function createRequest(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/signatures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        documentId: form.documentId,
        provider: form.provider,
        recipients: JSON.parse(form.recipients || '[]'),
      }),
    });

    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? `Signing link: ${data.signingUrl}` : data.error || 'Failed to create request');
    if (res.ok) {
      setForm({ documentId: '', provider: 'INTERNAL', recipients: '[]' });
      await load();
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">E-Signatures</h1>
        <p className="text-sm text-gray-500">Create signature requests and track completion status.</p>
      </div>

      {message && <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="New Signature Request" subtitle="Recipients should be supplied as JSON array of name/email objects." />
          <form className="space-y-3" onSubmit={createRequest}>
            <input className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" placeholder="Document ID" value={form.documentId} onChange={(e) => setForm((prev) => ({ ...prev, documentId: e.target.value }))} />
            <select className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" value={form.provider} onChange={(e) => setForm((prev) => ({ ...prev, provider: e.target.value }))}>
              <option value="INTERNAL">Internal</option>
              <option value="DOCUSIGN">DocuSign</option>
              <option value="DOCUSEAL">DocuSeal</option>
            </select>
            <textarea className="min-h-[140px] w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" value={form.recipients} onChange={(e) => setForm((prev) => ({ ...prev, recipients: e.target.value }))} />
            <Button type="submit">Create Request</Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Recent Requests" subtitle="Monitor request status and open the signing link." />
          {loading ? (
            <p className="text-sm text-gray-500">Loading requests...</p>
          ) : (
            <div className="space-y-3">
              {requests.map((request) => (
                <div key={request.id} className="rounded-xl border border-gray-200 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy-800">{request.document?.originalName || request.document?.id || 'Document'}</p>
                      <p className="text-xs text-gray-500">{request.provider} · {request.createdBy?.name || request.createdBy?.email || 'Unknown creator'}</p>
                    </div>
                    <span className="rounded-full bg-navy-50 px-2 py-1 text-xs font-semibold text-navy-700">{request.status}</span>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">Created {new Date(request.createdAt).toLocaleString()}</p>
                  <a className="mt-3 inline-block rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700" href={`/signatures/${request.signingToken}`}>Open signing page</a>
                </div>
              ))}
              {requests.length === 0 && <p className="text-sm text-gray-500">No signature requests yet.</p>}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}