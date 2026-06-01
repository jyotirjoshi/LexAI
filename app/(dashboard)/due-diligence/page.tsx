'use client';

import { useEffect, useMemo, useState } from 'react';

interface Project {
  id: string;
  name: string;
  dealType: string;
  status: string;
  reportData?: string | null;
}

interface Doc {
  id: string;
  originalName: string;
}

export default function DueDiligencePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [dealType, setDealType] = useState('M&A');
  const [report, setReport] = useState<Record<string, unknown> | null>(null);

  async function load() {
    const [pRes, dRes] = await Promise.all([fetch('/api/due-diligence'), fetch('/api/documents')]);
    if (pRes.ok) {
      const data = await pRes.json();
      setProjects(data.projects || []);
    }
    if (dRes.ok) {
      const data = await dRes.json();
      setDocuments(data.documents || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/due-diligence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dealType }),
    });
    if (res.ok) {
      setName('');
      await load();
    }
  }

  async function runAnalysis() {
    if (!selectedProject || selectedDocs.length === 0) return;
    const res = await fetch('/api/due-diligence', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: selectedProject, documentIds: selectedDocs }),
    });
    if (res.ok) {
      const data = await res.json();
      setReport(data.report || null);
      await load();
    }
  }

  const selectedProjectObject = useMemo(() => projects.find((p) => p.id === selectedProject), [projects, selectedProject]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Due Diligence</h1>
        <p className="text-sm text-gray-500">Bulk-analyze transaction documents and generate structured risk reports.</p>
      </div>

      <form onSubmit={createProject} className="grid gap-3 rounded-xl bg-white p-5 shadow-card dark:bg-slate-900 md:grid-cols-4">
        <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Deal type" value={dealType} onChange={(e) => setDealType(e.target.value)} />
        <button className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white">Create DD Project</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Projects</h2>
          <div className="space-y-2">
            {projects.map((p) => (
              <button key={p.id} onClick={() => setSelectedProject(p.id)} className={`w-full rounded-lg border p-3 text-left ${selectedProject === p.id ? 'border-navy-500 bg-navy-50' : 'border-gray-100'}`}>
                <p className="font-medium">{p.name}</p>
                <p className="text-xs text-gray-500">{p.dealType} · {p.status}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Document Set</h2>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {documents.map((doc) => (
              <label key={doc.id} className="flex items-center gap-2 rounded border border-gray-100 p-2 text-sm">
                <input
                  type="checkbox"
                  checked={selectedDocs.includes(doc.id)}
                  onChange={(e) => {
                    if (e.target.checked) setSelectedDocs((prev) => [...prev, doc.id]);
                    else setSelectedDocs((prev) => prev.filter((id) => id !== doc.id));
                  }}
                />
                <span>{doc.originalName}</span>
              </label>
            ))}
          </div>
          <button onClick={runAnalysis} className="mt-3 w-full rounded-lg bg-gold-600 px-4 py-2 text-sm font-semibold text-white">Run Cross-Document Analysis</button>
          <button
            className="mt-2 w-full rounded-lg border px-4 py-2 text-sm"
            onClick={async () => {
              const targetProjectId = selectedProject || selectedProjectObject?.id;
              if (!targetProjectId) return;

              const res = await fetch(`/api/due-diligence/export?projectId=${targetProjectId}`);
              if (!res.ok) return;

              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'due-diligence-report.pdf';
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export PDF
          </button>
        </div>
      </div>

      {(report || selectedProjectObject?.reportData) && (
        <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold">Structured DD Report</h2>
          <pre className="overflow-x-auto rounded bg-slate-900 p-4 text-xs text-slate-100">{JSON.stringify(report || JSON.parse(selectedProjectObject?.reportData || '{}'), null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
