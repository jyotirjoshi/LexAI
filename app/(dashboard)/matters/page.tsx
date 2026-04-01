'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatDateShort, getMatterTypeLabel, getStatusColor } from '@/lib/utils';
import { MATTER_TYPES } from '@/types';

interface Matter {
  id: string;
  title: string;
  type: string;
  status: string;
  clientName: string;
  jurisdiction?: string;
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
  _count?: { documents: number; deadlines: number; timeEntries: number };
}

export default function MattersPage() {
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [formData, setFormData] = useState({
    title: '',
    type: 'LITIGATION',
    clientName: '',
    jurisdiction: 'New York',
    description: '',
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchMatters();
  }, []);

  async function fetchMatters() {
    try {
      const res = await fetch('/api/matters');
      if (res.ok) {
        const data = await res.json();
        setMatters(data.matters || []);
      }
    } catch {
      console.error('Failed to fetch matters');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/matters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        const data = await res.json();
        setMatters((prev) => [data.matter, ...prev]);
        setShowCreateModal(false);
        setFormData({ title: '', type: 'LITIGATION', clientName: '', jurisdiction: 'New York', description: '' });
      }
    } catch {
      console.error('Failed to create matter');
    } finally {
      setCreating(false);
    }
  }

  const filtered = matters.filter((m) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (typeFilter !== 'all' && m.type !== typeFilter) return false;
    return true;
  });

  const stats = {
    open: matters.filter((m) => m.status === 'OPEN').length,
    active: matters.filter((m) => ['ACTIVE', 'IN_PROGRESS'].includes(m.status)).length,
    closed: matters.filter((m) => m.status === 'CLOSED').length,
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Matters</h1>
          <p className="text-gray-500 text-sm mt-1">Manage all your legal matters and deadlines</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Matter
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Open', value: stats.open, color: 'text-green-600', bg: 'bg-green-50', status: 'OPEN' },
          { label: 'Active', value: stats.active, color: 'text-blue-600', bg: 'bg-blue-50', status: 'ACTIVE' },
          { label: 'Closed', value: stats.closed, color: 'text-gray-600', bg: 'bg-gray-50', status: 'CLOSED' },
        ].map((stat) => (
          <button
            key={stat.status}
            onClick={() => setStatusFilter(statusFilter === stat.status ? 'all' : stat.status)}
            className={`p-5 rounded-xl border-2 transition-all text-left ${
              statusFilter === stat.status
                ? 'border-navy-800 bg-navy-50'
                : 'border-gray-100 bg-white hover:border-gray-200'
            } shadow-card`}
          >
            <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
            <p className="text-sm text-gray-500 mt-1">{stat.label}</p>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-navy-800"
        >
          <option value="all">All Types</option>
          {MATTER_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
        {(statusFilter !== 'all' || typeFilter !== 'all') && (
          <button
            onClick={() => { setStatusFilter('all'); setTypeFilter('all'); }}
            className="text-sm text-navy-600 hover:text-navy-800 underline"
          >
            Clear filters
          </button>
        )}
        <span className="ml-auto text-sm text-gray-500">{filtered.length} matter{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Matters Table */}
      {loading ? (
        <div className="bg-white rounded-xl shadow-card p-6 space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-gray-100 rounded animate-pulse"></div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-card p-16 text-center">
          <svg className="w-16 h-16 mx-auto mb-4 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <p className="text-gray-500 font-medium">No matters found</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-4 text-navy-600 hover:underline text-sm"
          >
            Create your first matter →
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="text-left py-3.5 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Matter</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Client</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Docs</th>
                <th className="text-left py-3.5 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Updated</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((matter) => (
                <tr key={matter.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                  <td className="py-4 px-5">
                    <Link href={`/matters/${matter.id}`} className="font-semibold text-navy-800 hover:underline line-clamp-1">
                      {matter.title}
                    </Link>
                    {matter.jurisdiction && (
                      <p className="text-xs text-gray-400 mt-0.5">{matter.jurisdiction}</p>
                    )}
                  </td>
                  <td className="py-4 px-4 text-gray-700">{matter.clientName}</td>
                  <td className="py-4 px-4 text-gray-500">{getMatterTypeLabel(matter.type)}</td>
                  <td className="py-4 px-4">
                    <span className={`badge border ${getStatusColor(matter.status)}`}>
                      {matter.status}
                    </span>
                  </td>
                  <td className="py-4 px-4 text-gray-500">
                    {matter._count?.documents ?? 0}
                  </td>
                  <td className="py-4 px-4 text-gray-400 text-xs">{formatDateShort(matter.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Matter Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-navy-800">Create New Matter</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Matter Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                  required
                  placeholder="e.g., Smith v. Jones Contract Dispute"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData((p) => ({ ...p, type: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                  >
                    {MATTER_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Jurisdiction</label>
                  <select
                    value={formData.jurisdiction}
                    onChange={(e) => setFormData((p) => ({ ...p, jurisdiction: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
                  >
                    {['New York', 'California', 'Texas', 'Florida', 'Delaware', 'Federal'].map((j) => (
                      <option key={j} value={j}>{j}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Client Name *</label>
                <input
                  type="text"
                  value={formData.clientName}
                  onChange={(e) => setFormData((p) => ({ ...p, clientName: e.target.value }))}
                  required
                  placeholder="Client or company name"
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  rows={3}
                  placeholder="Brief description of the matter..."
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2.5 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {creating ? (
                    <>
                      <svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Creating...
                    </>
                  ) : (
                    'Create Matter'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
