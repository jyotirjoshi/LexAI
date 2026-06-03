import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { canAccessDocument } from '@/lib/permissions';
import { hasRole } from '@/lib/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string; role?: string };

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      include: {
        matter: { select: { id: true, title: true, firmId: true, assignedTo: true } },
        uploader: { select: { id: true, name: true } },
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          take: 10,
        },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            uploader: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    if (!canAccessDocument(user, document)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await logAuditEvent({
      firmId: user.firmId,
      userId: user.id,
      action: 'DOCUMENT_VIEW',
      resourceType: 'document',
      resourceId: document.id,
      metadata: { originalName: document.originalName },
    });

    return NextResponse.json({ document });
  } catch (error) {
    console.error('Document fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch document' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

    const document = await prisma.document.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        matter: { select: { firmId: true, assignedTo: true } },
        uploadedBy: true,
      },
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    if (!canAccessDocument(user, document)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Soft delete — preserve for audit/retention
    await prisma.document.update({ where: { id: params.id }, data: { deletedAt: new Date() } });
    return NextResponse.json({ message: 'Document deleted' });
  } catch (error) {
    console.error('Document delete error:', error);
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 });
  }
}
