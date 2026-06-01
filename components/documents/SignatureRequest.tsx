'use client';

import { useState } from 'react';

interface RecipientInput {
  name: string;
  email: string;
  role?: string;
}

interface SignatureRequestProps {
  documentId: string;
  documentName: string;
  onCreated?: (payload: { signingUrl?: string; signatureRequestId?: string }) => void;
}

function parseRecipients(raw: string): RecipientInput[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => ({
        name: String(entry?.name || '').trim(),
        email: String(entry?.email || '').trim(),
        role: String(entry?.role || 'SIGNER').trim() || 'SIGNER',
      }))
      .filter((entry) => entry.email);
  } catch {
    return [];
  }
}

export default function SignatureRequest({ documentId, documentName, onCreated }: SignatureRequestProps) {
  const [provider, setProvider] = useState('DOCUSEAL');
  const [recipients, setRecipients] = useState('[{"name":"","email":"","role":"SIGNER"}]');
  const [message, setMessage] = useState('');
  const [signingUrl, setSigningUrl] = useState('');
  const [sending, setSending] = useState(false);

  async function sendRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setMessage('');
    setSigningUrl('');

    const payload = {
      documentId,
      provider,
      recipients: parseRecipients(recipients),
    };

    const response = await fetch('/api/esignature/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.error || 'Failed to create signature request');
      setSending(false);
      return;
    }

    setSigningUrl(data.signingUrl || '');
    setMessage('Signature request created.');
    onCreated?.(data);
    setSending(false);
  }

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-card">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">E-signature</p>
        <h3 className="mt-1 text-base font-semibold text-navy-800">Send {documentName} for signature</h3>
      </div>

      <form className="space-y-3" onSubmit={sendRequest}>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-gray-700">Provider</span>
          <select className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" value={provider} onChange={(event) => setProvider(event.target.value)}>
            <option value="DOCUSEAL">DocuSeal</option>
            <option value="DOCUSIGN">DocuSign</option>
            <option value="INTERNAL">Internal</option>
          </select>
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-medium text-gray-700">Recipients JSON</span>
          <textarea
            className="min-h-[120px] w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
            value={recipients}
            onChange={(event) => setRecipients(event.target.value)}
          />
        </label>

        <button type="submit" disabled={sending} className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {sending ? 'Sending...' : 'Create signature request'}
        </button>
      </form>

      {message && <p className="text-sm text-gray-600">{message}</p>}
      {signingUrl && (
        <a className="inline-flex rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700" href={signingUrl} target="_blank" rel="noreferrer">
          Open signing link
        </a>
      )}
    </div>
  );
}