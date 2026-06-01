import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { extractClauses } from '@/lib/anthropic';
import { logAuditEvent } from '@/lib/audit';
import { canAccessDocument } from '@/lib/permissions';
import { hasRole } from '@/lib/rbac';

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string; role?: string };

  if (!hasRole(user.role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const doc = await prisma.document.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      content: true,
      originalName: true,
      matterId: true,
      uploadedBy: true,
      matter: { select: { id: true, firmId: true, assignedTo: true } },
    },
  });
  if (!doc) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  if (!canAccessDocument(user, doc)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Delete existing extractions
  await prisma.clauseExtraction.deleteMany({ where: { documentId: params.id } });

  const clauses = await extractClauses(doc.content || doc.originalName);

  const saved = await Promise.all(
    clauses.map(c =>
      prisma.clauseExtraction.create({
        data: {
          documentId: params.id,
          clauseType: c.clauseType,
          content: c.content,
          riskLevel: c.riskLevel,
          notes: c.notes || null,
          isDeviation: c.isDeviation,
        },
      })
    )
  );

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'AI_EXTRACT_CLAUSES',
    resourceType: 'document',
    resourceId: params.id,
    metadata: { count: saved.length },
  });

  return NextResponse.json({ extractions: saved });
}
