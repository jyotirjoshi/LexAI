import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { canAccessDocument } from '@/lib/permissions';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return new Response('Unauthorized', { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };

  const doc = await prisma.document.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      originalName: true,
      content: true,
      summary: true,
      matterId: true,
      uploadedBy: true,
      matter: {
        select: { id: true, firmId: true, assignedTo: true },
      },
    },
  });

  if (!doc) return new Response('Not found', { status: 404 });

  if (!canAccessDocument(user, doc)) {
    return new Response('Forbidden', { status: 403 });
  }

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DOCUMENT_DOWNLOAD',
    resourceType: 'document',
    resourceId: doc.id,
    metadata: { name: doc.originalName },
  });

  const content = doc.content || doc.summary || '';
  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${doc.originalName}"`,
    },
  });
}
