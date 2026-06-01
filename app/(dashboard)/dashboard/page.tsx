import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { formatRelativeDate, getDaysUntil, getPriorityColor, getMatterTypeLabel } from '@/lib/utils';
import DashboardClient from '@/components/dashboard/DashboardClient';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  const user = session.user as { id: string; firmId?: string; name?: string };

  // Fetch stats
  const [activeMatters, upcomingDeadlines, recentDocs, timeThisMonth, recentEntries, activityFeed] = await Promise.all([
    prisma.matter.count({
      where: { firmId: user.firmId || '', status: { in: ['OPEN', 'ACTIVE', 'IN_PROGRESS'] } },
    }),
    prisma.deadline.findMany({
      where: {
        matter: { firmId: user.firmId || '' },
        status: { in: ['PENDING', 'IN_PROGRESS'] },
        dueDate: { gte: new Date() },
      },
      orderBy: { dueDate: 'asc' },
      take: 5,
      include: { matter: { select: { title: true } } },
    }),
    prisma.document.count({
      where: { matter: { firmId: user.firmId || '' } },
    }),
    prisma.timeEntry.aggregate({
      where: {
        matter: { firmId: user.firmId || '' },
        date: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
      _sum: { hours: true },
    }),
    prisma.matter.findMany({
      where: { firmId: user.firmId || '' },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      select: { id: true, title: true, clientName: true, status: true, type: true, updatedAt: true },
    }),
    prisma.auditLog.findMany({
      where: { firmId: user.firmId || '' },
      orderBy: { createdAt: 'desc' },
      take: 12,
    }),
  ]);

  const hoursThisMonth = timeThisMonth._sum.hours || 0;

  const weekDeadlines = upcomingDeadlines.filter(d => getDaysUntil(d.dueDate) <= 7).length;

  const stats = [
    {
      label: 'Active Matters',
      value: activeMatters,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      href: '/matters',
    },
    {
      label: 'Deadlines This Week',
      value: weekDeadlines,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      color: weekDeadlines > 0 ? 'text-amber-600' : 'text-green-600',
      bg: weekDeadlines > 0 ? 'bg-amber-50' : 'bg-green-50',
      href: '/matters',
    },
    {
      label: 'Hours This Month',
      value: hoursThisMonth.toFixed(1),
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      color: 'text-green-600',
      bg: 'bg-green-50',
      href: '/billing',
    },
    {
      label: 'Documents Processed',
      value: recentDocs,
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      color: 'text-purple-600',
      bg: 'bg-purple-50',
      href: '/documents',
    },
  ];

  const quickActions = [
    { label: 'Upload Document', href: '/documents' },
    { label: 'Legal Research', href: '/research' },
    { label: 'Generate Draft', href: '/drafts' },
    { label: 'Log Time', href: '/billing' },
    { label: 'New Matter', href: '/matters' },
  ];

  return (
    <DashboardClient 
      user={user}
      stats={stats}
      upcomingDeadlines={upcomingDeadlines}
      quickActions={quickActions}
      recentEntries={recentEntries}
      activityFeed={activityFeed}
    />
  );
}

