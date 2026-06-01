'use client';

import { useMemo, useState } from 'react';
import { diffWordsWithSpace } from 'diff';

interface VersionItem {
  id: string;
  versionNumber: number;
  filename: string;
  size: number;
  createdAt: string;
  changeNote?: string | null;
  content?: string | null;
  uploader?: { name?: string | null; email?: string | null } | null;
}

interface VersionHistoryProps {
  documentId: string;
  versions: VersionItem[];
}

function renderDiff(beforeText: string, afterText: string) {
  const parts = diffWordsWithSpace(beforeText, afterText);
  return parts.map((part, index) => {
    if (part.added) {
      return <ins key={index} className="rounded bg-emerald-100 px-0.5 text-emerald-800 no-underline">{part.value}</ins>;
    }

    if (part.removed) {
      return <del key={index} className="rounded bg-rose-100 px-0.5 text-rose-700">{part.value}</del>;
    }

    return <span key={index}>{part.value}</span>;
  });
}

export default function VersionHistory({ documentId, versions }: VersionHistoryProps) {
  const sortedVersions = useMemo(() => [...versions].sort((a, b) => b.versionNumber - a.versionNumber), [versions]);
  const [compareLeft, setCompareLeft] = useState(sortedVersions[0]?.id || '');
  const [compareRight, setCompareRight] = useState(sortedVersions[1]?.id || sortedVersions[0]?.id || '');
  const [restoring, setRestoring] = useState(false);

  const leftVersion = sortedVersions.find((version) => version.id === compareLeft) || sortedVersions[0];
  const rightVersion = sortedVersions.find((version) => version.id === compareRight) || sortedVersions[1] || sortedVersions[0];

  async function restoreVersion(versionId: string) {
    setRestoring(true);
    const res = await fetch(`/api/documents/${documentId}/versions/${versionId}/restore`, {
      method: 'POST',
    });

    if (res.ok) {
      window.location.reload();
    }

    setRestoring(false);
  }

  if (sortedVersions.length === 0) {
    return <p className="text-sm text-gray-500">No version history yet.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-3">
          {sortedVersions.map((version) => (
            <div key={version.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-navy-800">Version {version.versionNumber}</p>
                  <p className="text-xs text-gray-500">{new Date(version.createdAt).toLocaleString()} · {version.uploader?.name || version.uploader?.email || 'Unknown uploader'}</p>
                </div>
                <button onClick={() => restoreVersion(version.id)} disabled={restoring} className="rounded-lg border border-navy-200 px-3 py-1.5 text-xs font-semibold text-navy-800 disabled:opacity-50">
                  Restore
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500">{version.changeNote || 'Version snapshot'}</p>
            </div>
          ))}
        </div>

        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-gray-700">Compare from</span>
              <select className="w-full rounded-lg border border-gray-200 px-3 py-2" value={compareLeft} onChange={(e) => setCompareLeft(e.target.value)}>
                {sortedVersions.map((version) => <option key={version.id} value={version.id}>Version {version.versionNumber}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-gray-700">Compare to</span>
              <select className="w-full rounded-lg border border-gray-200 px-3 py-2" value={compareRight} onChange={(e) => setCompareRight(e.target.value)}>
                {sortedVersions.map((version) => <option key={version.id} value={version.id}>Version {version.versionNumber}</option>)}
              </select>
            </label>
          </div>

          <div className="rounded-lg border border-gray-100 bg-gray-50 p-4 text-sm leading-7 text-gray-700 whitespace-pre-wrap">
            {leftVersion && rightVersion ? renderDiff(leftVersion.content || '', rightVersion.content || '') : 'Select two versions to compare.'}
          </div>
        </div>
      </div>
    </div>
  );
}
