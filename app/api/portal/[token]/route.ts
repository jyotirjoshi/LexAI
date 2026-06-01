import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const share = await prisma.clientPortalShare.findUnique({
    where: { token: params.token },
  });

  if (!share || share.revokedAt || (share.expiresAt && share.expiresAt < new Date())) {
    return NextResponse.json({ error: 'Invalid or expired link' }, { status: 404 });
  }

  const docs = await prisma.document.findMany({
    where: { matterId: share.matterId },
    select: { id: true, originalName: true, summary: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });

  await prisma.clientPortalShare.update({
    where: { id: share.id },
    data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
  });

  return NextResponse.json({ share, documents: docs });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  const body = await req.json();
  const action = String(body.action || '');
  const share = await prisma.clientPortalShare.findUnique({ where: { token: params.token } });

  if (!share || share.revokedAt) {
    return NextResponse.json({ error: 'Invalid link' }, { status: 404 });
  }

  const permissions = JSON.parse(share.permissions || '{}') as {
    comments?: Array<Record<string, unknown>>;
    uploads?: Array<Record<string, unknown>>;
  };

  if (action === 'comment') {
    const comment = {
      id: Date.now().toString(),
      author: String(body.author || 'Client'),
      text: String(body.text || ''),
      createdAt: new Date().toISOString(),
    };
    permissions.comments = [...(permissions.comments || []), comment];
  }

  if (action === 'upload') {
    const upload = {
      id: Date.now().toString(),
      filename: String(body.filename || 'client-upload.txt'),
      note: String(body.note || ''),
      createdAt: new Date().toISOString(),
    };
    permissions.uploads = [...(permissions.uploads || []), upload];
  }

  const updated = await prisma.clientPortalShare.update({
    where: { id: share.id },
    data: { permissions: JSON.stringify(permissions) },
  });

  return NextResponse.json({ share: updated, permissions });
}

// DELETE — revoke a portal token by ID (firm-scoped)
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { token: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string; role?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Try PortalToken first (magic-link based)
  const portalToken = await prisma.portalToken.findFirst({
    where: { id: params.token, firmId },
  });

  if (portalToken) {
    // Mark as used (effectively revokes it)
    await prisma.portalToken.update({
      where: { id: portalToken.id },
      data: { usedAt: new Date() },
    });
    return NextResponse.json({ revoked: true });
  }

  // Try ClientPortalShare (legacy)
  const share = await prisma.clientPortalShare.findFirst({
    where: { id: params.token, firmId },
  });

  if (share) {
    await prisma.clientPortalShare.update({
      where: { id: share.id },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ revoked: true });
  }

  return NextResponse.json({ error: 'Token not found' }, { status: 404 });
}
