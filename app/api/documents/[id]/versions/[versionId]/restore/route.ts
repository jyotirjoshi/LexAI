import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';
import { canAccessDocument } from '@/lib/permissions';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; versionId: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }

  if (!hasRole(user.role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const document = await prisma.document.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      content: true,
      filename: true,
      size: true,
      uploadedBy: true,
      summary: true,
      matterId: true,
      matter: { select: { id: true, firmId: true, assignedTo: true } },
    },
  });
  const version = await prisma.documentVersion.findFirst({
    where: { id: params.versionId, documentId: params.id },
  });

  if (!document || !version) {
    return NextResponse.json({ error: 'Document version not found' }, { status: 404 });
  }

  if (!canAccessDocument(user, document)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const currentSnapshot = await prisma.documentVersion.create({
    data: {
      documentId: document.id,
      versionNumber: (await prisma.documentVersion.count({ where: { documentId: document.id } })) + 1,
      content: document.content,
      filename: document.filename,
      size: document.size,
      uploadedBy: document.uploadedBy,
      changeNote: `Snapshot before restoring version ${version.versionNumber}`,
    },
  });

  const updated = await prisma.document.update({
    where: { id: document.id },
    data: {
      content: version.content,
      filename: version.filename,
      size: version.size,
      originalName: version.filename,
      summary: document.summary,
    },
  });

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'DOCUMENT_VERSION_RESTORE',
    resourceType: 'document',
    resourceId: document.id,
    metadata: { versionId: version.id, snapshotVersionId: currentSnapshot.id },
  });

  return NextResponse.json({ document: updated });
}
