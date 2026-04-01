import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { analyzeDocument } from '@/lib/anthropic';
import path from 'path';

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

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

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

    // AI Analysis
    const analysis = await analyzeDocument(extractedText);

    // Generate unique filename
    const ext = path.extname(file.name);
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;

    // Save to database
    const document = await prisma.document.create({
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
      },
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 });
  }
}

