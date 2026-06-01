import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { randomUUID } from 'crypto';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { canViewMatter } from '@/lib/permissions';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  const firmId = user.firmId;
  if (!firmId) {
    return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  }

  // Return PortalTokens (magic-link based) with client/matter info
  const tokens = await prisma.portalToken.findMany({
    where: { firmId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      client: { select: { id: true, name: true, email: true } },
      matter: { select: { id: true, title: true } },
    },
  });

  // Also return legacy ClientPortalShares for backward compat
  const shares = await prisma.clientPortalShare.findMany({
    where: { firmId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });

  return NextResponse.json({ tokens, shares });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!hasRole(user.role, 'ATTORNEY')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  }

  const body = await req.json();

  const matterId = String(body.matterId || '');
  if (!matterId) return NextResponse.json({ error: 'matterId required' }, { status: 400 });

  const matter = await prisma.matter.findUnique({
    where: { id: matterId },
    select: { id: true, firmId: true, assignedTo: true },
  });

  if (!matter) {
    return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  }

  if (!canViewMatter(user, matter)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const token = randomUUID();
  const permissions = {
    canComment: true,
    canUpload: true,
    sharedDocumentIds: Array.isArray(body.documentIds) ? body.documentIds : [],
    comments: [],
    uploads: [],
  };

  const share = await prisma.clientPortalShare.create({
    data: {
      matterId,
      firmId: user.firmId,
      token,
      permissions: JSON.stringify(permissions),
    },
  });

  return NextResponse.json({ share, url: `/portal/${token}` });
}
