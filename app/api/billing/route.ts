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

    const entries = await prisma.timeEntry.findMany({
      where: {
        matter: { firmId: user.firmId },
      },
      include: {
        matter: { select: { id: true, title: true, clientName: true } },
        user: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      take: 100,
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error('Billing fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch time entries' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string };
    const body = await req.json();

    const { matterId, description, hours, rate, narrative, billable, date } = body;

    if (!matterId || !description || !hours) {
      return NextResponse.json({ error: 'Matter, description, and hours are required' }, { status: 400 });
    }

    const matter = await prisma.matter.findUnique({ where: { id: matterId } });
    if (!matter) {
      return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
    }

    const entry = await prisma.timeEntry.create({
      data: {
        description,
        hours: parseFloat(hours),
        billableHours: billable ? parseFloat(hours) : 0,
        rate: parseFloat(rate || '350'),
        narrative: narrative || description,
        matterId,
        userId: user.id,
        date: date ? new Date(date) : new Date(),
        billable: billable !== false,
        billed: false,
      },
      include: {
        matter: { select: { id: true, title: true, clientName: true } },
        user: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    console.error('Time entry create error:', error);
    return NextResponse.json({ error: 'Failed to create time entry' }, { status: 500 });
  }
}

