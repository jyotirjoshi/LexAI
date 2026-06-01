import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAuditEvent } from '@/lib/audit';
import { canEditBilling } from '@/lib/permissions';

// VAT rates by country code (ISO 3166-1 alpha-2)
const VAT_RATES: Record<string, number> = {
  GB: 20,   // UK standard VAT
  DE: 19,   // Germany
  FR: 20,   // France
  NL: 21,   // Netherlands
  IE: 23,   // Ireland
  ES: 21,   // Spain
  IT: 22,   // Italy
  BE: 21,   // Belgium
  SE: 25,   // Sweden
  PL: 23,   // Poland
  AU: 10,   // Australia GST
  CA: 5,    // Canada GST (federal)
  IN: 18,   // India GST
  US: 0,    // US — no federal sales tax on legal services
};

function getVatRate(countryCode?: string): number {
  if (!countryCode) return 0;
  return VAT_RATES[countryCode.toUpperCase()] ?? 0;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };

  const invoices = await prisma.invoice.findMany({
    where: { firmId: user.firmId },
    include: { matter: { select: { id: true, title: true, clientName: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ invoices });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string; role?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const body = await req.json();
  const {
    matterId,
    entryIds,
    dueDate,
    currency = 'USD',
    countryCode,
    taxRate: explicitTaxRate,
    notes,
  } = body;

  if (!matterId || !entryIds?.length) {
    return NextResponse.json({ error: 'matterId and entryIds are required' }, { status: 400 });
  }

  const matter = await prisma.matter.findFirst({
    where: { id: matterId, firmId },
    select: { id: true, firmId: true, assignedTo: true, clientName: true },
  });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  if (!canEditBilling(user, matter)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const entries = await prisma.timeEntry.findMany({
    where: { id: { in: entryIds }, matterId },
  });

  if (entries.length === 0) {
    return NextResponse.json({ error: 'No matching time entries found' }, { status: 400 });
  }

  const subtotal = entries.reduce(
    (sum, e) => sum + (e.billableHours ?? e.hours) * (e.rate ?? 350),
    0
  );

  // Determine VAT/tax rate
  const taxRate =
    typeof explicitTaxRate === 'number'
      ? explicitTaxRate
      : getVatRate(countryCode);

  const tax = Math.round(subtotal * (taxRate / 100) * 100) / 100;
  const amount = Math.round((subtotal + tax) * 100) / 100;

  const invoiceNo = `INV-${Date.now().toString().slice(-8)}`;

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNo,
      matterId,
      clientName: matter.clientName,
      amount,
      tax,
      status: 'DRAFT',
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 86400000),
      notes: notes || null,
      firmId,
    },
  });

  // Mark entries as billed
  await prisma.timeEntry.updateMany({
    where: { id: { in: entryIds } },
    data: { billed: true, invoiceId: invoice.id },
  });

  await logAuditEvent({
    firmId,
    userId: user.id,
    action: 'INVOICE_CREATE',
    resourceType: 'Invoice',
    resourceId: invoice.id,
    metadata: {
      invoiceNo,
      matterId,
      amount,
      tax,
      taxRate,
      currency,
      entryCount: entries.length,
    },
  });

  return NextResponse.json({
    invoice,
    breakdown: {
      subtotal: Math.round(subtotal * 100) / 100,
      taxRate,
      tax,
      total: amount,
      currency,
      entryCount: entries.length,
    },
  });
}
