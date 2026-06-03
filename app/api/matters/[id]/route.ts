/**
 * /api/matters/[id] — Matter detail: GET, PATCH, DELETE
 *
 * GET    — full matter detail with deadlines, documents, time entries, invoices
 * PATCH  — update matter fields + health score recalculation
 * DELETE — soft check (ADMIN only) — warn if open trust accounts
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { canViewMatter, canEditBilling, canDeleteMatter } from '@/lib/permissions';

// Recalculate matter health score (0–100) based on activity metrics
async function computeHealthScore(matterId: string): Promise<number> {
  const [deadlines, timeEntries, documents] = await Promise.all([
    prisma.deadline.findMany({ where: { matterId }, select: { status: true, dueDate: true, priority: true } }),
    prisma.timeEntry.findMany({ where: { matterId }, select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 }),
    prisma.document.count({ where: { matterId } }),
  ]);

  let score = 100;

  // Deduct for overdue deadlines
  const now = new Date();
  const overdue = deadlines.filter((d) => d.status !== 'COMPLETED' && d.dueDate < now);
  const highOverdue = overdue.filter((d) => d.priority === 'HIGH').length;
  const medOverdue = overdue.filter((d) => d.priority === 'MEDIUM').length;
  score -= highOverdue * 20 + medOverdue * 10;

  // Deduct for inactivity (no time entries in 30 days)
  const lastEntry = timeEntries[0]?.createdAt;
  if (!lastEntry || Date.now() - lastEntry.getTime() > 30 * 24 * 60 * 60 * 1000) {
    score -= 15;
  }

  // Boost for documents
  if (documents > 0) score = Math.min(100, score + 5);

  return Math.max(0, Math.min(100, score));
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };

  const matter = await prisma.matter.findUnique({
    where: { id: params.id },
    include: {
      client: { select: { id: true, name: true, email: true, phone: true, type: true, status: true } },
      deadlines: { orderBy: { dueDate: 'asc' } },
      documents: {
        select: {
          id: true, originalName: true, filename: true, mimeType: true, size: true,
          riskScore: true, summary: true, createdAt: true, signatureStatus: true,
          uploader: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
      timeEntries: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { date: 'desc' },
        take: 50,
      },
      invoices: {
        orderBy: { createdAt: 'desc' },
        select: { id: true, invoiceNo: true, amount: true, status: true, dueDate: true, currency: true, createdAt: true },
      },
      conflictChecks: {
        orderBy: { checkedAt: 'desc' },
        take: 5,
        include: { checkedBy: { select: { name: true } } },
      },
      communications: {
        orderBy: { importedAt: 'desc' },
        take: 20,
        select: { id: true, subject: true, direction: true, from: true, importedAt: true, encrypted: true },
      },
      trustAccounts: {
        include: {
          transactions: { orderBy: { createdAt: 'desc' }, take: 10 },
        },
      },
      _count: {
        select: {
          documents: true, deadlines: true, timeEntries: true,
          invoices: true, communications: true,
        },
      },
    },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canViewMatter(user, matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Compute totals
  const totalHours = matter.timeEntries.reduce((sum, e) => sum + e.hours, 0);
  const billedAmount = matter.timeEntries.reduce((sum, e) => sum + (e.billable ? e.hours * (e.rate ?? 350) : 0), 0);
  const invoicedAmount = matter.invoices.reduce((sum, i) => sum + i.amount, 0);
  const paidAmount = matter.invoices.filter((i) => i.status === 'PAID').reduce((sum, i) => sum + i.amount, 0);

  return NextResponse.json({
    matter,
    stats: { totalHours, billedAmount, invoicedAmount, paidAmount, wip: billedAmount - invoicedAmount },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };

  const existing = await prisma.matter.findUnique({
    where: { id: params.id },
    select: { id: true, firmId: true, assignedTo: true, status: true, title: true },
  });

  if (!existing) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canEditBilling(user, existing)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const allowedFields = ['title', 'type', 'status', 'clientName', 'jurisdiction', 'description', 'assignedTo', 'clientId', 'retentionPeriodYears'];
  const updateData: Record<string, unknown> = {};

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field] === '' ? null : body[field];
    }
  }

  // Recalculate health score after update
  const updatedMatter = await prisma.matter.update({
    where: { id: params.id },
    data: updateData,
  });

  const healthScore = await computeHealthScore(params.id);
  const finalMatter = await prisma.matter.update({
    where: { id: params.id },
    data: { healthScore },
  });

  await logAction({
    firmId: user.firmId!,
    userId: user.id,
    action: body.status && body.status !== existing.status ? AUDIT_ACTIONS.MATTER_STATUS_CHANGE : AUDIT_ACTIONS.MATTER_UPDATE,
    resourceType: 'Matter',
    resourceId: params.id,
    before: { status: existing.status, title: existing.title },
    after: updateData,
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  void updatedMatter;
  return NextResponse.json({ matter: finalMatter });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };

  const matter = await prisma.matter.findUnique({
    where: { id: params.id },
    select: { id: true, firmId: true, assignedTo: true, title: true },
  });

  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canDeleteMatter(user, matter)) {
    return NextResponse.json({ error: 'Forbidden — ADMIN only' }, { status: 403 });
  }

  // Warn if open trust accounts
  const openTrust = await prisma.trustAccount.findFirst({
    where: { matterId: params.id, balance: { gt: 0 } },
  });
  if (openTrust) {
    return NextResponse.json({
      error: 'Cannot delete matter with non-zero trust balance. Transfer or close trust account first.',
      trustBalance: openTrust.balance,
    }, { status: 409 });
  }

  await logAction({
    firmId: user.firmId!,
    userId: user.id,
    action: AUDIT_ACTIONS.MATTER_DELETE,
    resourceType: 'Matter',
    resourceId: params.id,
    before: { title: matter.title },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  // Soft delete — never hard delete matters (retention requirement)
  await prisma.matter.update({ where: { id: params.id }, data: { deletedAt: new Date() } });
  return NextResponse.json({ success: true });
}
