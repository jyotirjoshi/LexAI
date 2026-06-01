import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const connection = await prisma.calendarConnection.findFirst({ where: { id: params.id, firmId: user.firmId } });
  if (!connection) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await prisma.calendarConnection.delete({ where: { id: connection.id } });
  return NextResponse.json({ ok: true });
}