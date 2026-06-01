import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { compareDocuments } from '@/lib/anthropic';
import { hasRole } from '@/lib/rbac';
import { canAccessDocument } from '@/lib/permissions';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { doc1Id, doc2Id } = body;

  if (!doc1Id || !doc2Id) return NextResponse.json({ error: 'Two document IDs required' }, { status: 400 });

  const [doc1, doc2] = await Promise.all([
    prisma.document.findUnique({
      where: { id: doc1Id },
      select: {
        id: true,
        originalName: true,
        content: true,
        summary: true,
        matterId: true,
        uploadedBy: true,
        matter: { select: { id: true, firmId: true, assignedTo: true } },
      },
    }),
    prisma.document.findUnique({
      where: { id: doc2Id },
      select: {
        id: true,
        originalName: true,
        content: true,
        summary: true,
        matterId: true,
        uploadedBy: true,
        matter: { select: { id: true, firmId: true, assignedTo: true } },
      },
    }),
  ]);

  if (!doc1 || !doc2) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

  if (!canAccessDocument(user, doc1) || !canAccessDocument(user, doc2)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const result = await compareDocuments(
    doc1.content || doc1.summary || '',
    doc2.content || doc2.summary || '',
    doc1.originalName,
    doc2.originalName
  );

  return NextResponse.json({ result, doc1: { id: doc1.id, name: doc1.originalName }, doc2: { id: doc2.id, name: doc2.originalName } });
}
