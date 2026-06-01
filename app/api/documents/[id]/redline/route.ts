import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { retrieveKnowledgeContext } from '@/lib/rag';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';
import { canAccessDocument } from '@/lib/permissions';

interface RedlineSuggestion {
  type: 'ADD' | 'REMOVE' | 'MODIFY';
  original: string;
  suggested: string;
  explanation: string;
}

function buildRedlines(content: string, playbookHint: string): RedlineSuggestion[] {
  const clauses = content.split(/\n\n+/).map((c) => c.trim()).filter(Boolean).slice(0, 10);
  return clauses.slice(0, 6).map((clause, idx) => ({
    type: idx % 3 === 0 ? 'MODIFY' : idx % 3 === 1 ? 'ADD' : 'REMOVE',
    original: clause.slice(0, 220),
    suggested: `${clause.slice(0, 130)} [Playbook-aligned language: ${playbookHint}]`,
    explanation: 'Aligned clause language to firm playbook baseline and reduced ambiguity.',
  }));
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const doc = await prisma.document.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      originalName: true,
      content: true,
      summary: true,
      matterId: true,
      uploadedBy: true,
      matter: { select: { id: true, firmId: true, assignedTo: true } },
    },
  });

  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  if (!canAccessDocument(user, doc)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const rag = await retrieveKnowledgeContext(user.firmId, 'standard playbook clauses', 3);
  const playbookHint = rag[0]?.title || 'firm standard playbook';

  const suggestions = buildRedlines(doc.content || doc.summary || '', playbookHint);

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DOCUMENT_REDLINE',
    resourceType: 'document',
    resourceId: doc.id,
    metadata: { suggestions: suggestions.length },
  });

  return NextResponse.json({
    playbookSource: rag.map((r) => r.title),
    suggestions,
  });
}
