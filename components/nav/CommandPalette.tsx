'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { useAppUI } from '@/components/providers/AppUIProvider';

interface MatterHit {
  id: string;
  title: string;
  clientName: string;
}

interface DocumentHit {
  id: string;
  originalName: string;
}

const baseRoutes = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/documents', label: 'Documents' },
  { href: '/matters', label: 'Matters' },
  { href: '/knowledge-base', label: 'Knowledge Base' },
  { href: '/due-diligence', label: 'Due Diligence' },
  { href: '/litigation', label: 'Litigation' },
  { href: '/workflows', label: 'Workflows' },
  { href: '/portal', label: 'Client Portal' },
  { href: '/settings/audit', label: 'Audit Logs' },
];

export default function CommandPalette() {
  const router = useRouter();
  const { commandPaletteOpen, setCommandPaletteOpen } = useAppUI();
  const [query, setQuery] = useState('');
  const [matterHits, setMatterHits] = useState<MatterHit[]>([]);
  const [documentHits, setDocumentHits] = useState<DocumentHit[]>([]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      if (isCmdK) {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  const routes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseRoutes;
    return baseRoutes.filter((r) => r.label.toLowerCase().includes(q) || r.href.includes(q));
  }, [query]);

  useEffect(() => {
    async function runSearch() {
      if (!query.trim()) {
        setMatterHits([]);
        setDocumentHits([]);
        return;
      }
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) return;
      const data = await res.json();
      setMatterHits(data.matters || []);
      setDocumentHits(data.documents || []);
    }

    runSearch();
  }, [query]);

  if (!commandPaletteOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/40 p-4 md:p-20" onClick={() => setCommandPaletteOpen(false)}>
      <div className="mx-auto max-w-xl rounded-xl border border-gray-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <Command className="w-full">
          <div className="border-b border-gray-100 px-3 py-2">
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search pages..."
              className="w-full bg-transparent px-2 py-2 text-sm outline-none"
            />
          </div>
          <Command.List className="max-h-96 overflow-y-auto p-2">
            <Command.Empty className="px-3 py-4 text-sm text-gray-500">No results</Command.Empty>
            <Command.Group heading="Navigation" className="text-xs text-gray-500">
              {routes.map((item) => (
                <Command.Item
                  key={item.href}
                  value={`${item.label} ${item.href}`}
                  onSelect={() => {
                    setCommandPaletteOpen(false);
                    router.push(item.href);
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm data-[selected=true]:bg-navy-50"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-gray-400">{item.href}</span>
                </Command.Item>
              ))}
            </Command.Group>

            {(matterHits.length > 0 || documentHits.length > 0) && (
              <Command.Group heading="Global Search" className="text-xs text-gray-500">
                {matterHits.map((item) => (
                  <Command.Item
                    key={`matter-${item.id}`}
                    value={`matter ${item.title} ${item.clientName}`}
                    onSelect={() => {
                      setCommandPaletteOpen(false);
                      router.push(`/matters/${item.id}`);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm data-[selected=true]:bg-navy-50"
                  >
                    <span>{item.title}</span>
                    <span className="text-xs text-gray-400">matter</span>
                  </Command.Item>
                ))}

                {documentHits.map((item) => (
                  <Command.Item
                    key={`doc-${item.id}`}
                    value={`document ${item.originalName}`}
                    onSelect={() => {
                      setCommandPaletteOpen(false);
                      router.push(`/documents/${item.id}`);
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm data-[selected=true]:bg-navy-50"
                  >
                    <span>{item.originalName}</span>
                    <span className="text-xs text-gray-400">document</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
