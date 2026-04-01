import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  const firmId = user.firmId;

  const invoices = await prisma.invoice.findMany({
    where: { firmId },
    include: { matter: true },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ invoices });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string };
  const firmId = user.firmId;
  if (!firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const body = await req.json();
  const { matterId, entryIds, taxRate = 0, dueDate } = body;
  if (!matterId || !entryIds?.length) return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });

  const matter = await prisma.matter.findUnique({ where: { id: matterId } });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });

  const entries = await prisma.timeEntry.findMany({ where: { id: { in: entryIds } } });
  const subtotal = entries.reduce((s, e) => s + (e.billableHours || e.hours) * (e.rate || 350), 0);
  const tax = subtotal * (taxRate / 100);
  const amount = subtotal + tax;

  const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNo,
      matterId,
      clientName: matter.clientName,
      amount: Math.round(amount * 100) / 100,
      tax: Math.round(tax * 100) / 100,
      status: 'DRAFT',
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 86400000),
      firmId,
    },
  });

  await prisma.timeEntry.updateMany({ where: { id: { in: entryIds } }, data: { billed: true, invoiceId: invoice.id } });

  return NextResponse.json({ invoice });
}
