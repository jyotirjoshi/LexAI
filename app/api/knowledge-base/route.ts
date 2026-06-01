import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

function sanitizeForDB(text: string): string {
  return text
    .replace(/\x00/g, '')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    .replace(/\uFFFD/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTextFromPDF(buffer: Buffer): string {
  try {
    const content = buffer.toString('latin1');
    const texts: string[] = [];
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;

    let match;
    while ((match = streamRegex.exec(content)) !== null) {
      const streamContent = match[1];
      const textBlocks = streamContent.match(/\(([^)\\]|\\[\s\S])*\)/g) || [];
      for (const block of textBlocks) {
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

    if (texts.length > 0) return sanitizeForDB(texts.join(' '));

    const words = content.replace(/[^\x20-\x7E\n\r\t]/g, ' ').match(/[a-zA-Z]{3,}/g) || [];
    if (words.length > 10) return sanitizeForDB(words.join(' '));

    return '';
  } catch {
    return '';
  }
}

function parseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String).map((v) => v.trim()).filter(Boolean);
  if (typeof raw !== 'string') return [];

  const trimmed = raw.trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.map(String).map((v) => v.trim()).filter(Boolean);
    }
  } catch {
    // Fall through to comma split.
  }

  return trimmed.split(',').map((v) => v.trim()).filter(Boolean);
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = session.user as { firmId?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'Your account is missing a firm association.' }, { status: 400 });
    }

    const q = req.nextUrl.searchParams.get('q');

    const documents = await prisma.knowledgeDocument.findMany({
      where: {
        firmId: user.firmId,
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { practiceArea: { contains: q, mode: 'insensitive' } },
                { tags: { hasSome: q.split(/\s+/).filter(Boolean) } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { chunks: true } },
      },
    });

    const normalized = documents.map((doc) => ({
      id: doc.id,
      title: doc.title,
      status: doc.status,
      practiceArea: doc.practiceArea,
      tags: doc.tags,
      chunkCount: doc._count.chunks,
      createdAt: doc.createdAt,
    }));

    return NextResponse.json({ documents: normalized });
  } catch (error) {
    console.error('Knowledge base fetch error:', error);
    return NextResponse.json({ error: 'Failed to load knowledge base documents.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = session.user as { id: string; firmId?: string; role?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'Your account is missing a firm association.' }, { status: 400 });
    }

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const contentType = req.headers.get('content-type') || '';
    let title = '';
    let practiceArea: string | null = null;
    let tags: string[] = [];
    let content = '';
    let fileType = 'TEXT';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      title = String(formData.get('title') || '').trim();
      practiceArea = formData.get('practiceArea') ? String(formData.get('practiceArea')) : null;
      tags = parseTags(formData.get('tags'));
      content = String(formData.get('content') || '').trim();

      if (file) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const lower = file.name.toLowerCase();
        title = title || file.name;

        if (lower.endsWith('.docx') || file.type.includes('wordprocessingml')) {
          const mammoth = await import('mammoth');
          const result = await mammoth.extractRawText({ buffer });
          content = result.value;
          fileType = 'DOCX';
        } else if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.markdown') || file.type.startsWith('text/')) {
          content = buffer.toString('utf8');
          fileType = 'TEXT';
        } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
          content = extractTextFromPDF(buffer);
          fileType = 'PDF';
        } else {
          return NextResponse.json({ error: 'Supported formats: PDF, DOCX, TXT, MD.' }, { status: 400 });
        }
      }
    } else {
      const body = await req.json();
      title = String(body.title || '').trim();
      practiceArea = body.practiceArea ? String(body.practiceArea) : null;
      tags = parseTags(body.tags);
      content = String(body.content || '').trim();
      fileType = 'TEXT';
    }

    content = sanitizeForDB(content);

    if (!title || !content) {
      return NextResponse.json({ error: 'Provide a title and either content or a supported file.' }, { status: 400 });
    }

    const chunks = content
      .split(/\n\n+/)
      .map((c) => c.trim())
      .filter(Boolean)
      .slice(0, 200);

    if (chunks.length === 0) {
      return NextResponse.json({ error: 'No indexable text was extracted from this input.' }, { status: 400 });
    }

    const created = await prisma.knowledgeDocument.create({
      data: {
        firmId: user.firmId,
        title,
        fileType,
        practiceArea,
        tags,
        status: 'PROCESSING',
        chunkCount: chunks.length,
        chunks: {
          create: chunks.map((chunk, index) => ({
            content: chunk,
            level: index === 0 ? 'summary' : 'detail',
            metadata: JSON.stringify({ index }),
          })),
        },
      },
    });

    await prisma.knowledgeDocument.update({
      where: { id: created.id },
      data: { status: 'INDEXED' },
    });

    await logAuditEvent({
      firmId: user.firmId,
      userId: user.id,
      action: 'KNOWLEDGE_DOC_UPSERT',
      resourceType: 'knowledge_document',
      resourceId: created.id,
      metadata: { title, tags, practiceArea, fileType, chunkCount: chunks.length },
    });

    return NextResponse.json({ ok: true, documentId: created.id, chunkCount: chunks.length });
  } catch (error) {
    console.error('Knowledge base upload error:', error);
    return NextResponse.json({ error: 'Upload/index failed. Check file format and server configuration.' }, { status: 500 });
  }
}
