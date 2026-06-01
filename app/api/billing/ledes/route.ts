import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { canEditBilling } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { firmId?: string; name?: string; role?: string; id?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const matterId = searchParams.get('matterId');
  if (!matterId) return NextResponse.json({ error: 'matterId required' }, { status: 400 });

  const matter = await prisma.matter.findUnique({ where: { id: matterId }, include: { firm: true } });
  if (!matter) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (!canEditBilling(user, matter)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const entries = await prisma.timeEntry.findMany({
    where: { matterId, billable: true },
    include: { user: true },
    orderBy: { date: 'asc' },
  });

  const lines: string[] = [];
  lines.push('LEDES1998B');
  lines.push('INVOICE_DATE|INVOICE_NUMBER|CLIENT_ID|LAW_FIRM_MATTER_ID|INVOICE_TOTAL|BILLING_START_DATE|BILLING_END_DATE|INVOICE_DESCRIPTION|LINE_ITEM_NUMBER|EXP/FEE/INV_ADJ_TYPE|LINE_ITEM_NUMBER_OF_UNITS|LINE_ITEM_UNIT_COST|LINE_ITEM_BILLED_UNITS|LINE_ITEM_DESCRIPTION|LINE_ITEM_TASK_CODE|LINE_ITEM_EXPENSE_CODE|LINE_ITEM_UNIT|TIMEKEEPER_ID|TIMEKEEPER_NAME|TIMEKEEPER_CLASSIFICATION|CLIENT_MATTER_ID[]');

  const invoiceDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
  const total = entries.reduce((s, e) => s + (e.billableHours || e.hours) * (e.rate || 350), 0);
  const dates = entries.map((e) => new Date(e.date)).sort((a, b) => a.getTime() - b.getTime());
  const startDate = dates[0] ? dates[0].toISOString().slice(0, 10).replace(/-/g, '') : invoiceDate;
  const endDate = dates[dates.length - 1] ? dates[dates.length - 1].toISOString().slice(0, 10).replace(/-/g, '') : invoiceDate;

  entries.forEach((e, idx) => {
    const units = e.billableHours || e.hours;
    const cost = e.rate || 350;
    const billed = units * cost;
    const entryDate = new Date(e.date).toISOString().slice(0, 10).replace(/-/g, '');
    lines.push(`${entryDate}|${invoiceNo}|${matter.clientName}|${matter.id.slice(0, 8)}|${total.toFixed(2)}|${startDate}|${endDate}|Legal Services|${idx + 1}|F|${units}|${cost}|${billed.toFixed(2)}|${e.narrative || e.description}|L120||HRS|${e.userId.slice(0, 8)}|${e.user?.name || 'Attorney'}|AT|${matter.id}[]`);
  });

  const ledesContent = lines.join('\n');
  return new NextResponse(ledesContent, {
    headers: {
      'Content-Type': 'text/plain',
      'Content-Disposition': `attachment; filename="LEDES_${matter.id.slice(0, 8)}_${invoiceDate}.txt"`,
    },
  });
}
