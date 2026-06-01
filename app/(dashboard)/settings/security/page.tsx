import MFASetup from '@/components/auth/MFASetup';

export default function SecuritySettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Security Settings</h1>
        <p className="text-sm text-gray-500">Configure multi-factor authentication for your account.</p>
      </div>

      <MFASetup />
    </div>
  );
}
