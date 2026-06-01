'use client';

import { useTheme } from 'next-themes';
import Sidebar from '@/components/nav/Sidebar';
import CommandPalette from '@/components/nav/CommandPalette';
import GlobalAssistantPanel from '@/components/ai/GlobalAssistantPanel';
import { AppUIProvider, useAppUI } from '@/components/providers/AppUIProvider';

interface DashboardShellProps {
  children: React.ReactNode;
  user: {
    name?: string | null;
    email?: string | null;
    role?: string;
    firmName?: string;
  };
}

function ShellBody({ children, user }: DashboardShellProps) {
  const { theme, setTheme } = useTheme();
  const { setAssistantOpen, sidebarCollapsed, setSidebarCollapsed, setCommandPaletteOpen } = useAppUI();

  return (
    <div className="flex h-screen overflow-hidden bg-legal-bg dark:bg-slate-950">
      <Sidebar
        userName={user.name || 'User'}
        firmName={user.firmName || 'Your Firm'}
        userEmail={user.email || ''}
        userRole={user.role || 'ATTORNEY'}
        collapsed={sidebarCollapsed}
        onToggleAssistant={() => setAssistantOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="h-14 shrink-0 border-b border-gray-200 bg-white px-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-full items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button className="rounded-md border border-gray-300 px-2 py-1 text-xs dark:border-slate-600 dark:text-slate-100" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
                {sidebarCollapsed ? 'Expand' : 'Collapse'}
              </button>
              <button className="rounded-md border border-gray-300 px-2 py-1 text-xs dark:border-slate-600 dark:text-slate-100" onClick={() => setCommandPaletteOpen(true)}>
                Cmd/Ctrl + K
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                className="rounded-md border border-gray-300 px-2 py-1 text-xs dark:border-slate-600 dark:text-slate-100"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              >
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
              <button className="rounded-md bg-navy-800 px-2 py-1 text-xs text-white" onClick={() => setAssistantOpen(true)}>
                Ask AI
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>

      <CommandPalette />
      <GlobalAssistantPanel />
    </div>
  );
}

export default function DashboardShell(props: DashboardShellProps) {
  return (
    <AppUIProvider>
      <ShellBody {...props} />
    </AppUIProvider>
  );
}
