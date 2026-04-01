'use client';

import { useState } from 'react';
import { formatCurrency } from '@/lib/utils';

interface Matter {
  id: string;
  title: string;
  clientName: string;
}

interface TimeLoggerProps {
  matters: Matter[];
  onSubmit: (data: TimeEntryData) => Promise<void>;
  submitting?: boolean;
}

export interface TimeEntryData {
  matterId: string;
  description: string;
  hours: number;
  rate: number;
  narrative: string;
  billable: boolean;
  date: string;
}

export function TimeLogger({ matters, onSubmit, submitting = false }: TimeLoggerProps) {
  const [formData, setFormData] = useState({
    matterId: '',
    description: '',
    hours: '',
    rate: '350',
    billable: true,
    date: new Date().toISOString().split('T')[0],
  });
  const [narrative, setNarrative] = useState('');
  const [generatingNarrative, setGeneratingNarrative] = useState(false);

  async function generateNarrative() {
    if (!formData.description.trim() || generatingNarrative) return;
    setGeneratingNarrative(true);
    try {
      const matter = matters.find((m) => m.id === formData.matterId);
      const res = await fetch('/api/billing/narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: formData.description,
          matter: matter?.title || 'General',
          hours: parseFloat(formData.hours) || 1,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNarrative(data.narrative);
      }
    } catch {
      console.error('Narrative generation failed');
    } finally {
      setGeneratingNarrative(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.matterId || !formData.hours) return;

    await onSubmit({
      matterId: formData.matterId,
      description: formData.description,
      hours: parseFloat(formData.hours),
      rate: parseFloat(formData.rate),
      narrative: narrative || formData.description,
      billable: formData.billable,
      date: formData.date,
    });

    setFormData({
      matterId: '',
      description: '',
      hours: '',
      rate: '350',
      billable: true,
      date: new Date().toISOString().split('T')[0],
    });
    setNarrative('');
  }

  const estimatedAmount = formData.billable && formData.hours
    ? parseFloat(formData.hours) * parseFloat(formData.rate)
    : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Matter *</label>
        <select
          value={formData.matterId}
          onChange={(e) => setFormData((p) => ({ ...p, matterId: e.target.value }))}
          required
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 bg-white"
        >
          <option value="">Select matter...</option>
          {matters.map((m) => (
            <option key={m.id} value={m.id}>{m.title}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
        <input
          type="date"
          value={formData.date}
          onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Description *</label>
        <textarea
          value={formData.description}
          onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
          required
          rows={3}
          placeholder="What did you work on?"
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-sm font-medium text-gray-700">Billing Narrative</label>
          <button
            type="button"
            onClick={generateNarrative}
            disabled={!formData.description.trim() || generatingNarrative}
            className="text-xs text-navy-600 hover:text-navy-800 font-medium flex items-center gap-1 disabled:opacity-50"
          >
            {generatingNarrative ? (
              <>
                <svg className="w-3 h-3 spinner" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Generating...
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                AI Generate
              </>
            )}
          </button>
        </div>
        <textarea
          value={narrative}
          onChange={(e) => setNarrative(e.target.value)}
          rows={3}
          placeholder="AI-generated billing narrative will appear here..."
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800 resize-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Hours *</label>
          <input
            type="number"
            value={formData.hours}
            onChange={(e) => setFormData((p) => ({ ...p, hours: e.target.value }))}
            required
            min="0.1"
            step="0.1"
            max="24"
            placeholder="0.0"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Rate ($/hr)</label>
          <input
            type="number"
            value={formData.rate}
            onChange={(e) => setFormData((p) => ({ ...p, rate: e.target.value }))}
            min="0"
            step="10"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-navy-800"
          />
        </div>
      </div>

      {estimatedAmount > 0 && (
        <div className="p-3 bg-green-50 rounded-lg border border-green-100 flex justify-between text-sm">
          <span className="text-green-700">Billable amount</span>
          <span className="font-bold text-green-800">{formatCurrency(estimatedAmount)}</span>
        </div>
      )}

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={formData.billable}
          onChange={(e) => setFormData((p) => ({ ...p, billable: e.target.checked }))}
          className="w-4 h-4 rounded accent-navy-800"
        />
        <span className="text-sm text-gray-700 font-medium">Billable time</span>
      </label>

      <button
        type="submit"
        disabled={submitting || !formData.matterId || !formData.hours}
        className="w-full py-3 bg-navy-800 text-white rounded-lg text-sm font-semibold hover:bg-navy-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <svg className="w-4 h-4 spinner" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Saving...
          </>
        ) : (
          'Log Time Entry'
        )}
      </button>
    </form>
  );
}
