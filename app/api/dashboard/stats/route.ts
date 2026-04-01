import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string };

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      activeMatters,
      pendingDeadlines,
      documentsProcessed,
      hoursAggregate,
      upcomingDeadlines,
    ] = await Promise.all([
      prisma.matter.count({
        where: {
          firmId: user.firmId,
          status: { in: ['OPEN', 'ACTIVE', 'IN_PROGRESS'] },
        },
      }),
      prisma.deadline.count({
        where: {
          matter: { firmId: user.firmId },
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          dueDate: {
            gte: new Date(),
            lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
        },
      }),
      prisma.document.count({
        where: { uploader: { firmId: user.firmId } },
      }),
      prisma.timeEntry.aggregate({
        where: {
          matter: { firmId: user.firmId },
          date: { gte: startOfMonth },
        },
        _sum: { hours: true },
      }),
      prisma.deadline.findMany({
        where: {
          matter: { firmId: user.firmId },
          status: { in: ['PENDING', 'IN_PROGRESS'] },
          dueDate: { gte: new Date() },
        },
        include: {
          matter: { select: { id: true, title: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 5,
      }),
    ]);

    return NextResponse.json({
      activeMatters,
      pendingDeadlines,
      documentsProcessed,
      hoursThisMonth: hoursAggregate._sum.hours || 0,
      upcomingDeadlines,
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}

