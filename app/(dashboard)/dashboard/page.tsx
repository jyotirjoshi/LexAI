import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { formatRelativeDate, getDaysUntil, getPriorityColor, getMatterTypeLabel } from '@/lib/utils';

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  const user = session.user as { id: string; firmId?: string; name?: string };

  // Fetch stats
  const [activeMatters, upcomingDeadlines, recentDocs, timeThisMonth, recentEntries] = await Promise.all([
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
    { label: 'Upload Document', href: '/documents', icon: '📄' },
    { label: 'Legal Research', href: '/research', icon: '🔍' },
    { label: 'Generate Draft', href: '/drafts', icon: '✍️' },
    { label: 'Log Time', href: '/billing', icon: '⏱️' },
    { label: 'New Matter', href: '/matters', icon: '📁' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy-800">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'},{' '}
            {(user.name || 'Counselor').split(' ')[0]}
          </p>
        </div>
        <div className="text-sm text-gray-500">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="bg-white rounded-xl p-5 shadow-card hover:shadow-card-hover transition-all card-hover">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500 font-medium">{stat.label}</p>
                <p className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
              </div>
              <div className={`p-2.5 rounded-lg ${stat.bg} ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming Deadlines */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-navy-800">Upcoming Deadlines</h2>
            <Link href="/matters" className="text-sm text-navy-600 hover:text-navy-800 font-medium">
              View all →
            </Link>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <p className="text-sm">No upcoming deadlines</p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingDeadlines.map((deadline) => {
                const daysUntil = getDaysUntil(deadline.dueDate);
                const isUrgent = daysUntil <= 3;
                return (
                  <div key={deadline.id} className={`flex items-center gap-4 p-3 rounded-lg border ${isUrgent ? 'border-red-100 bg-red-50' : 'border-gray-100 bg-gray-50'}`}>
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${isUrgent ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                      <span className="text-xs font-bold">{daysUntil}d</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{deadline.title}</p>
                      <p className="text-xs text-gray-500 truncate">{deadline.matter?.title}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${getPriorityColor(deadline.priority)}`}>
                        {deadline.priority}
                      </span>
                      <p className="text-xs text-gray-400 mt-1">{formatRelativeDate(deadline.dueDate)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-card p-6">
          <h2 className="text-base font-semibold text-navy-800 mb-5">Quick Actions</h2>
          <div className="space-y-2">
            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-navy-50 transition-colors group"
              >
                <span className="text-lg">{action.icon}</span>
                <span className="text-sm font-medium text-gray-700 group-hover:text-navy-800">{action.label}</span>
                <svg className="w-4 h-4 text-gray-300 group-hover:text-navy-400 ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Matters */}
      <div className="bg-white rounded-xl shadow-card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-navy-800">Recent Matters</h2>
          <Link href="/matters" className="text-sm text-navy-600 hover:text-navy-800 font-medium">
            View all →
          </Link>
        </div>
        {recentEntries.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <p className="text-sm">No matters yet. <Link href="/matters" className="text-navy-600 hover:underline">Create your first matter</Link></p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Matter</th>
                  <th className="text-left py-3 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Client</th>
                  <th className="text-left py-3 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                  <th className="text-left py-3 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="text-left py-3 px-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentEntries.map((matter) => (
                  <tr key={matter.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="py-3 px-2">
                      <Link href={`/matters/${matter.id}`} className="font-medium text-navy-800 hover:underline line-clamp-1">
                        {matter.title}
                      </Link>
                    </td>
                    <td className="py-3 px-2 text-gray-600">{matter.clientName}</td>
                    <td className="py-3 px-2 text-gray-500">{getMatterTypeLabel(matter.type)}</td>
                    <td className="py-3 px-2">
                      <span className={`badge border ${matter.status === 'ACTIVE' || matter.status === 'IN_PROGRESS' ? 'text-blue-700 bg-blue-50 border-blue-200' : matter.status === 'OPEN' ? 'text-green-700 bg-green-50 border-green-200' : 'text-gray-700 bg-gray-50 border-gray-200'}`}>
                        {matter.status}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-gray-400 text-xs">{formatRelativeDate(matter.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

