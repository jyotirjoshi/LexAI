import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const now = new Date();
  const months: { label: string; start: Date; end: Date }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleString('default', { month: 'short', year: '2-digit' }),
      start: d,
      end: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59),
    });
  }

  const allEntries = await prisma.timeEntry.findMany({
    where: {
      matter: { firmId },
      date: { gte: months[0].start },
    },
    include: { matter: true },
  });

  const revenueByMonth = months.map((m) => {
    const entries = allEntries.filter((e) => {
      const d = new Date(e.date);
      return d >= m.start && d <= m.end;
    });
    const revenue = entries.reduce((sum, e) => sum + (e.billable ? (e.billableHours || e.hours) * (e.rate || 350) : 0), 0);
    return { month: m.label, revenue: Math.round(revenue) };
  });

  const matterCounts = await prisma.matter.groupBy({
    by: ['type'],
    where: { firmId },
    _count: true,
  });

  const hoursByType = matterCounts.map((m) => ({
    type: m.type.replace(/_/g, ' '),
    count: m._count,
  }));

  const statusCounts = await prisma.matter.groupBy({
    by: ['status'],
    where: { firmId },
    _count: true,
  });

  const matterStatusDist = statusCounts.map((s) => ({
    status: s.status,
    count: s._count,
  }));

  const topMatters = await prisma.matter.findMany({
    where: { firmId },
    include: { _count: { select: { timeEntries: true } }, timeEntries: true },
    take: 5,
    orderBy: { timeEntries: { _count: 'desc' } },
  });

  const topMattersList = topMatters.map((m) => {
    const hours = m.timeEntries.reduce((s, e) => s + e.hours, 0);
    const revenue = m.timeEntries.reduce((s, e) => s + (e.billable ? (e.billableHours || e.hours) * (e.rate || 350) : 0), 0);
    return { id: m.id, title: m.title, clientName: m.clientName, hours: Math.round(hours * 10) / 10, revenue: Math.round(revenue), status: m.status };
  });

  const totalHours = allEntries.reduce((s, e) => s + e.hours, 0);
  const billableHours = allEntries.filter((e) => e.billable).reduce((s, e) => s + (e.billableHours || e.hours), 0);
  const revenue = allEntries.reduce((s, e) => s + (e.billable ? (e.billableHours || e.hours) * (e.rate || 350) : 0), 0);

  const activeMatters = await prisma.matter.count({ where: { firmId, status: { in: ['OPEN', 'ACTIVE', 'IN_PROGRESS'] } } });
  const newClients = await prisma.client.count({ where: { firmId } }).catch(() => 0);
  const pendingIntakes = await prisma.intake.count({ where: { firmId, status: { in: ['NEW', 'CONTACTED'] } } }).catch(() => 0);

  return NextResponse.json({
    kpis: {
      revenue: Math.round(revenue),
      billableHours: Math.round(billableHours * 10) / 10,
      activeMatters,
      newClients,
      pendingIntakes,
    },
    revenueByMonth,
    hoursByType,
    matterStatusDist,
    topMatters: topMattersList,
    utilization: totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0,
  });
}
