import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { queryDocument } from '@/lib/anthropic';
import { logAuditEvent } from '@/lib/audit';
import { retrieveKnowledgeContext } from '@/lib/rag';
import { canAccessDocument } from '@/lib/permissions';
import { truncateText } from '@/lib/ai-utils';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };
    const body = await req.json();
    const { question } = body;

    if (!question?.trim()) {
      return NextResponse.json({ error: 'Question is required' }, { status: 400 });
    }

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        content: true,
        originalName: true,
        summary: true,
        matterId: true,
        uploadedBy: true,
        matter: { select: { id: true, firmId: true, assignedTo: true } },
      },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    if (!canAccessDocument(user, document)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const content = document.content || document.summary || `Document: ${document.originalName}`;
    const ragHits = user.firmId ? await retrieveKnowledgeContext(user.firmId, question, 3) : [];
    const ragContext = ragHits.length
      ? ragHits
          .map((hit) => `- ${truncateText(hit.title, 120)}: ${truncateText(hit.content, 160)}`)
          .join('\n')
      : '';

    const answer = await queryDocument(content, truncateText(question, 2000), ragContext);

    await logAuditEvent({
      firmId: user.firmId,
      userId: user.id,
      action: 'AI_DOCUMENT_QUERY',
      resourceType: 'document',
      resourceId: params.id,
      metadata: { question: question.slice(0, 120) },
    });

    return NextResponse.json({ answer });
  } catch (error) {
    console.error('Document query error:', error);
    return NextResponse.json({ error: 'Query failed. Please try again.' }, { status: 500 });
  }
}
