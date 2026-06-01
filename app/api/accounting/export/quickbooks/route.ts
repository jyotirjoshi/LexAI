import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'ATTORNEY')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const invoices = await prisma.invoice.findMany({
    where: { firmId: user.firmId },
    include: { matter: { select: { title: true } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  const payload = invoices.map((invoice) => ({
    DocNumber: invoice.invoiceNo,
    CustomerRef: { name: invoice.clientName },
    PrivateNote: invoice.matter.title,
    TxnTaxDetail: {
      TotalTax: Number((invoice.tax || 0).toFixed(2)),
    },
    Line: [
      {
        DetailType: 'SalesItemLineDetail',
        Amount: Number((invoice.amount - (invoice.tax || 0)).toFixed(2)),
        Description: `Legal services for ${invoice.matter.title}`,
      },
    ],
    TotalAmt: Number(invoice.amount.toFixed(2)),
    TxnDate: invoice.createdAt.toISOString().slice(0, 10),
    DueDate: invoice.dueDate?.toISOString().slice(0, 10),
    CurrencyRef: { value: 'USD' },
  }));

  return NextResponse.json({ export: 'quickbooks', invoices: payload });
}
