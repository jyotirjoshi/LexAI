import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { analyzeDocument } from '@/lib/anthropic';
import path from 'path';
import { hasRole } from '@/lib/rbac';
import { canViewMatter } from '@/lib/permissions';

export const maxDuration = 60;

/** Strip all characters PostgreSQL/UTF-8 cannot store, including null bytes */
function sanitizeForDB(text: string): string {
  return text
    .replace(/\x00/g, '')           // null bytes — PostgreSQL rejects these
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ') // other control chars
    .replace(/\uFFFD/g, ' ')        // replacement char from bad decoding
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extract readable text from a PDF buffer */
function extractTextFromPDF(buffer: Buffer): string {
  try {
    const content = buffer.toString('latin1');
    const texts: string[] = [];

    // Extract text from PDF stream objects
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

    if (texts.length > 0) {
      return sanitizeForDB(texts.join(' '));
    }

    // Fallback: extract printable ASCII only
    const words = content.replace(/[^\x20-\x7E\n\r\t]/g, ' ').match(/[a-zA-Z]{3,}/g) || [];
    if (words.length > 10) return sanitizeForDB(words.join(' '));

    return 'PDF document uploaded. Text extraction requires a text-based PDF.';
  } catch {
    return 'PDF document uploaded. Text could not be extracted.';
  }
}

function normalizeBaseName(filename: string): string {
  return filename
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/\b(v\d+|version\s*\d+|final|draft|revised|rev\s*\d+)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function extractOcrText(buffer: Buffer): Promise<string> {
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    const result = await worker.recognize(buffer as unknown as string);
    await worker.terminate();
    return sanitizeForDB(result.data.text || '');
  } catch (error) {
    console.error('OCR extraction error:', error);
    return '';
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

    if (!hasRole((session.user as { role?: string }).role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm context' }, { status: 400 });
    }

    // Parse multipart form data using formidable
    const contentType = req.headers.get('content-type') || '';
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json({ error: 'Expected multipart form data' }, { status: 400 });
    }

    // Get the form data from the request
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const matterId = formData.get('matterId') as string | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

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
      return NextResponse.json({ error: 'Only PDF and DOCX files are supported' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (matterId) {
      const matter = await prisma.matter.findUnique({
        where: { id: matterId },
        select: { id: true, firmId: true, assignedTo: true },
      });

      if (!matter) {
        return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
      }

      if (!canViewMatter({ ...user, role: (session.user as { role?: string }).role }, matter)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    let extractedText = '';

    if (file.name.endsWith('.docx') || file.type.includes('wordprocessingml')) {
      try {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        extractedText = result.value;
      } catch (err) {
        console.error('DOCX extraction error:', err);
        extractedText = 'DOCX document uploaded. Text extraction encountered an error.';
      }
    } else {
      // PDF extraction
      extractedText = extractTextFromPDF(buffer);
    }

    // Sanitize — remove null bytes and control chars PostgreSQL rejects
    extractedText = sanitizeForDB(extractedText);
    if (extractedText.length < 50) {
      extractedText = `Legal document: ${file.name}. ${extractedText}`;
    }

    if (extractedText.length < 100) {
      const ocrText = await extractOcrText(buffer);
      if (ocrText.length > extractedText.length) {
        extractedText = sanitizeForDB(ocrText);
      }
    }

    const analysis = await analyzeDocument(extractedText);
    const normalizedIncomingName = normalizeBaseName(file.name);
    const candidateDocuments = matterId
      ? await prisma.document.findMany({
          where: { matterId },
          select: { id: true, originalName: true },
        })
      : [];

    const versionMatch = candidateDocuments.find((candidate) => {
      const normalizedExistingName = normalizeBaseName(candidate.originalName);
      return normalizedExistingName === normalizedIncomingName || normalizedExistingName.includes(normalizedIncomingName) || normalizedIncomingName.includes(normalizedExistingName);
    });

    // Generate unique filename
    const ext = path.extname(file.name);
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;

    let document;

    if (versionMatch) {
      const previousDocument = await prisma.document.findUnique({
        where: { id: versionMatch.id },
      });

      if (!previousDocument) {
        return NextResponse.json({ error: 'Document version target not found' }, { status: 404 });
      }

      const nextVersionNumber = (await prisma.documentVersion.count({ where: { documentId: previousDocument.id } })) + 1;

      await prisma.documentVersion.create({
        data: {
          documentId: previousDocument.id,
          versionNumber: nextVersionNumber,
          content: previousDocument.content,
          filename: previousDocument.filename,
          size: previousDocument.size,
          uploadedBy: previousDocument.uploadedBy,
          changeNote: `Uploaded revised version of ${previousDocument.originalName}`,
        },
      });

      document = await prisma.document.update({
        where: { id: previousDocument.id },
        data: {
          filename,
          originalName: file.name,
          mimeType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
          size: buffer.length,
          content: extractedText.slice(0, 50000),
          summary: analysis.summary,
          riskScore: analysis.riskScore,
          riskFactors: JSON.stringify(analysis.riskFactors),
          keyTerms: JSON.stringify(analysis.keyTerms),
          parties: JSON.stringify(analysis.parties),
        },
      });

      await prisma.documentChunk.deleteMany({ where: { documentId: document.id } });
    } else {
      // Save to database
      document = await prisma.document.create({
        data: {
          filename,
          originalName: file.name,
          mimeType: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
          size: buffer.length,
          content: extractedText.slice(0, 50000), // Limit stored content
          summary: analysis.summary,
          riskScore: analysis.riskScore,
          riskFactors: JSON.stringify(analysis.riskFactors),
          keyTerms: JSON.stringify(analysis.keyTerms),
          parties: JSON.stringify(analysis.parties),
          matterId: matterId || null,
          uploadedBy: user.id,
        },
      });

      await prisma.documentVersion.create({
        data: {
          documentId: document.id,
          versionNumber: 1,
          content: extractedText.slice(0, 50000),
          filename,
          size: buffer.length,
          uploadedBy: user.id,
          changeNote: 'Initial upload',
        },
      });
    }

    // Create chunks for Q&A
    const chunkSize = 1000;
    const chunks: Array<{ content: string; index: number }> = [];
    for (let i = 0; i < extractedText.length; i += chunkSize) {
      chunks.push({ content: extractedText.slice(i, i + chunkSize), index: chunks.length });
    }

    if (chunks.length > 0) {
      await prisma.documentChunk.createMany({
        data: chunks.map((c) => ({
          documentId: document.id,
          content: sanitizeForDB(c.content),
          chunkIndex: c.index,
        })),
      });
    }

    return NextResponse.json({
      message: 'Document uploaded and analyzed successfully',
      document: {
        id: document.id,
        originalName: document.originalName,
        riskScore: document.riskScore,
        summary: document.summary,
        versioned: Boolean(versionMatch),
      },
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
  }
}

