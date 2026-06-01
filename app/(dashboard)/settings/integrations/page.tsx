'use client';

import { Card } from '@/components/ui/Card';
import CalendarConnect from '@/components/integrations/CalendarConnect';

export default function IntegrationsSettingsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Integrations</h1>
        <p className="text-sm text-gray-500">Connect Google or Microsoft calendars and sync court dates from your matters.</p>
      </div>

      <Card>
        <CalendarConnect />
      </Card>
    </div>
  );
}