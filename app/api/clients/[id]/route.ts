/**
 * /api/clients/[id] — Client detail: GET, PATCH, DELETE
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { hasMinimumRole, ROLES } from '@/lib/rbac';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const client = await prisma.client.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: {
      matters: {
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, status: true, type: true, createdAt: true },
      },
      kycRecords: {
        orderBy: { checkedAt: 'desc' },
        take: 5,
        select: { id: true, overallStatus: true, checkedAt: true, idVerified: true },
      },
      trustAccounts: {
        select: { id: true, balance: true, currency: true },
      },
      communications: {
        orderBy: { importedAt: 'desc' },
        take: 10,
        select: { id: true, subject: true, direction: true, importedAt: true },
      },
      _count: { select: { matters: true, kycRecords: true, communications: true } },
    },
  });

  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  return NextResponse.json({ client });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasMinimumRole(user.role, ROLES.ATTORNEY)) {
    return NextResponse.json({ error: 'Forbidden — ATTORNEY+ required' }, { status: 403 });
  }

  const existing = await prisma.client.findFirst({
    where: { id: params.id, firmId: user.firmId },
    select: { id: true, name: true, email: true },
  });
  if (!existing) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  const body = await req.json();
  const allowedFields = ['name', 'email', 'phone', 'company', 'type', 'status', 'notes'];
  const updateData: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) updateData[field] = body[field] === '' ? null : body[field];
  }

  const client = await prisma.client.update({
    where: { id: params.id },
    data: updateData,
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'CLIENT_UPDATE',
    resourceType: 'Client',
    resourceId: params.id,
    before: { name: existing.name },
    after: updateData,
  });

  return NextResponse.json({ client });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasMinimumRole(user.role, ROLES.ADMIN)) {
    return NextResponse.json({ error: 'Forbidden — ADMIN only' }, { status: 403 });
  }

  const client = await prisma.client.findFirst({
    where: { id: params.id, firmId: user.firmId },
    select: { id: true, name: true },
  });
  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  // Check for active matters
  const activeMatters = await prisma.matter.count({
    where: { clientId: params.id, status: { in: ['OPEN', 'ACTIVE'] } },
  });
  if (activeMatters > 0) {
    return NextResponse.json({
      error: `Cannot delete client with ${activeMatters} active matter(s). Close or reassign matters first.`,
    }, { status: 409 });
  }

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'CLIENT_DELETE',
    resourceType: 'Client',
    resourceId: params.id,
    before: { name: client.name },
  });

  await prisma.client.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
