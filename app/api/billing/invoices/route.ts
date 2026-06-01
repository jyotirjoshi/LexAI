/**
 * /api/billing/invoices — Invoice management
 *
 * GET  — list invoices (firm-scoped, paginated, filterable by status/matter)
 * POST — generate invoice from time entries + optional manual line items
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { canEditBilling } from '@/lib/permissions';
import { hasMinimumRole, ROLES } from '@/lib/rbac';

function generateInvoiceNo(firmId: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const prefix = firmId.slice(-4).toUpperCase();
  return `INV-${prefix}-${ts}-${rand}`;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const { searchParams } = req.nextUrl;
  const status = searchParams.get('status') || undefined;
  const matterId = searchParams.get('matterId') || undefined;
  const clientName = searchParams.get('clientName') || undefined;
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const limit = Math.min(100, Number(searchParams.get('limit') || '20'));
  const overdueOnly = searchParams.get('overdueOnly') === 'true';

  const now = new Date();
  const where = {
    firmId: user.firmId,
    ...(status ? { status } : {}),
    ...(matterId ? { matterId } : {}),
    ...(clientName ? { clientName: { contains: clientName, mode: 'insensitive' as const } } : {}),
    ...(overdueOnly ? {
      status: { in: ['SENT', 'OVERDUE'] },
      dueDate: { lt: now },
    } : {}),
  };

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        matter: { select: { id: true, title: true, type: true } },
        entries: { select: { id: true, description: true, hours: true, rate: true, billable: true } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  // Auto-mark overdue invoices
  const sentInvoices = invoices.filter((i) => i.status === 'SENT' && i.dueDate && i.dueDate < now);
  if (sentInvoices.length > 0) {
    await prisma.invoice.updateMany({
      where: { id: { in: sentInvoices.map((i) => i.id) } },
      data: { status: 'OVERDUE' },
    });
    for (const inv of sentInvoices) {
      inv.status = 'OVERDUE'; // update in-memory for response
    }
  }

  // Summary stats
  const summary = invoices.reduce(
    (acc, inv) => {
      acc.total += inv.amount;
      acc[inv.status.toLowerCase()] = (acc[inv.status.toLowerCase()] ?? 0) + inv.amount;
      return acc;
    },
    { total: 0 } as Record<string, number>
  );

  return NextResponse.json({ invoices, total, page, limit, pages: Math.ceil(total / limit), summary });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasMinimumRole(user.role, ROLES.ATTORNEY)) {
    return NextResponse.json({ error: 'Forbidden — ATTORNEY+ required' }, { status: 403 });
  }

  const body = await req.json();
  const matterId = String(body.matterId || '').trim();
  const timeEntryIds: string[] = Array.isArray(body.timeEntryIds) ? body.timeEntryIds : [];
  const notes = String(body.notes || '').trim() || null;
  const currency = String(body.currency || 'GBP').toUpperCase();
  const vatRate = Number(body.vatRate ?? 0);
  const dueDays = Number(body.dueDays ?? 30);
  const discountPercent = Math.max(0, Math.min(100, Number(body.discountPercent ?? 0)));

  if (!matterId) return NextResponse.json({ error: 'matterId is required' }, { status: 400 });

  // Validate matter
  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId: user.firmId },
    select: { id: true, firmId: true, assignedTo: true, clientName: true, title: true },
  });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canEditBilling(user, matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Fetch unbilled time entries for this matter
  const entryWhere = {
    matterId,
    billable: true,
    billed: false,
    ...(timeEntryIds.length > 0 ? { id: { in: timeEntryIds } } : {}),
  };

  const entries = await prisma.timeEntry.findMany({
    where: entryWhere,
    select: { id: true, description: true, hours: true, billableHours: true, rate: true },
  });

  if (entries.length === 0) {
    return NextResponse.json({ error: 'No unbilled time entries found for this matter' }, { status: 400 });
  }

  // Calculate totals
  let subtotal = 0;
  for (const e of entries) {
    const billableHours = e.billableHours ?? e.hours;
    subtotal += billableHours * (e.rate ?? 350);
  }

  const discountAmount = subtotal * (discountPercent / 100);
  const afterDiscount = subtotal - discountAmount;
  const vatAmount = afterDiscount * (vatRate / 100);
  const total = afterDiscount + vatAmount;
  const dueDate = new Date(Date.now() + dueDays * 24 * 60 * 60 * 1000);

  const invoice = await prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.create({
      data: {
        invoiceNo: generateInvoiceNo(user.firmId!),
        matterId,
        clientName: matter.clientName,
        amount: Math.round(afterDiscount * 100) / 100,
        tax: Math.round(vatAmount * 100) / 100,
        vatRate,
        vatAmount: Math.round(vatAmount * 100) / 100,
        status: 'DRAFT',
        dueDate,
        notes,
        currency,
        firmId: user.firmId!,
      },
      include: {
        matter: { select: { id: true, title: true } },
      },
    });

    // Link time entries to invoice and mark as billed
    await tx.timeEntry.updateMany({
      where: { id: { in: entries.map((e) => e.id) } },
      data: { invoiceId: inv.id, billed: true },
    });

    return inv;
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.INVOICE_CREATE,
    resourceType: 'Invoice',
    resourceId: invoice.id,
    after: {
      invoiceNo: invoice.invoiceNo,
      matterId,
      amount: total,
      currency,
      entriesCount: entries.length,
    },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  return NextResponse.json({
    invoice,
    summary: {
      entries: entries.length,
      subtotal: Math.round(subtotal * 100) / 100,
      discount: Math.round(discountAmount * 100) / 100,
      vat: Math.round(vatAmount * 100) / 100,
      total: Math.round(total * 100) / 100,
      currency,
    },
  }, { status: 201 });
}
