import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const documentId = String(body.documentId || '').trim();
  const shared = body.shared !== false;

  if (!documentId) {
    return NextResponse.json({ error: 'documentId is required' }, { status: 400 });
  }

  const document = await prisma.document.findFirst({
    where: { id: documentId, matter: { firmId: user.firmId } },
  });

  if (!document) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  const updated = await prisma.document.update({
    where: { id: documentId },
    data: {
      sharedWithClientAt: shared ? new Date() : null,
      sharedById: shared ? user.id : null,
    },
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: shared ? 'PORTAL_DOCUMENT_SHARED' : 'PORTAL_DOCUMENT_UNSHARED',
    resourceType: 'Document',
    resourceId: documentId,
    before: { sharedWithClientAt: document.sharedWithClientAt },
    after: { sharedWithClientAt: updated.sharedWithClientAt },
  });

  return NextResponse.json({ document: updated });
}
