'use client';

import { useEffect, useState } from 'react';
import { formatCurrency } from '@/lib/utils';

interface AccountingReports {
  accountsReceivable: {
    summary: { Current: number; '1-30': number; '31-60': number; '61-90': number; '90+': number; total: number };
    items: Array<{ id: string; invoiceNo: string; clientName: string; matterTitle: string; amount: number; dueDate: string; daysPastDue: number; bucket: string; status: string }>;
  };
  matterProfitability: Array<{ matterId: string; title: string; revenue: number; cost: number; profit: number; wipHours: number; billedHours: number; realizationRate: number }>;
  wipReport: Array<{ id: string; matterTitle: string; attorney: string; description: string; hours: number; rate: number; value: number }>;
  realizationByAttorney: Array<{ userId: string; name: string; workedHours: number; billedHours: number; billedValue: number; wipValue: number; realizationRate: number }>;
}

export default function AccountingPage() {
  const [reports, setReports] = useState<AccountingReports | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ar' | 'profitability' | 'wip' | 'realization'>('ar');

  useEffect(() => {
    async function load() {
      const res = await fetch('/api/accounting/reports');
      if (res.ok) {
        setReports(await res.json());
      }
      setLoading(false);
    }

    load();
  }, []);

  if (loading) {
    return <div className="rounded-xl bg-white p-6 shadow-card text-sm text-gray-500">Loading accounting reports...</div>;
  }

  if (!reports) {
    return <div className="rounded-xl bg-white p-6 shadow-card text-sm text-gray-500">No accounting data available.</div>;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold text-navy-800">Accounting Hub</h1>
          <p className="mt-2 text-sm text-gray-500">Aged receivables, profitability, WIP, and realization reporting.</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/accounting/export/xero" className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700">Export Xero</a>
          <a href="/api/accounting/export/quickbooks" className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700">Export QuickBooks</a>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-gray-200">
        {[
          ['ar', 'Accounts Receivable Aging'],
          ['profitability', 'Matter Profitability'],
          ['wip', 'WIP Report'],
          ['realization', 'Realization Rate'],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setActiveTab(value as typeof activeTab)}
            className={`px-4 py-3 text-sm font-medium ${activeTab === value ? 'tab-active' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'ar' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-5">
            {Object.entries(reports.accountsReceivable.summary).map(([bucket, amount]) => (
              <div key={bucket} className="rounded-xl bg-white p-5 shadow-card">
                <p className="text-xs uppercase tracking-wide text-gray-500">{bucket}</p>
                <p className="mt-2 text-2xl font-bold text-navy-800">{formatCurrency(amount)}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-white p-5 shadow-card overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                  <th className="px-2 py-2">Invoice</th>
                  <th className="px-2 py-2">Client</th>
                  <th className="px-2 py-2">Matter</th>
                  <th className="px-2 py-2">Bucket</th>
                  <th className="px-2 py-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                {reports.accountsReceivable.items.map((invoice) => (
                  <tr key={invoice.id} className="border-b border-gray-50">
                    <td className="px-2 py-2">{invoice.invoiceNo}</td>
                    <td className="px-2 py-2">{invoice.clientName}</td>
                    <td className="px-2 py-2">{invoice.matterTitle}</td>
                    <td className="px-2 py-2">{invoice.bucket}</td>
                    <td className="px-2 py-2">{formatCurrency(invoice.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'profitability' && (
        <div className="rounded-xl bg-white p-5 shadow-card overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                <th className="px-2 py-2">Matter</th>
                <th className="px-2 py-2">Revenue</th>
                <th className="px-2 py-2">Cost</th>
                <th className="px-2 py-2">Profit</th>
                <th className="px-2 py-2">Realization</th>
              </tr>
            </thead>
            <tbody>
              {reports.matterProfitability.map((row) => (
                <tr key={row.matterId} className="border-b border-gray-50">
                  <td className="px-2 py-2">{row.title}</td>
                  <td className="px-2 py-2">{formatCurrency(row.revenue)}</td>
                  <td className="px-2 py-2">{formatCurrency(row.cost)}</td>
                  <td className="px-2 py-2">{formatCurrency(row.profit)}</td>
                  <td className="px-2 py-2">{row.realizationRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'wip' && (
        <div className="rounded-xl bg-white p-5 shadow-card overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                <th className="px-2 py-2">Matter</th>
                <th className="px-2 py-2">Attorney</th>
                <th className="px-2 py-2">Description</th>
                <th className="px-2 py-2">Hours</th>
                <th className="px-2 py-2">Value</th>
              </tr>
            </thead>
            <tbody>
              {reports.wipReport.map((row) => (
                <tr key={row.id} className="border-b border-gray-50">
                  <td className="px-2 py-2">{row.matterTitle}</td>
                  <td className="px-2 py-2">{row.attorney}</td>
                  <td className="px-2 py-2">{row.description}</td>
                  <td className="px-2 py-2">{row.hours.toFixed(1)}</td>
                  <td className="px-2 py-2">{formatCurrency(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'realization' && (
        <div className="rounded-xl bg-white p-5 shadow-card overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                <th className="px-2 py-2">Attorney</th>
                <th className="px-2 py-2">Worked Hours</th>
                <th className="px-2 py-2">Billed Hours</th>
                <th className="px-2 py-2">Billed Value</th>
                <th className="px-2 py-2">Realization</th>
              </tr>
            </thead>
            <tbody>
              {reports.realizationByAttorney.map((row) => (
                <tr key={row.userId} className="border-b border-gray-50">
                  <td className="px-2 py-2">{row.name}</td>
                  <td className="px-2 py-2">{row.workedHours.toFixed(1)}</td>
                  <td className="px-2 py-2">{row.billedHours.toFixed(1)}</td>
                  <td className="px-2 py-2">{formatCurrency(row.billedValue)}</td>
                  <td className="px-2 py-2">{row.realizationRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
