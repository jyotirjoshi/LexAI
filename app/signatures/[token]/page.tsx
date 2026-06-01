'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';

interface SignatureRequestDetails {
  id: string;
  status: string;
  recipients: Array<{ name?: string; email?: string; signedAt?: string }>;
  document?: { originalName?: string | null } | null;
}

export default function SignaturePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [data, setData] = useState<SignatureRequestDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({ signerName: '', signerEmail: '', signatureText: '' });

  async function load() {
    const res = await fetch(`/api/signatures/${token}`);
    if (res.ok) {
      const json = await res.json();
      setData(json.signatureRequest);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function submitSignature(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/signatures/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const json = await res.json().catch(() => ({}));
    setMessage(res.ok ? 'Signature recorded.' : json.error || 'Signature failed');
    if (res.ok) {
      await load();
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-2xl rounded-xl bg-white p-6 shadow-card text-sm text-gray-500">Loading signing page...</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader title="Sign Document" subtitle={data?.document?.originalName || 'Document'} />
        <p className="text-sm text-gray-500">Status: {data?.status}</p>
        <form className="mt-4 space-y-3" onSubmit={submitSignature}>
          <input className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" placeholder="Your name" value={form.signerName} onChange={(e) => setForm((prev) => ({ ...prev, signerName: e.target.value }))} />
          <input className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" placeholder="Your email" value={form.signerEmail} onChange={(e) => setForm((prev) => ({ ...prev, signerEmail: e.target.value }))} />
          <textarea className="min-h-[120px] w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" placeholder="Type your signature acknowledgement" value={form.signatureText} onChange={(e) => setForm((prev) => ({ ...prev, signatureText: e.target.value }))} />
          <Button type="submit">Sign</Button>
        </form>
        {message && <p className="mt-3 text-sm text-gray-500">{message}</p>}
      </Card>
      <Card>
        <CardHeader title="Recipients" />
        <div className="space-y-2 text-sm text-gray-600">
          {data?.recipients?.map((recipient, index) => (
            <div key={`${recipient.email || index}`} className="rounded-lg border border-gray-200 p-3">
              <p className="font-medium text-navy-800">{recipient.name || recipient.email || 'Recipient'}</p>
              <p className="text-xs text-gray-500">{recipient.email || 'No email'} · {recipient.signedAt ? `Signed ${new Date(recipient.signedAt).toLocaleString()}` : 'Pending'}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}