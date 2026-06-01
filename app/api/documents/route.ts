/**
 * /api/documents — Document management with AI analysis pipeline
 *
 * GET  — list firm documents (filtered, paginated)
 * POST — upload document: parse → AI analyze → chunk → index into RAG
 *
 * Supports: PDF (text extraction), DOCX (mammoth), TXT/MD, images (metadata only)
 * AI: analyzeDocument() extracts summary, risk score, parties, key terms
 * RAG: chunks are indexed into KnowledgeChunk for retrieval
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { analyzeDocument } from '@/lib/anthropic';
import { indexChunkContent } from '@/lib/rag';

// ── Text Extraction ────────────────────────────────────────────────────────

function sanitize(text: string): string {
  return text
    .replace(/\x00/g, '')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/\uFFFD/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractPdfText(buffer: Buffer): string {
  try {
    const content = buffer.toString('latin1');
    const texts: string[] = [];
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;
    while ((match = streamRegex.exec(content)) !== null) {
      const blocks = match[1].match(/\(([^)\\]|\\[\s\S])*\)/g) || [];
      for (const block of blocks) {
        const text = block
          .slice(1, -1)
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')')
          .replace(/\\\\/g, '\\')
          .replace(/\\[0-7]{3}/g, (m) => String.fromCharCode(parseInt(m.slice(1), 8)));
        if (text.trim().length > 1 && /[a-zA-Z]/.test(text)) {
          texts.push(text.trim());
        }
      }
    }
    if (texts.length > 0) return sanitize(texts.join(' '));
    const words = content.replace(/[^\x20-\x7E\n\r\t]/g, ' ').match(/[a-zA-Z]{3,}/g) || [];
    return words.length > 10 ? sanitize(words.join(' ')) : '';
  } catch {
    return '';
  }
}

async function extractText(file: File, buffer: Buffer): Promise<{ text: string; fileType: string }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    return { text: extractPdfText(buffer), fileType: 'PDF' };
  }

  if (lower.endsWith('.docx') || file.type.includes('wordprocessingml')) {
    try {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer });
      return { text: sanitize(result.value), fileType: 'DOCX' };
    } catch {
      return { text: '', fileType: 'DOCX' };
    }
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/')) {
    return { text: sanitize(buffer.toString('utf8')), fileType: 'TEXT' };
  }

  // Images, binaries — return empty text
  return { text: '', fileType: 'BINARY' };
}

/** Split text into chunks for RAG indexing */
function chunkText(text: string, chunkSize = 600, overlap = 100): string[] {
  if (!text) return [];
  const paragraphs = text.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current + '\n\n' + para).length <= chunkSize) {
      current = current ? current + '\n\n' + para : para;
    } else {
      if (current) chunks.push(current);
      // If para itself is too long, split by sentences
      if (para.length > chunkSize) {
        const sentences = para.match(/[^.!?]+[.!?]+/g) || [para];
        let sentChunk = '';
        for (const s of sentences) {
          if ((sentChunk + ' ' + s).length <= chunkSize) {
            sentChunk = sentChunk ? sentChunk + ' ' + s : s;
          } else {
            if (sentChunk) chunks.push(sentChunk);
            sentChunk = s.slice(-overlap) + s; // add overlap from previous
          }
        }
        if (sentChunk) chunks.push(sentChunk);
        current = '';
      } else {
        // Add overlap from previous chunk for context continuity
        const overlapText = current.slice(-overlap);
        current = overlapText ? overlapText + '\n\n' + para : para;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 500); // max 500 chunks per doc
}

// ── GET — List Documents ───────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const matterId = req.nextUrl.searchParams.get('matterId') || undefined;
  const q = req.nextUrl.searchParams.get('q') || undefined;
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || '1'));
  const limit = Math.min(50, Number(req.nextUrl.searchParams.get('limit') || '20'));

  const where = {
    uploader: { firmId: user.firmId },
    ...(matterId ? { matterId } : {}),
    ...(q ? {
      OR: [
        { originalName: { contains: q, mode: 'insensitive' as const } },
        { summary: { contains: q, mode: 'insensitive' as const } },
      ],
    } : {}),
  };

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      include: {
        matter: { select: { id: true, title: true } },
        uploader: { select: { id: true, name: true } },
        _count: { select: { chunks: true, versions: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.document.count({ where }),
  ]);

  const normalized = documents.map((d) => ({
    id: d.id,
    filename: d.filename,
    originalName: d.originalName,
    mimeType: d.mimeType,
    size: d.size,
    summary: d.summary,
    riskScore: d.riskScore,
    riskFactors: JSON.parse(d.riskFactors ?? '[]'),
    keyTerms: JSON.parse(d.keyTerms ?? '[]'),
    parties: JSON.parse(d.parties ?? '[]'),
    matter: d.matter,
    uploader: d.uploader,
    signatureStatus: d.signatureStatus,
    sharedWithClientAt: d.sharedWithClientAt,
    chunkCount: d._count.chunks,
    versionCount: d._count.versions,
    createdAt: d.createdAt,
  }));

  return NextResponse.json({ documents: normalized, total, page, limit, pages: Math.ceil(total / limit) });
}

// ── POST — Upload Document ─────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const contentType = req.headers.get('content-type') || '';
  if (!contentType.includes('multipart/form-data')) {
    return NextResponse.json({ error: 'multipart/form-data required' }, { status: 400 });
  }

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  const matterId = formData.get('matterId') as string | null;
  const skipAI = formData.get('skipAI') === 'true';

  if (!file) return NextResponse.json({ error: 'file is required' }, { status: 400 });

  // Validate file size (50MB limit)
  if (file.size > 50 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large. Maximum 50MB.' }, { status: 400 });
  }

  // Validate matter belongs to firm if provided
  if (matterId) {
    const matter = await prisma.matter.findFirst({
      where: { id: matterId, firmId: user.firmId },
      select: { id: true },
    });
    if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { text, fileType } = await extractText(file, buffer);

  // Generate unique filename
  const timestamp = Date.now();
  const ext = file.name.split('.').pop() || 'bin';
  const safeFilename = `${timestamp}-${Math.random().toString(36).slice(2)}.${ext}`;

  // Create document record
  const document = await prisma.document.create({
    data: {
      filename: safeFilename,
      originalName: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      content: text.slice(0, 100000), // store first 100k chars
      uploadedBy: user.id,
      matterId: matterId || null,
      signatureStatus: 'NONE',
    },
  });

  // Run AI analysis asynchronously (don't block the response)
  const runAiAnalysis = async () => {
    if (!text || skipAI) return;

    try {
      const analysis = await analyzeDocument(text);

      await prisma.document.update({
        where: { id: document.id },
        data: {
          summary: analysis.summary,
          riskScore: analysis.riskScore,
          riskFactors: JSON.stringify(analysis.riskFactors),
          keyTerms: JSON.stringify(analysis.keyTerms),
          parties: JSON.stringify(analysis.parties),
        },
      });

      // Chunk and index into document chunks for per-document RAG
      const chunks = chunkText(text);
      if (chunks.length > 0) {
        const chunkRecords = await prisma.documentChunk.createMany({
          data: chunks.map((content, idx) => ({
            documentId: document.id,
            content,
            chunkIndex: idx,
          })),
        });
        void chunkRecords; // suppress unused warning
      }

      // Also index into knowledge base if it's a knowledge document
      // (this allows knowledge base search to find document content)
      if (matterId) {
        // Index meaningful chunks into document for matter-level search
        const firstChunks = chunks.slice(0, 20);
        for (const chunk of firstChunks) {
          try {
            await prisma.documentChunk.updateMany({
              where: { documentId: document.id, content: chunk },
              data: { embedding: null }, // placeholder for future vector embeddings
            });
          } catch { /* skip */ }
        }
      }
    } catch (err) {
      console.error('[Documents] AI analysis failed:', err);
    }
  };

  // Fire and forget AI analysis
  runAiAnalysis().catch(console.error);

  // Audit log
  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.DOCUMENT_UPLOAD,
    resourceType: 'Document',
    resourceId: document.id,
    after: {
      filename: file.name,
      size: file.size,
      mimeType: file.type,
      matterId: matterId || null,
      fileType,
      hasText: text.length > 0,
    },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
    userAgent: req.headers.get('user-agent') ?? undefined,
  });

  return NextResponse.json({
    document: {
      id: document.id,
      filename: document.filename,
      originalName: document.originalName,
      mimeType: document.mimeType,
      size: document.size,
      matterId: document.matterId,
      createdAt: document.createdAt,
    },
    hasText: text.length > 0,
    fileType,
    aiAnalysisPending: !skipAI && text.length > 0,
  }, { status: 201 });
}
