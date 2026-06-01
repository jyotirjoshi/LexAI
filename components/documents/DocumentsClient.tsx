'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, FileText, Search, Filter, ShieldAlert, Cpu, FileBox, File, ChevronRight, X, Loader2 } from 'lucide-react';
import { formatDateShort, formatFileSize, truncateText } from '@/lib/utils';

interface Document {
  id: string;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  summary?: string;
  riskScore?: number;
  matterId?: string;
  matter?: { title: string };
  createdAt: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function DocumentsClient() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [searchResults, setSearchResults] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [extractionPhase, setExtractionPhase] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch('/api/documents');
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } catch {
      console.error('Failed to fetch documents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const res = await fetch(`/api/documents/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.documents || []);
      }
    } finally {
      setSearching(false);
    }
  }

  async function handleFileUpload(files: FileList | null) {
    if (!files || files.length === 0) return;

    const file = files[0];
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];

    if (!allowedTypes.includes(file.type) && !file.name.endsWith('.pdf') && !file.name.endsWith('.docx')) {
      setError('Only PDF and DOCX files are supported.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File must be smaller than 10MB.');
      return;
    }

    setError('');
    setUploading(true);
    setUploadProgress(10);
    setExtractionPhase('Uploading file to secure storage...');

    // Simulate progress
    const interval = setInterval(() => {
      setUploadProgress(p => {
        if (p < 40) { setExtractionPhase('OCR text extraction running...'); return p + 5; }
        if (p < 70) { setExtractionPhase('AI entity recognition in progress...'); return p + 2; }
        if (p < 90) { setExtractionPhase('Calculating structural risk score...'); return p + 1; }
        return p;
      });
    }, 500);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Upload failed');
      }

      clearInterval(interval);
      setUploadProgress(100);
      setExtractionPhase('AI analysis complete!');
      await fetchDocuments();
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 2000);
    } catch (err) {
      clearInterval(interval);
      setError(err instanceof Error ? err.message : 'Upload failed');
      setUploading(false);
      setUploadProgress(0);
    }
  }

  const filteredDocs = documents.filter((doc) => {
    if (filter === 'all') return true;
    const score = doc.riskScore ?? 0;
    if (filter === 'high') return score > 60;
    if (filter === 'medium') return score > 30 && score <= 60;
    if (filter === 'low') return score <= 30;
    return true;
  });

  const visibleDocs = searchQuery.trim() ? searchResults : filteredDocs;

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-indigo-500/20">
            <Cpu className="w-6 h-6 text-white" />
          </span>
          <div>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">AI Document Intelligence</h1>
            <p className="text-sm font-medium text-muted-foreground mt-1">Semantic search and automated risk extraction</p>
          </div>
        </div>
      </motion.div>

      {/* AI Drag & Drop Zone */}
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative">
        <div
          className={`relative overflow-hidden rounded-3xl border-2 border-dashed transition-all duration-300 ${
            dragOver 
              ? 'border-primary bg-primary/5 scale-[1.02]' 
              : uploading 
                ? 'border-primary/30 bg-primary/5'
                : 'border-border/50 bg-card/50 backdrop-blur-md hover:border-primary/50 hover:bg-muted/30 cursor-pointer'
          }`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFileUpload(e.dataTransfer.files); }}
          onClick={() => { if (!uploading) document.getElementById('file-input')?.click(); }}
        >
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx,.doc"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files)}
            disabled={uploading}
          />
          
          <div className="p-12 md:p-16 text-center flex flex-col items-center justify-center min-h-[250px]">
            <AnimatePresence mode="wait">
              {uploading ? (
                <motion.div key="uploading" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="w-full max-w-md">
                  <Cpu className="w-12 h-12 text-primary mx-auto mb-6 animate-pulse" />
                  <h3 className="text-lg font-bold text-foreground mb-2">Analyzing Document</h3>
                  <p className="text-sm font-medium text-muted-foreground mb-6">{extractionPhase}</p>
                  
                  <div className="w-full h-3 bg-muted rounded-full overflow-hidden mb-2 relative">
                    <motion.div 
                      className="absolute inset-y-0 left-0 bg-primary rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ type: 'tween', ease: 'linear', duration: 0.5 }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    <span>Extracting...</span>
                    <span>{Math.round(uploadProgress)}%</span>
                  </div>
                </motion.div>
              ) : (
                <motion.div key="idle" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-10 h-10 text-primary" />
                  </div>
                  <h3 className="text-xl font-extrabold text-foreground mb-2">Drag & Drop Documents</h3>
                  <p className="text-sm font-medium text-muted-foreground max-w-[300px] mx-auto">
                    Upload PDFs or Word documents. The AI will automatically extract text, identify risks, and link to relevant matters.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="absolute -bottom-14 left-0 right-0 p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-sm font-bold text-destructive text-center">
            {error}
          </motion.div>
        )}
      </motion.div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row items-center gap-4 mt-8">
        <form onSubmit={runSearch} className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Semantic search across all text, titles, and summaries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-input bg-card/50 backdrop-blur-md text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-sm transition-shadow"
          />
          {searchQuery && (
            <button type="button" onClick={() => {setSearchQuery(''); setSearchResults([]);}} className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          )}
        </form>
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
          {(['all', 'high', 'medium', 'low'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                filter === f
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card/50 backdrop-blur-md text-muted-foreground hover:bg-muted/50 border border-border/50'
              }`}
            >
              {f === 'all' ? 'All Risks' : f === 'high' ? 'High Risk' : f === 'medium' ? 'Moderate Risk' : 'Low Risk'}
            </button>
          ))}
        </div>
      </div>

      {/* Documents Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 h-48 animate-pulse" />
          ))}
        </div>
      ) : visibleDocs.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-border/50 rounded-3xl bg-card/20">
          <FileBox className="w-12 h-12 text-muted-foreground opacity-50 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground">No Documents Found</h3>
          <p className="text-sm text-muted-foreground mt-1">Upload a document or adjust your filters.</p>
        </div>
      ) : (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleDocs.map((doc) => {
            const score = doc.riskScore ?? 0;
            const isHighRisk = score > 60;
            const isMediumRisk = score > 30 && score <= 60;
            const riskColor = isHighRisk ? 'text-destructive' : isMediumRisk ? 'text-amber-500' : 'text-emerald-500';
            const riskBg = isHighRisk ? 'bg-destructive/10 border-destructive/20' : isMediumRisk ? 'bg-amber-500/10 border-amber-500/20' : 'bg-emerald-500/10 border-emerald-500/20';

            return (
              <motion.div key={doc.id} variants={itemVariants}>
                <Link href={`/documents/${doc.id}`} className="block h-full group">
                  <div className="h-full rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-6 shadow-sm hover:shadow-md hover:border-primary/50 transition-all flex flex-col relative overflow-hidden">
                    
                    {/* Decorative Top Accent for High Risk */}
                    {isHighRisk && <div className="absolute top-0 left-0 right-0 h-1 bg-destructive" />}

                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${doc.mimeType === 'application/pdf' || doc.originalName.endsWith('.pdf') ? 'bg-red-100 dark:bg-red-900/30 text-red-600' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600'}`}>
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate group-hover:text-primary transition-colors">{doc.originalName}</p>
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-1">{formatFileSize(doc.size)}</p>
                        </div>
                      </div>
                      {doc.riskScore !== undefined && doc.riskScore !== null && (
                        <span className={`shrink-0 flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-md border uppercase tracking-wider ${riskBg} ${riskColor}`}>
                          {isHighRisk && <ShieldAlert className="w-3 h-3" />}
                          {doc.riskScore}/100
                        </span>
                      )}
                    </div>

                    {doc.summary && (
                      <p className="text-xs font-medium text-muted-foreground line-clamp-3 leading-relaxed flex-1 mb-4">
                        {truncateText(doc.summary, 120)}
                      </p>
                    )}

                    {doc.riskScore !== undefined && (
                      <div className="mt-auto mb-4">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest mb-1.5">
                          <span className="text-muted-foreground">AI Risk Assessment</span>
                          <span className={riskColor}>{isHighRisk ? 'High' : isMediumRisk ? 'Moderate' : 'Low'}</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-1000 ${isHighRisk ? 'bg-destructive' : isMediumRisk ? 'bg-amber-500' : 'bg-emerald-500'}`}
                            style={{ width: `${doc.riskScore}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-border/50 pt-4 mt-auto">
                      {doc.matter ? (
                        <span className="text-[11px] font-bold text-primary truncate bg-primary/10 px-2 py-1 rounded-md max-w-[150px]">{doc.matter.title}</span>
                      ) : (
                        <span className="text-[11px] font-bold text-muted-foreground italic">Unlinked</span>
                      )}
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{formatDateShort(doc.createdAt)}</span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
