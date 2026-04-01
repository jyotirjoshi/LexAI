'use client';

import { useState, useEffect } from 'react';
import { formatCurrency } from '@/lib/utils';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';

interface Analytics {
  kpis: { revenue: number; billableHours: number; activeMatters: number; newClients: number; pendingIntakes: number };
  revenueByMonth: { month: string; revenue: number }[];
  hoursByType: { type: string; count: number }[];
  matterStatusDist: { status: string; count: number }[];
  topMatters: { id: string; title: string; clientName: string; hours: number; revenue: number; status: string }[];
  utilization: number;
}

const COLORS = ['#1e3a5f', '#c9a227', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const STATUS_COLORS: Record<string, string> = {
  OPEN: '#3b82f6', ACTIVE: '#10b981', IN_PROGRESS: '#c9a227', CLOSED: '#6b7280', ON_HOLD: '#ef4444',
};

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-8 bg-gray-200 rounded w-48 animate-pulse"></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-xl p-6 shadow-card animate-pulse h-28"></div>)}
        </div>
      </div>
    );
  }

  if (!data) return <div className="text-center py-20 text-gray-400">Failed to load analytics.</div>;

  const statusData = data.matterStatusDist.map((s) => ({ name: s.status, value: s.count, color: STATUS_COLORS[s.status] || '#6b7280' }));

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Analytics & Reporting</h1>
          <p className="text-gray-500 text-sm mt-1">Firm-wide performance intelligence</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Export Report
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Revenue (6mo)', value: formatCurrency(data.kpis.revenue), icon: '💰', color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Billable Hours', value: `${data.kpis.billableHours}h`, icon: '⏱', color: 'text-navy-600', bg: 'bg-navy-50' },
          { label: 'Active Matters', value: data.kpis.activeMatters, icon: '⚖️', color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Clients', value: data.kpis.newClients, icon: '👤', color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Pending Intakes', value: data.kpis.pendingIntakes, icon: '📋', color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-xl shadow-card p-5">
            <div className={`w-10 h-10 ${kpi.bg} rounded-lg flex items-center justify-center text-xl mb-3`}>{kpi.icon}</div>
            <div className={`text-2xl font-bold ${kpi.color}`}>{kpi.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{kpi.label}</div>
          </div>
        ))}
      </div>

      {/* Utilization Banner */}
      <div className="bg-navy-800 rounded-xl p-5 text-white flex items-center justify-between">
        <div>
          <div className="text-sm text-navy-200">Billable Utilization Rate</div>
          <div className="text-3xl font-bold mt-1">{data.utilization}%</div>
          <div className="text-xs text-navy-300 mt-1">{data.utilization >= 75 ? 'Excellent — above industry benchmark' : data.utilization >= 60 ? 'Good — near industry benchmark (75%)' : 'Below benchmark — review time capture'}</div>
        </div>
        <div className="relative w-24 h-24">
          <svg className="w-24 h-24 -rotate-90" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3.5" />
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#c9a227" strokeWidth="3.5"
              strokeDasharray={`${data.utilization} ${100 - data.utilization}`} strokeLinecap="round" />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-lg font-bold">{data.utilization}%</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Revenue by Month */}
        <div className="md:col-span-2 bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">Revenue — Last 6 Months</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data.revenueByMonth} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => [formatCurrency(v), 'Revenue']} />
              <Bar dataKey="revenue" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Matter Status */}
        <div className="bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-4">Matter Status</h2>
          {statusData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                  {statusData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v: number, name: string) => [v, name]} />
                <Legend iconSize={10} iconType="circle" formatter={(v) => <span className="text-xs">{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-56 flex items-center justify-center text-gray-400 text-sm">No matter data</div>
          )}
        </div>
      </div>

      {/* Hours by Matter Type */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <h2 className="text-base font-semibold text-navy-800 mb-4">Matters by Practice Area</h2>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data.hoursByType} layout="vertical" margin={{ left: 80, right: 20 }}>
            <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="type" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={120} />
            <Tooltip />
            <Bar dataKey="count" fill="#c9a227" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Top Matters Table */}
      <div className="bg-white rounded-xl shadow-card overflow-hidden">
        <div className="p-5 border-b border-gray-100">
          <h2 className="text-base font-semibold text-navy-800">Top Matters by Activity</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                {['Matter', 'Client', 'Status', 'Hours', 'Revenue'].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.topMatters.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-8 text-center text-gray-400 text-sm">No matter data yet</td></tr>
              ) : (
                data.topMatters.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-4 text-sm font-medium text-navy-800">{m.title}</td>
                    <td className="px-5 py-4 text-sm text-gray-600">{m.clientName}</td>
                    <td className="px-5 py-4">
                      <span className={`badge border text-xs ${STATUS_COLORS[m.status] ? '' : ''}`}
                        style={{ backgroundColor: (STATUS_COLORS[m.status] || '#6b7280') + '20', color: STATUS_COLORS[m.status] || '#6b7280', borderColor: (STATUS_COLORS[m.status] || '#6b7280') + '40' }}>
                        {m.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-gray-700">{m.hours}h</td>
                    <td className="px-5 py-4 text-sm font-medium text-green-600">{formatCurrency(m.revenue)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
