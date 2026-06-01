'use client';

import { useEffect, useState } from 'react';

interface LogEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  userId?: string | null;
  createdAt: string;
  metadata: string;
}

export default function AuditSettingsPage() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');

  async function load() {
    const res = await fetch('/api/settings/audit');
    if (res.status === 403) {
      setError('Only Admin can view audit logs.');
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setLogs(data.logs || []);
  }

  useEffect(() => {
    load();
  }, []);

  const filteredLogs = logs.filter((log) => {
    const searchable = [log.action, log.resourceType, log.resourceId || '', log.userId || '', log.metadata || ''].join(' ').toLowerCase();
    const matchesQuery = !query.trim() || searchable.includes(query.toLowerCase());
    const matchesAction = !actionFilter || log.action === actionFilter;
    const matchesResource = !resourceFilter || log.resourceType === resourceFilter;
    return matchesQuery && matchesAction && matchesResource;
  });

  const actionOptions = Array.from(new Set(logs.map((log) => log.action))).sort();
  const resourceOptions = Array.from(new Set(logs.map((log) => log.resourceType))).sort();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Security & Audit Logs</h1>
          <p className="text-sm text-gray-500">Tracks AI actions, document views/downloads, and workflow activity.</p>
        </div>
        <a href="/api/settings/audit?format=csv" className="rounded-lg border px-3 py-2 text-sm">Export CSV</a>
      </div>

      <div className="grid gap-3 rounded-xl bg-white p-4 shadow-card md:grid-cols-[1.4fr_0.8fr_0.8fr] dark:bg-slate-900">
        <input
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          placeholder="Search action, resource, user, metadata"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select className="rounded-lg border border-gray-200 px-3 py-2 text-sm" value={actionFilter} onChange={(event) => setActionFilter(event.target.value)}>
          <option value="">All actions</option>
          {actionOptions.map((action) => <option key={action}>{action}</option>)}
        </select>
        <select className="rounded-lg border border-gray-200 px-3 py-2 text-sm" value={resourceFilter} onChange={(event) => setResourceFilter(event.target.value)}>
          <option value="">All resource types</option>
          {resourceOptions.map((resource) => <option key={resource}>{resource}</option>)}
        </select>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl bg-white p-4 shadow-card">
          <p className="text-xs uppercase tracking-wide text-gray-500">Visible logs</p>
          <p className="mt-2 text-2xl font-bold text-navy-800">{filteredLogs.length}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-card">
          <p className="text-xs uppercase tracking-wide text-gray-500">Actions filtered</p>
          <p className="mt-2 text-2xl font-bold text-navy-800">{actionFilter || 'All'}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-card">
          <p className="text-xs uppercase tracking-wide text-gray-500">Resource filtered</p>
          <p className="mt-2 text-2xl font-bold text-navy-800">{resourceFilter || 'All'}</p>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                <th className="px-2 py-2">Time</th>
                <th className="px-2 py-2">Action</th>
                <th className="px-2 py-2">Resource</th>
                <th className="px-2 py-2">User</th>
                <th className="px-2 py-2">Metadata</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr key={log.id} className="border-b border-gray-50 align-top">
                  <td className="px-2 py-2 text-xs">{new Date(log.createdAt).toLocaleString()}</td>
                  <td className="px-2 py-2">{log.action}</td>
                  <td className="px-2 py-2">{log.resourceType}:{log.resourceId || '-'}</td>
                  <td className="px-2 py-2">{log.userId || '-'}</td>
                  <td className="px-2 py-2 text-xs text-gray-600">{log.metadata}</td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td className="px-2 py-4 text-center text-sm text-gray-500" colSpan={5}>No logs found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
