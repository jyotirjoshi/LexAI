'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { formatRelativeDate, getDaysUntil, getPriorityColor, getMatterTypeLabel } from '@/lib/utils';
import { Abstract3DModel } from '@/components/ui/Abstract3DModel';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } },
};

export default function DashboardClient({
  user,
  stats,
  upcomingDeadlines,
  quickActions,
  recentEntries,
  activityFeed,
}: any) {
  return (
    <div className="relative w-full max-w-7xl mx-auto space-y-8 pb-12">
      {/* 3D Premium Header Background */}
      <div className="absolute top-0 left-0 right-0 h-[400px] -z-10 overflow-hidden opacity-30 pointer-events-none mix-blend-multiply dark:mix-blend-screen rounded-3xl">
        <Abstract3DModel />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/50 to-background" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="pt-12 pb-6"
      >
        <h1 className="text-4xl font-extrabold tracking-tight text-foreground">
          Welcome back, {(user.name || 'Counselor').split(' ')[0]}
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Here's what's happening across your practice today.
        </p>
      </motion.div>

      <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat: any) => (
          <motion.div key={stat.label} variants={itemVariants}>
            <Link href={stat.href} className="block group">
              <div className="bg-card/80 backdrop-blur-md rounded-2xl p-6 shadow-sm border border-border/50 hover:shadow-lg hover:border-primary/50 transition-all duration-300 transform group-hover:-translate-y-1">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-muted-foreground tracking-wide uppercase">{stat.label}</p>
                    <p className={`text-4xl font-black mt-2 tracking-tighter ${stat.color}`}>{stat.value}</p>
                  </div>
                  <div className={`p-3 rounded-xl ${stat.bg} ${stat.color} bg-opacity-20`}>
                    {stat.icon}
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.div>

      <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid lg:grid-cols-3 gap-8">
        {/* Upcoming Deadlines */}
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card/80 backdrop-blur-md rounded-2xl shadow-sm border border-border/50 p-7">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-foreground">Upcoming Deadlines</h2>
            <Link href="/matters" className="text-sm text-primary hover:underline font-semibold">
              View all
            </Link>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-sm">No upcoming deadlines.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingDeadlines.map((deadline: any) => {
                const daysUntil = getDaysUntil(deadline.dueDate);
                const isUrgent = daysUntil <= 3;
                return (
                  <motion.div
                    key={deadline.id}
                    whileHover={{ scale: 1.01 }}
                    className={`flex items-center gap-5 p-4 rounded-xl border transition-colors ${
                      isUrgent ? 'border-destructive/30 bg-destructive/5' : 'border-border bg-muted/30 hover:bg-muted'
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${isUrgent ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
                      <span className="text-sm font-black">{daysUntil}d</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-base font-semibold text-foreground truncate">{deadline.title}</p>
                      <p className="text-sm text-muted-foreground truncate mt-0.5">{deadline.matter?.title}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-xs font-bold px-3 py-1 rounded-full border uppercase tracking-wider ${getPriorityColor(deadline.priority)}`}>
                        {deadline.priority}
                      </span>
                      <p className="text-xs text-muted-foreground mt-2 font-medium">{formatRelativeDate(deadline.dueDate)}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Quick Actions */}
        <motion.div variants={itemVariants} className="bg-card/80 backdrop-blur-md rounded-2xl shadow-sm border border-border/50 p-7">
          <h2 className="text-xl font-bold text-foreground mb-6">Quick Actions</h2>
          <div className="space-y-3">
            {quickActions.map((action: any) => (
              <motion.div key={action.label} whileHover={{ x: 5 }}>
                <Link href={action.href} className="flex items-center gap-4 p-4 rounded-xl border border-border bg-muted/30 hover:bg-primary/5 hover:border-primary/30 hover:text-primary transition-all group">
                  <span className="text-sm font-semibold text-foreground group-hover:text-primary">{action.label}</span>
                  <svg className="w-5 h-5 text-muted-foreground group-hover:text-primary ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </motion.div>

      {/* Recent Matters */}
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid lg:grid-cols-3 gap-8">
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-card/80 backdrop-blur-md rounded-2xl shadow-sm border border-border/50 p-7">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-foreground">Recent Matters</h2>
            <Link href="/matters" className="text-sm text-primary hover:underline font-semibold">
              View all
            </Link>
          </div>
          {recentEntries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">No matters yet. <Link href="/matters" className="text-primary hover:underline">Create your first matter</Link></p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-4 px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">Matter</th>
                    <th className="text-left py-4 px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">Client</th>
                    <th className="text-left py-4 px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">Type</th>
                    <th className="text-left py-4 px-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentEntries.map((matter: any) => (
                    <tr key={matter.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="py-4 px-2">
                        <Link href={`/matters/${matter.id}`} className="font-semibold text-foreground hover:text-primary transition-colors line-clamp-1">
                          {matter.title}
                        </Link>
                      </td>
                      <td className="py-4 px-2 text-muted-foreground font-medium">{matter.clientName}</td>
                      <td className="py-4 px-2 text-muted-foreground font-medium">{getMatterTypeLabel(matter.type)}</td>
                      <td className="py-4 px-2">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${matter.status === 'ACTIVE' || matter.status === 'IN_PROGRESS' ? 'text-primary bg-primary/10 border-primary/20' : matter.status === 'OPEN' ? 'text-green-600 bg-green-100 border-green-200' : 'text-muted-foreground bg-muted border-border'}`}>
                          {matter.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>

        {/* Activity Feed */}
        <motion.div variants={itemVariants} className="bg-card/80 backdrop-blur-md rounded-2xl shadow-sm border border-border/50 p-7">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-foreground">Activity Feed</h2>
          </div>
          <div className="space-y-3">
            {activityFeed.map((item: any) => (
              <div key={item.id} className="flex items-start gap-3 rounded-xl border border-border/50 bg-muted/20 px-4 py-3 text-sm">
                <div className="mt-0.5 w-2 h-2 rounded-full bg-primary/50 shrink-0" />
                <div>
                  <p className="font-semibold text-foreground leading-tight">{item.action.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-muted-foreground mt-1">{item.resourceType}</p>
                </div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground ml-auto whitespace-nowrap">{formatRelativeDate(item.createdAt)}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
