import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { generateBillingNarrative } from '@/lib/anthropic';
import { truncateText } from '@/lib/utils';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const activity = await prisma.activityCapture.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: { matter: true, timeEntry: true },
  });

  if (!activity) return NextResponse.json({ error: 'Activity not found' }, { status: 404 });
  if (activity.status === 'DISMISSED') return NextResponse.json({ error: 'Cannot approve a dismissed activity' }, { status: 400 });
  if (activity.timeEntryId && activity.timeEntry) return NextResponse.json({ activity, timeEntry: activity.timeEntry });
  if (!activity.matterId) return NextResponse.json({ error: 'Assign a matter before approval' }, { status: 400 });

  const matter = await prisma.matter.findFirst({
    where: { id: activity.matterId, firmId: user.firmId },
    select: { id: true, title: true, clientName: true },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  const hours = Math.max(0.1, Number((activity.durationMinutes / 60).toFixed(2)) || 0.1);
  const narrative = truncateText(
    activity.narrative || (await generateBillingNarrative(activity.description, matter.title, hours)),
    500
  );

  const timeEntry = await prisma.timeEntry.create({
    data: {
      description: truncateText(activity.description, 200),
      hours,
      billableHours: hours,
      rate: 350,
      narrative,
      matterId: matter.id,
      userId: activity.userId || user.id,
      date: activity.startedAt || new Date(),
      billable: true,
      billed: false,
      activityCapture: { connect: { id: activity.id } },
    },
  });

  const updated = await prisma.activityCapture.update({
    where: { id: activity.id },
    data: { status: 'APPROVED', timeEntryId: timeEntry.id },
    include: {
      matter: { select: { id: true, title: true, clientName: true } },
      client: { select: { id: true, name: true, company: true, email: true } },
      timeEntry: { select: { id: true, hours: true, narrative: true, date: true } },
      user: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ activity: updated, timeEntry });
}
