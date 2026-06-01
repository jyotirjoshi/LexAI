/**
 * /api/dashboard — Aggregated analytics for the dashboard
 *
 * Returns firm-wide stats:
 * - Matter counts by status
 * - Revenue metrics (billed, invoiced, collected, WIP)
 * - Deadline alerts (overdue, due soon)
 * - Recent activity
 * - Trust account totals
 * - KYC/conflict stats
 * - AI usage summary
 */

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const firmId = user.firmId;
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    // Matters
    mattersByStatus,
    totalMatters,
    newMattersThisMonth,
    // Deadlines
    overdueDeadlines,
    upcomingDeadlines7,
    upcomingDeadlines30,
    // Revenue
    allTimeEntries,
    thisMonthEntries,
    invoicesByStatus,
    // Trust
    trustAccounts,
    // Clients
    totalClients,
    newClientsThisMonth,
    // KYC
    kycByStatus,
    // Conflicts
    recentConflicts,
    // AI
    recentConversations,
    recentResearch,
    // Recent audit
    recentAuditLogs,
  ] = await Promise.all([
    // Matter breakdown by status
    prisma.matter.groupBy({
      by: ['status'],
      where: { firmId },
      _count: { id: true },
    }),
    prisma.matter.count({ where: { firmId } }),
    prisma.matter.count({ where: { firmId, createdAt: { gte: startOfMonth } } }),

    // Deadlines
    prisma.deadline.findMany({
      where: {
        matter: { firmId },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
        dueDate: { lt: now },
      },
      include: { matter: { select: { id: true, title: true, clientName: true } } },
      orderBy: { dueDate: 'asc' },
      take: 10,
    }),
    prisma.deadline.count({
      where: {
        matter: { firmId },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
        dueDate: { gte: now, lte: in7Days },
      },
    }),
    prisma.deadline.count({
      where: {
        matter: { firmId },
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
        dueDate: { gte: now, lte: in30Days },
      },
    }),

    // All time entries for WIP calculation
    prisma.timeEntry.findMany({
      where: { matter: { firmId }, billed: false, billable: true },
      select: { hours: true, rate: true },
    }),
    // This month's entries
    prisma.timeEntry.findMany({
      where: { matter: { firmId }, createdAt: { gte: startOfMonth } },
      select: { hours: true, billable: true, rate: true },
    }),

    // Invoice breakdown
    prisma.invoice.groupBy({
      by: ['status'],
      where: { firmId },
      _sum: { amount: true },
      _count: { id: true },
    }),

    // Trust
    prisma.trustAccount.findMany({
      where: { firmId },
      select: { balance: true, currency: true },
    }),

    // Clients
    prisma.client.count({ where: { firmId } }),
    prisma.client.count({ where: { firmId, createdAt: { gte: startOfMonth } } }),

    // KYC
    prisma.kycRecord.groupBy({
      by: ['overallStatus'],
      where: { firmId },
      _count: { id: true },
    }),

    // Conflicts
    prisma.conflictCheck.findMany({
      where: { firmId, createdAt: { gte: last30Days } },
      select: { cleared: true, createdAt: true },
    }),

    // AI conversations
    prisma.aiConversation.count({ where: { user: { firmId }, createdAt: { gte: last30Days } } }),
    prisma.researchQuery.count({ where: { user: { firmId }, createdAt: { gte: last30Days } } }),

    // Recent audit
    prisma.auditLog.findMany({
      where: { firmId },
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, action: true, resourceType: true, resourceId: true, createdAt: true, user: { select: { name: true } }, userId: true },
    }),
  ]);

  // Revenue calculations
  const wip = allTimeEntries.reduce((sum, e) => sum + e.hours * (e.rate ?? 350), 0);
  const thisMonthHours = thisMonthEntries.reduce((sum, e) => sum + e.hours, 0);
  const thisMonthBilled = thisMonthEntries
    .filter((e) => e.billable)
    .reduce((sum, e) => sum + e.hours * (e.rate ?? 350), 0);

  const invoiceMap: Record<string, { amount: number; count: number }> = {};
  for (const inv of invoicesByStatus) {
    invoiceMap[inv.status] = { amount: inv._sum.amount ?? 0, count: inv._count.id };
  }

  // Trust totals
  const trustTotal = trustAccounts.reduce((sum, a) => sum + a.balance, 0);
  const trustByCurrency: Record<string, number> = {};
  for (const a of trustAccounts) {
    trustByCurrency[a.currency] = (trustByCurrency[a.currency] ?? 0) + a.balance;
  }

  // Matter status map
  const matterStatusMap: Record<string, number> = {};
  for (const m of mattersByStatus) {
    matterStatusMap[m.status] = m._count.id;
  }

  // KYC map
  const kycMap: Record<string, number> = {};
  for (const k of kycByStatus) {
    kycMap[k.overallStatus] = k._count.id;
  }

  // Conflict stats
  const conflictCleared = recentConflicts.filter((c) => c.cleared).length;
  const conflictFlagged = recentConflicts.filter((c) => !c.cleared).length;

  return NextResponse.json({
    matters: {
      total: totalMatters,
      newThisMonth: newMattersThisMonth,
      byStatus: matterStatusMap,
      open: matterStatusMap['OPEN'] ?? 0,
      active: matterStatusMap['ACTIVE'] ?? 0,
      closed: matterStatusMap['CLOSED'] ?? 0,
    },
    deadlines: {
      overdue: overdueDeadlines.length,
      overdueItems: overdueDeadlines.slice(0, 5),
      dueSoon7Days: upcomingDeadlines7,
      dueSoon30Days: upcomingDeadlines30,
    },
    revenue: {
      wip: Math.round(wip * 100) / 100,
      thisMonthHours: Math.round(thisMonthHours * 10) / 10,
      thisMonthBilled: Math.round(thisMonthBilled * 100) / 100,
      invoicedTotal: invoiceMap['SENT']?.amount ?? 0 + (invoiceMap['OVERDUE']?.amount ?? 0),
      collectedTotal: invoiceMap['PAID']?.amount ?? 0,
      drafts: invoiceMap['DRAFT'] ?? { amount: 0, count: 0 },
      sent: invoiceMap['SENT'] ?? { amount: 0, count: 0 },
      paid: invoiceMap['PAID'] ?? { amount: 0, count: 0 },
      overdue: invoiceMap['OVERDUE'] ?? { amount: 0, count: 0 },
    },
    trust: {
      totalBalance: Math.round(trustTotal * 100) / 100,
      accountCount: trustAccounts.length,
      byCurrency: trustByCurrency,
    },
    clients: {
      total: totalClients,
      newThisMonth: newClientsThisMonth,
    },
    compliance: {
      kyc: kycMap,
      kycPending: kycMap['ID_REQUIRED'] ?? 0,
      kycFlagged: (kycMap['SANCTIONS_HIT'] ?? 0) + (kycMap['PEP_REVIEW_REQUIRED'] ?? 0),
      conflictsChecked: recentConflicts.length,
      conflictsCleared: conflictCleared,
      conflictsFlagged: conflictFlagged,
    },
    ai: {
      conversationsLast30Days: recentConversations,
      researchQueriesLast30Days: recentResearch,
    },
    recentActivity: recentAuditLogs.map((log) => ({
      id: log.id,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      userName: log.user?.name ?? 'System',
      createdAt: log.createdAt,
    })),
    generatedAt: now.toISOString(),
  });
}
