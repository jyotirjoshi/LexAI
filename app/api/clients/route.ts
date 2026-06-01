/**
 * /api/clients — Client management
 * GET  — list firm clients (paginated, filtered)
 * POST — create client
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';
import { hasMinimumRole, ROLES } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const { searchParams } = req.nextUrl;
  const q = searchParams.get('q') || undefined;
  const status = searchParams.get('status') || undefined;
  const type = searchParams.get('type') || undefined;
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const limit = Math.min(100, Number(searchParams.get('limit') || '20'));

  const where = {
    firmId: user.firmId,
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
    ...(q ? {
      OR: [
        { name: { contains: q, mode: 'insensitive' as const } },
        { email: { contains: q, mode: 'insensitive' as const } },
        { company: { contains: q, mode: 'insensitive' as const } },
        { phone: { contains: q, mode: 'insensitive' as const } },
      ],
    } : {}),
  };

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { matters: true, kycRecords: true } },
      },
    }),
    prisma.client.count({ where }),
  ]);

  return NextResponse.json({ clients, total, page, limit, pages: Math.ceil(total / limit) });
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
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase() || null;
  const phone = String(body.phone || '').trim() || null;
  const company = String(body.company || '').trim() || null;
  const type = (String(body.type || 'INDIVIDUAL')).toUpperCase();
  const notes = String(body.notes || '').trim() || null;

  if (!name) return NextResponse.json({ error: 'name is required' }, { status: 400 });

  // Check for duplicate email within firm
  if (email) {
    const existing = await prisma.client.findFirst({ where: { firmId: user.firmId, email } });
    if (existing) {
      return NextResponse.json({ error: 'A client with this email already exists', existingId: existing.id }, { status: 409 });
    }
  }

  const client = await prisma.client.create({
    data: {
      name,
      email,
      phone,
      company,
      type,
      status: 'LEAD',
      notes,
      firmId: user.firmId,
    },
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'CLIENT_CREATE',
    resourceType: 'Client',
    resourceId: client.id,
    after: { name, email, type, company },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  return NextResponse.json({ client }, { status: 201 });
}
