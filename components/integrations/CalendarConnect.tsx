'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';

interface CalendarConnection {
  id: string;
  provider: string;
  syncStatus: string;
  syncMode: string;
  lastSyncAt?: string | null;
  lastError?: string | null;
  user?: { name?: string | null; email?: string | null } | null;
}

export default function CalendarConnect() {
  const [connections, setConnections] = useState<CalendarConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [disconnecting, setDisconnecting] = useState('');

  async function load() {
    setLoading(true);
    const response = await fetch('/api/integrations/calendar');
    if (response.ok) {
      const data = await response.json();
      setConnections(data.connections || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function syncConnection(connectionId: string, direction: 'push' | 'pull' = 'push') {
    setMessage('');
    const response = await fetch('/api/integrations/calendar/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, direction }),
    });

    if (response.ok) {
      setMessage('Calendar sync complete.');
      await load();
      return;
    }

    const error = await response.json().catch(() => ({}));
    setMessage(error.details || error.error || 'Sync failed');
  }

  async function disconnectConnection(connectionId: string) {
    setMessage('');
    setDisconnecting(connectionId);
    const response = await fetch(`/api/integrations/calendar/connection/${connectionId}`, { method: 'DELETE' });
    if (response.ok) {
      setMessage('Calendar disconnected.');
      await load();
    } else {
      const error = await response.json().catch(() => ({}));
      setMessage(error.error || 'Disconnect failed');
    }
    setDisconnecting('');
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-navy-800">Connect Calendar</h2>
        <p className="mt-1 text-sm text-gray-500">Authorize Google or Microsoft to sync deadlines and availability.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700" href="/api/integrations/calendar/google/connect?returnTo=/settings/integrations">Connect Google</a>
          <a className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700" href="/api/integrations/calendar/microsoft/connect?returnTo=/settings/integrations">Connect Microsoft</a>
        </div>
      </div>

      {message && <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-navy-800">Current Connections</h2>
        {loading ? (
          <p className="mt-3 text-sm text-gray-500">Loading connections...</p>
        ) : (
          <div className="mt-3 space-y-3">
            {connections.map((connection) => (
              <div key={connection.id} className="rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-navy-800 capitalize">{connection.provider}</p>
                    <p className="text-xs text-gray-500">{connection.user?.name || connection.user?.email || 'Connected user'}</p>
                  </div>
                  <span className="rounded-full bg-navy-50 px-2 py-1 text-xs font-semibold text-navy-700">{connection.syncStatus}</span>
                </div>
                <p className="mt-2 text-xs text-gray-500">Mode: {connection.syncMode}</p>
                <p className="text-xs text-gray-500">Last sync: {connection.lastSyncAt ? new Date(connection.lastSyncAt).toLocaleString() : 'Never'}</p>
                {connection.lastError && <p className="mt-2 text-xs text-red-600">{connection.lastError}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => syncConnection(connection.id, 'push')}>Sync Deadlines</Button>
                  <Button size="sm" variant="outline" onClick={() => syncConnection(connection.id, 'pull')}>Pull Events</Button>
                  <Button size="sm" variant="outline" onClick={() => disconnectConnection(connection.id)} disabled={disconnecting === connection.id}>
                    {disconnecting === connection.id ? 'Disconnecting...' : 'Disconnect'}
                  </Button>
                </div>
              </div>
            ))}
            {connections.length === 0 && <p className="text-sm text-gray-500">No calendar connections yet.</p>}
          </div>
        )}
      </div>
    </div>
  );
}