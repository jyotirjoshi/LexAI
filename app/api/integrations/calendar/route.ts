import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }

  if (!hasRole((session.user as { role?: string }).role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const connections = await prisma.calendarConnection.findMany({
    where: { firmId: user.firmId },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { name: true, email: true } },
      calendarEventSyncs: { select: { id: true } },
    },
  });

  return NextResponse.json({
    connections,
  });
}