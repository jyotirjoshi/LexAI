'use client';

import { useEffect, useState } from 'react';

export default function MFASetup() {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function setup() {
      const res = await fetch('/api/auth/mfa/setup', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setQrDataUrl(data.qrDataUrl || '');
        setBackupCodes(data.backupCodes || []);
      }
      setLoading(false);
    }

    setup();
  }, []);

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setVerifying(true);
    setMessage('');

    const res = await fetch('/api/auth/mfa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });

    if (res.ok) {
      setMessage('MFA enabled successfully.');
    } else {
      const data = await res.json().catch(() => ({}));
      setMessage(data.error || 'Verification failed.');
    }

    setVerifying(false);
  }

  if (loading) {
    return <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">Preparing MFA setup...</div>;
  }

  return (
    <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-xl font-bold text-navy-800">Multi-Factor Authentication</h2>
        <p className="mt-1 text-sm text-gray-500">Scan the QR code with Google Authenticator, Authy, or another TOTP app.</p>
      </div>

      {qrDataUrl && <img src={qrDataUrl} alt="MFA QR code" className="h-56 w-56 rounded-xl border border-gray-200 bg-white p-3" />}

      <div>
        <p className="text-sm font-semibold text-navy-800">Backup Codes</p>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          {backupCodes.map((backupCode) => (
            <code key={backupCode} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">{backupCode}</code>
          ))}
        </div>
      </div>

      <form onSubmit={verifyCode} className="space-y-3">
        <label className="block space-y-2 text-sm">
          <span className="font-medium text-gray-700">Verification Code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-lg border border-gray-200 px-4 py-2.5"
            placeholder="123456"
            inputMode="numeric"
          />
        </label>
        <button type="submit" disabled={verifying} className="rounded-lg bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {verifying ? 'Verifying...' : 'Enable MFA'}
        </button>
      </form>

      {message && <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">{message}</div>}
    </div>
  );
}
