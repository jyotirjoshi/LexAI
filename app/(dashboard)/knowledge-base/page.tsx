'use client';

import { useEffect, useState } from 'react';

interface KnowledgeDoc {
  id: string;
  title: string;
  status: string;
  practiceArea?: string | null;
  tags: string[];
  chunkCount: number;
  createdAt: string;
}

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ title: '', practiceArea: '', tags: '', content: '' });
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    const res = await fetch(`/api/knowledge-base${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Failed to load knowledge documents.');
      return;
    }
    const data = await res.json();
    setDocs(data.documents || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.title.trim() && !file) {
      setError('Please provide a title or select a file to auto-fill title.');
      return;
    }

    if (!form.content.trim() && !file) {
      setError('Please paste content or attach a supported file.');
      return;
    }

    setLoading(true);

    try {
      const payloadTitle = form.title.trim() || file?.name || '';
      let res: Response;

      if (file) {
        const fd = new FormData();
        fd.append('title', payloadTitle);
        fd.append('practiceArea', form.practiceArea);
        fd.append('tags', JSON.stringify(form.tags.split(',').map((t) => t.trim()).filter(Boolean)));
        fd.append('content', form.content);
        fd.append('file', file);

        res = await fetch('/api/knowledge-base', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch('/api/knowledge-base', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            title: payloadTitle,
            tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
          }),
        });
      }

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || 'Upload & indexing failed.');
        return;
      }

      setSuccess('Document uploaded and indexed successfully.');
      setForm({ title: '', practiceArea: '', tags: '', content: '' });
      setFile(null);
      await load();
    } catch {
      setError('Network error while uploading. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 dark:text-slate-100">Knowledge Base</h1>
        <p className="text-sm text-gray-500">Firm precedents, templates, and playbooks powering global RAG across AI calls.</p>
      </div>

      <form onSubmit={submit} className="grid gap-3 rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
        {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {success && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{success}</p>}
        <div className="grid gap-3 md:grid-cols-3">
          <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Practice area" value={form.practiceArea} onChange={(e) => setForm({ ...form, practiceArea: e.target.value })} />
          <input className="rounded-lg border px-3 py-2 text-sm" placeholder="Tags (comma separated)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </div>
        <input
          type="file"
          accept=".pdf,.docx,.doc,.txt,.md,.markdown,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
          className="rounded-lg border px-3 py-2 text-sm"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <textarea className="rounded-lg border px-3 py-2 text-sm" rows={6} placeholder="Paste precedent/playbook content..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <div className="flex justify-end">
          <button disabled={loading} className="rounded-lg bg-navy-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{loading ? 'Uploading & Indexing...' : 'Upload & Index'}</button>
        </div>
      </form>

      <div className="rounded-xl bg-white p-5 shadow-card dark:bg-slate-900">
        <div className="mb-3 flex gap-2">
          <input className="flex-1 rounded-lg border px-3 py-2 text-sm" placeholder="Search knowledge base" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button onClick={load} className="rounded-lg border px-3 py-2 text-sm">Search</button>
        </div>

        <div className="space-y-3">
          {docs.map((doc) => (
            <div key={doc.id} className="rounded-lg border border-gray-100 p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium text-navy-800 dark:text-slate-100">{doc.title}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs ${doc.status === 'INDEXED' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{doc.status.toLowerCase()}</span>
              </div>
              <p className="mt-1 text-xs text-gray-500">{doc.practiceArea || 'General'} · {doc.chunkCount} chunks</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {(doc.tags || []).map((tag) => <span key={tag} className="rounded-full bg-navy-50 px-2 py-0.5 text-xs text-navy-700">{tag}</span>)}
              </div>
            </div>
          ))}
          {docs.length === 0 && <p className="text-sm text-gray-500">No indexed documents yet.</p>}
        </div>
      </div>
    </div>
  );
}
