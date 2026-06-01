import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';

function getAgingBucket(daysPastDue: number): 'Current' | '1-30' | '31-60' | '61-90' | '90+' {
  if (daysPastDue <= 0) return 'Current';
  if (daysPastDue <= 30) return '1-30';
  if (daysPastDue <= 60) return '31-60';
  if (daysPastDue <= 90) return '61-90';
  return '90+';
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const invoices = await prisma.invoice.findMany({
    where: { firmId: user.firmId },
    include: { matter: true },
    orderBy: { createdAt: 'desc' },
  });

  const timeEntries = await prisma.timeEntry.findMany({
    where: { matter: { firmId: user.firmId } },
    include: { matter: true, user: true },
  });

  const now = new Date();
  const accountsReceivable = invoices
    .filter((invoice) => invoice.status !== 'PAID')
    .map((invoice) => {
      const dueDate = invoice.dueDate || invoice.createdAt;
      const daysPastDue = Math.floor((now.getTime() - new Date(dueDate).getTime()) / (1000 * 60 * 60 * 24));
      const bucket = getAgingBucket(daysPastDue);

      return {
        id: invoice.id,
        invoiceNo: invoice.invoiceNo,
        clientName: invoice.clientName,
        matterTitle: invoice.matter.title,
        amount: invoice.amount + (invoice.tax || 0),
        dueDate,
        daysPastDue,
        bucket,
        status: invoice.status,
      };
    });

  const agingSummary = accountsReceivable.reduce(
    (summary, invoice) => {
      summary[invoice.bucket] += invoice.amount;
      summary.total += invoice.amount;
      return summary;
    },
    { Current: 0, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0, total: 0 }
  );

  const matterProfitability = new Map<string, { matterId: string; title: string; revenue: number; cost: number; wipHours: number; billedHours: number }>();
  for (const entry of timeEntries) {
    const matter = matterProfitability.get(entry.matterId) || {
      matterId: entry.matterId,
      title: entry.matter.title,
      revenue: 0,
      cost: 0,
      wipHours: 0,
      billedHours: 0,
    };

    const workedHours = entry.billableHours || entry.hours;
    const value = workedHours * (entry.rate || 350);
    matter.revenue += entry.billed ? value : 0;
    matter.cost += workedHours * (entry.rate || 350) * 0.35;
    matter.wipHours += entry.billed ? 0 : workedHours;
    matter.billedHours += entry.billed ? workedHours : 0;
    matterProfitability.set(entry.matterId, matter);
  }

  const matterProfitabilityReport = Array.from(matterProfitability.values()).map((item) => ({
    ...item,
    profit: item.revenue - item.cost,
    realizationRate: item.wipHours + item.billedHours > 0 ? Math.round((item.billedHours / (item.wipHours + item.billedHours)) * 100) : 0,
  }));

  const attorneyStats = new Map<string, { userId: string; name: string; workedHours: number; billedHours: number; billedValue: number; wipValue: number }>();
  for (const entry of timeEntries) {
    const stat = attorneyStats.get(entry.userId) || {
      userId: entry.userId,
      name: entry.user.name,
      workedHours: 0,
      billedHours: 0,
      billedValue: 0,
      wipValue: 0,
    };

    const workedHours = entry.billableHours || entry.hours;
    const value = workedHours * (entry.rate || 350);
    stat.workedHours += workedHours;
    if (entry.billed) {
      stat.billedHours += workedHours;
      stat.billedValue += value;
    } else {
      stat.wipValue += value;
    }
    attorneyStats.set(entry.userId, stat);
  }

  const realizationByAttorney = Array.from(attorneyStats.values()).map((item) => ({
    ...item,
    realizationRate: item.workedHours > 0 ? Math.round((item.billedHours / item.workedHours) * 100) : 0,
  }));

  const wipReport = timeEntries
    .filter((entry) => !entry.billed)
    .map((entry) => ({
      id: entry.id,
      matterTitle: entry.matter.title,
      attorney: entry.user.name,
      description: entry.description,
      hours: entry.billableHours || entry.hours,
      rate: entry.rate || 350,
      value: (entry.billableHours || entry.hours) * (entry.rate || 350),
    }));

  return NextResponse.json({
    accountsReceivable: {
      summary: agingSummary,
      items: accountsReceivable,
    },
    matterProfitability: matterProfitabilityReport,
    wipReport,
    realizationByAttorney,
  });
}
