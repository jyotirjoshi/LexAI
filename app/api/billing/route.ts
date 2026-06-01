import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { canViewMatter } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = session.user as { id: string; firmId?: string; role?: string };
    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm associated with current user' }, { status: 400 });
    }

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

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

    const user = session.user as { id: string; firmId?: string; role?: string };
    const body = await req.json();

    if (!user.firmId) {
      return NextResponse.json({ error: 'No firm associated with current user' }, { status: 400 });
    }

    if (!hasRole(user.role, 'PARALEGAL')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { matterId, description, hours, rate, narrative, billable, date } = body;

    if (!matterId || !description || !hours) {
      return NextResponse.json({ error: 'Matter, description, and hours are required' }, { status: 400 });
    }

    const matter = await prisma.matter.findFirst({
      where: { id: matterId, firmId: user.firmId },
      select: { id: true, title: true, clientName: true, firmId: true, assignedTo: true },
    });
    if (!matter) {
      return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
    }

    if (!canViewMatter(user, matter)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const parsedHours = Number.parseFloat(String(hours));
    const parsedRate = Number.parseFloat(String(rate || '350'));
    if (!Number.isFinite(parsedHours) || parsedHours <= 0) {
      return NextResponse.json({ error: 'Hours must be a positive number' }, { status: 400 });
    }
    if (!Number.isFinite(parsedRate) || parsedRate < 0) {
      return NextResponse.json({ error: 'Rate must be a valid number' }, { status: 400 });
    }

    const entry = await prisma.timeEntry.create({
      data: {
        description: String(description).trim(),
        hours: parsedHours,
        billableHours: billable ? parsedHours : 0,
        rate: parsedRate,
        narrative: String(narrative || description).trim(),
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

