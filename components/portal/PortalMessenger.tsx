'use client';

import { useState } from 'react';

interface PortalMessage {
  id: string;
  subject: string;
  from: string;
  direction: string;
  body: string;
  importedAt: string;
}

interface PortalMessengerProps {
  messages: PortalMessage[];
  onSend: (payload: { subject: string; message: string }) => Promise<void>;
  sending?: boolean;
}

export function PortalMessenger({ messages, onSend, sending = false }: PortalMessengerProps) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!message.trim()) return;

    await onSend({ subject, message });
    setSubject('');
    setMessage('');
  }

  return (
    <div className="space-y-6 rounded-3xl border border-black/5 bg-white/80 p-8 shadow-[0_18px_60px_rgba(15,23,42,0.08)] backdrop-blur">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Secure messages</p>
        <div className="mt-4 max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {messages.map((entry) => (
            <div key={entry.id} className={`rounded-2xl border p-4 ${entry.direction === 'INBOUND' ? 'border-slate-200 bg-slate-50' : 'border-blue-200 bg-blue-50'}`}>
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-slate-900">{entry.subject}</p>
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{entry.direction}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {entry.from} · {new Date(entry.importedAt).toLocaleString()}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{entry.body}</p>
            </div>
          ))}
          {messages.length === 0 && <p className="text-sm text-slate-500">No messages yet.</p>}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-900">Send a secure message</p>
        <input
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
        <textarea
          className="min-h-[120px] w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          placeholder="Write your message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <button type="submit" disabled={sending} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">
          {sending ? 'Sending...' : 'Send message'}
        </button>
      </form>
    </div>
  );
}