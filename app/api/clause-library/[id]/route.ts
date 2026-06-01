import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const clause = await prisma.clause.findFirst({ where: { id: params.id, firmId: user.firmId } });
  if (!clause) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ clause });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();

  const existing = await prisma.clause.findFirst({ where: { id: params.id, firmId: user.firmId }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const clause = await prisma.clause.update({
    where: { id: existing.id },
    data: {
      title: body.title,
      type: body.type,
      content: body.content,
      jurisdiction: body.jurisdiction || null,
      tags: body.tags ? JSON.stringify(body.tags) : undefined,
    },
  });
  return NextResponse.json({ clause });
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const existing = await prisma.clause.findFirst({ where: { id: params.id, firmId: user.firmId }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.clause.delete({ where: { id: existing.id } });
  return NextResponse.json({ success: true });
}
