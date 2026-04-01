'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { formatDateShort, formatFileSize, getRiskColor, truncateText } from '@/lib/utils';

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

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [error, setError] = useState('');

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
    setUploadProgress('Uploading file...');

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploadProgress('Extracting text...');
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Upload failed');
      }

      setUploadProgress('AI analysis complete!');
      await fetchDocuments();
      setTimeout(() => setUploadProgress(''), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setUploadProgress('');
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  }

  const filteredDocs = documents.filter((doc) => {
    if (filter === 'all') return true;
    const score = doc.riskScore ?? 0;
    if (filter === 'high') return score > 60;
    if (filter === 'medium') return score > 30 && score <= 60;
    if (filter === 'low') return score <= 30;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Document Intelligence</h1>
          <p className="text-gray-500 text-sm mt-1">Upload documents for AI risk analysis and Q&A</p>
        </div>
        <span className="text-sm text-gray-500">{documents.length} document{documents.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Upload Zone */}
      <div
        className={`upload-zone p-10 text-center cursor-pointer transition-all ${dragOver ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept=".pdf,.docx,.doc"
          className="hidden"
          onChange={(e) => handleFileUpload(e.target.files)}
          disabled={uploading}
        />
        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <svg className="w-10 h-10 text-navy-600 spinner" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="text-navy-700 font-medium">{uploadProgress}</p>
            <p className="text-sm text-gray-500">Please wait while AI analyzes your document...</p>
          </div>
        ) : (
          <>
            <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-base font-semibold text-navy-800 mb-1">Drop files here or click to browse</p>
            <p className="text-sm text-gray-500">Supports PDF and DOCX up to 10MB</p>
          </>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-500">Filter by risk:</span>
        {(['all', 'high', 'medium', 'low'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? 'bg-navy-800 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-navy-300'
            }`}
          >
            {f === 'all' ? 'All' : f === 'high' ? 'High Risk' : f === 'medium' ? 'Moderate' : 'Low Risk'}
          </button>
        ))}
      </div>

      {/* Documents Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl p-5 shadow-card animate-pulse">
              <div className="h-4 bg-gray-200 rounded mb-3 w-3/4"></div>
              <div className="h-3 bg-gray-100 rounded mb-2"></div>
              <div className="h-3 bg-gray-100 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <svg className="w-16 h-16 mx-auto mb-4 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-base font-medium text-gray-500">
            {filter !== 'all' ? 'No documents match this filter' : 'No documents uploaded yet'}
          </p>
          <p className="text-sm text-gray-400 mt-1">Upload a PDF or DOCX to get started</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => {
            const risk = getRiskColor(doc.riskScore ?? 0);
            return (
              <Link
                key={doc.id}
                href={`/documents/${doc.id}`}
                className="bg-white rounded-xl p-5 shadow-card hover:shadow-card-hover transition-all card-hover block"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-navy-50 rounded-lg flex items-center justify-center shrink-0">
                      {doc.mimeType === 'application/pdf' || doc.originalName.endsWith('.pdf') ? (
                        <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM12 17H8v-2h4v2zm2-4H8v-2h6v2zm0-4H8V7h6v2z" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM10 17l-2-2h1v-3h2v3h1l-2 2zm4-8H8V7h6v2z" />
                        </svg>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-800 truncate">{doc.originalName}</p>
                      <p className="text-xs text-gray-400">{formatFileSize(doc.size)}</p>
                    </div>
                  </div>
                  {doc.riskScore !== undefined && doc.riskScore !== null && (
                    <span className={`badge border shrink-0 ${risk.text} ${risk.bg} ${risk.border}`}>
                      {doc.riskScore}/100
                    </span>
                  )}
                </div>

                {doc.summary && (
                  <p className="text-xs text-gray-500 mb-3 line-clamp-2 leading-relaxed">
                    {truncateText(doc.summary, 120)}
                  </p>
                )}

                {doc.riskScore !== undefined && (
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-gray-400">Risk Score</span>
                      <span className={`font-medium ${risk.text}`}>{risk.label}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${doc.riskScore > 60 ? 'bg-red-500' : doc.riskScore > 30 ? 'bg-amber-500' : 'bg-green-500'}`}
                        style={{ width: `${doc.riskScore}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  {doc.matter && (
                    <span className="text-xs text-gray-400 truncate flex-1">{doc.matter.title}</span>
                  )}
                  <span className="text-xs text-gray-400 ml-auto shrink-0">{formatDateShort(doc.createdAt)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
