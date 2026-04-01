import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const clause = await prisma.clause.findUnique({ where: { id: params.id } });
  if (!clause) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ clause });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json();
  const clause = await prisma.clause.update({
    where: { id: params.id },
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
  await prisma.clause.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
