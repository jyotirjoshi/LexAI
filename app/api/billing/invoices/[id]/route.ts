/**
 * /api/billing/invoices/[id] — Invoice actions
 *
 * GET    — get invoice details with time entries
 * PATCH  — update invoice status (e.g., mark SENT or PAID)
 * DELETE — delete draft invoice and un-bill time entries
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { canEditBilling } from '@/lib/permissions';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: {
      matter: { select: { id: true, title: true, clientName: true, assignedTo: true } },
      entries: { select: { id: true, date: true, description: true, hours: true, rate: true, billableHours: true } },
    },
  });

  if (!invoice) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });

  return NextResponse.json({ invoice });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: { matter: { select: { id: true, firmId: true, assignedTo: true } } },
  });

  if (!invoice) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  if (!canEditBilling(user, invoice.matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const status = String(body.status || '').trim().toUpperCase();
  const notes = body.notes !== undefined ? String(body.notes).trim() : undefined;

  const validStatuses = ['DRAFT', 'SENT', 'PAID', 'OVERDUE', 'CANCELLED'];
  if (status && !validStatuses.includes(status)) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const updateData: Record<string, unknown> = {};
  if (status) updateData.status = status;
  if (notes !== undefined) updateData.notes = notes || null;

  if (status === 'PAID' && invoice.status !== 'PAID') {
    updateData.paidDate = new Date();
  } else if (status !== 'PAID' && invoice.paidDate) {
    updateData.paidDate = null;
  }

  const updated = await prisma.invoice.update({
    where: { id: params.id },
    data: updateData,
  });

  let action: string = AUDIT_ACTIONS.INVOICE_CREATE; // fallback
  if (status === 'SENT') action = AUDIT_ACTIONS.INVOICE_SEND;
  if (status === 'PAID') action = AUDIT_ACTIONS.INVOICE_PAID;

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: action,
    resourceType: 'Invoice',
    resourceId: params.id,
    before: { status: invoice.status },
    after: { status: updated.status },
  });

  return NextResponse.json({ invoice: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const invoice = await prisma.invoice.findFirst({
    where: { id: params.id, firmId: user.firmId },
    include: { matter: { select: { id: true, firmId: true, assignedTo: true } } },
  });

  if (!invoice) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  if (!canEditBilling(user, invoice.matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  if (invoice.status !== 'DRAFT') {
    return NextResponse.json({ error: 'Only DRAFT invoices can be deleted. Cancel instead.' }, { status: 400 });
  }

  // Atomically un-bill entries and delete invoice
  await prisma.$transaction(async (tx) => {
    await tx.timeEntry.updateMany({
      where: { invoiceId: params.id },
      data: { invoiceId: null, billed: false },
    });
    await tx.invoice.delete({ where: { id: params.id } });
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'INVOICE_DELETE',
    resourceType: 'Invoice',
    resourceId: params.id,
    before: { invoiceNo: invoice.invoiceNo, amount: invoice.amount },
  });

  return NextResponse.json({ success: true });
}
