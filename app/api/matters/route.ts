/**
 * /api/matters — Matter list and creation
 *
 * GET  — list matters for the firm (paginated, filtered, sorted)
 * POST — create a new matter (validates client, initializes workflow)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { hasMinimumRole, ROLES } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const { searchParams } = req.nextUrl;
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const limit = Math.min(100, Number(searchParams.get('limit') || '20'));
  const status = searchParams.get('status') || undefined;
  const type = searchParams.get('type') || undefined;
  const clientId = searchParams.get('clientId') || undefined;
  const assignedTo = searchParams.get('assignedTo') || undefined;
  const q = searchParams.get('q') || undefined;
  const sortBy = searchParams.get('sortBy') || 'createdAt';
  const sortDir = searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc';

  // Build where clause — partners/admins see all, attorneys/paralegals see assigned
  const isAdmin = hasMinimumRole(user.role, ROLES.PARTNER);

  const where = {
    firmId: user.firmId,
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(clientId ? { clientId } : {}),
    ...(assignedTo ? { assignedTo } : {}),
    ...(!isAdmin ? { OR: [{ assignedTo: user.id }, { assignedTo: null }] } : {}),
    ...(q ? {
      OR: [
        { title: { contains: q, mode: 'insensitive' as const } },
        { clientName: { contains: q, mode: 'insensitive' as const } },
        { description: { contains: q, mode: 'insensitive' as const } },
      ],
    } : {}),
  };

  const validSortFields = ['createdAt', 'updatedAt', 'title', 'clientName', 'status'];
  const orderBy = validSortFields.includes(sortBy)
    ? { [sortBy]: sortDir }
    : { createdAt: 'desc' as const };

  const [matters, total] = await Promise.all([
    prisma.matter.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        client: { select: { id: true, name: true, email: true, type: true } },
        _count: { select: { documents: true, deadlines: true, timeEntries: true } },
      },
    }),
    prisma.matter.count({ where }),
  ]);

  return NextResponse.json({
    matters,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasMinimumRole(user.role, ROLES.ATTORNEY)) {
    return NextResponse.json({ error: 'Forbidden — ATTORNEY+ required' }, { status: 403 });
  }

  const body = await req.json();
  const title = String(body.title || '').trim();
  const type = String(body.type || '').trim().toUpperCase();
  const clientName = String(body.clientName || '').trim();
  const jurisdiction = String(body.jurisdiction || '').trim() || null;
  const description = String(body.description || '').trim() || null;
  const clientId = String(body.clientId || '').trim() || null;
  const assignedTo = String(body.assignedTo || '').trim() || null;

  if (!title) return NextResponse.json({ error: 'title is required' }, { status: 400 });
  if (!type) return NextResponse.json({ error: 'type is required' }, { status: 400 });
  if (!clientName) return NextResponse.json({ error: 'clientName is required' }, { status: 400 });

  // Validate client belongs to firm if provided
  if (clientId) {
    const client = await prisma.client.findFirst({
      where: { id: clientId, firmId: user.firmId },
      select: { id: true },
    });
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });
  }

  // Validate assignedTo user belongs to firm if provided
  if (assignedTo) {
    const attorney = await prisma.user.findFirst({
      where: { id: assignedTo, firmId: user.firmId },
      select: { id: true },
    });
    if (!attorney) return NextResponse.json({ error: 'Assigned user not found' }, { status: 404 });
  }

  const matter = await prisma.matter.create({
    data: {
      title,
      type,
      status: 'OPEN',
      clientName,
      jurisdiction,
      description,
      firmId: user.firmId,
      clientId,
      assignedTo,
      healthScore: 100,
    },
    include: {
      client: { select: { id: true, name: true, email: true } },
    },
  });

  // Auto-create default deadlines for common matter types
  const defaultDeadlines: Array<{ title: string; daysFromNow: number; priority: string }> = [];
  if (type === 'LITIGATION') {
    defaultDeadlines.push({ title: 'Initial Case Assessment', daysFromNow: 14, priority: 'HIGH' });
    defaultDeadlines.push({ title: 'Conflict Check Review', daysFromNow: 3, priority: 'HIGH' });
    defaultDeadlines.push({ title: 'Client Engagement Letter', daysFromNow: 7, priority: 'HIGH' });
  } else if (type === 'CONTRACT') {
    defaultDeadlines.push({ title: 'Contract Review', daysFromNow: 7, priority: 'MEDIUM' });
    defaultDeadlines.push({ title: 'Client Engagement Letter', daysFromNow: 5, priority: 'HIGH' });
  } else {
    defaultDeadlines.push({ title: 'KYC Check', daysFromNow: 3, priority: 'HIGH' });
    defaultDeadlines.push({ title: 'Client Engagement Letter', daysFromNow: 7, priority: 'HIGH' });
  }

  if (defaultDeadlines.length > 0) {
    const now = new Date();
    await prisma.deadline.createMany({
      data: defaultDeadlines.map((d) => ({
        title: d.title,
        dueDate: new Date(now.getTime() + d.daysFromNow * 24 * 60 * 60 * 1000),
        status: 'PENDING',
        priority: d.priority,
        matterId: matter.id,
      })),
    });
  }

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.MATTER_CREATE,
    resourceType: 'Matter',
    resourceId: matter.id,
    after: { title, type, clientName, jurisdiction, assignedTo, clientId },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  return NextResponse.json({ matter }, { status: 201 });
}
