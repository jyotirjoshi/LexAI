'use client';

import { useState, useRef } from 'react';
import { cn } from '@/lib/utils';

interface UploadZoneProps {
  onUpload: (file: File) => Promise<void>;
  uploading?: boolean;
  uploadProgress?: string;
  accept?: string;
  maxSizeMB?: number;
}

export function UploadZone({
  onUpload,
  uploading = false,
  uploadProgress = '',
  accept = '.pdf,.docx,.doc',
  maxSizeMB = 10,
}: UploadZoneProps) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  function validateFile(file: File): string | null {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    const isAllowed =
      allowedTypes.includes(file.type) ||
      file.name.endsWith('.pdf') ||
      file.name.endsWith('.docx') ||
      file.name.endsWith('.doc');

    if (!isAllowed) {
      return 'Only PDF and DOCX files are supported.';
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      return `File must be smaller than ${maxSizeMB}MB.`;
    }

    return null;
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    await onUpload(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div>
      <div
        className={cn(
          'upload-zone p-10 text-center cursor-pointer',
          dragOver && 'dragging',
          uploading && 'pointer-events-none opacity-80'
        )}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-3">
            <svg className="w-10 h-10 text-navy-600 spinner" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <p className="text-navy-700 font-medium">{uploadProgress || 'Processing...'}</p>
            <p className="text-sm text-gray-500">AI is analyzing your document...</p>
          </div>
        ) : (
          <>
            <div className={cn('w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-4', dragOver ? 'bg-navy-100' : 'bg-gray-100')}>
              <svg className={cn('w-7 h-7', dragOver ? 'text-navy-700' : 'text-gray-400')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-base font-semibold text-navy-800 mb-1">
              {dragOver ? 'Drop to upload' : 'Drop files here or click to browse'}
            </p>
            <p className="text-sm text-gray-500 mb-3">
              Supports PDF and DOCX up to {maxSizeMB}MB
            </p>
            <div className="flex items-center justify-center gap-3">
              <span className="flex items-center gap-1.5 text-xs text-gray-400">
                <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5z" />
                </svg>
                PDF
              </span>
              <span className="flex items-center gap-1.5 text-xs text-gray-400">
                <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5z" />
                </svg>
                DOCX
              </span>
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
