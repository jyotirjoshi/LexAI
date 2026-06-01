import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET(req: NextRequest) {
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
    InvoiceNumber: invoice.invoiceNo,
    ContactName: invoice.clientName,
    Reference: invoice.matter.title,
    Status: invoice.status,
    SubTotal: Number((invoice.amount - (invoice.tax || 0)).toFixed(2)),
    TotalTax: Number((invoice.tax || 0).toFixed(2)),
    Total: Number(invoice.amount.toFixed(2)),
    DueDate: invoice.dueDate?.toISOString().slice(0, 10),
    Date: invoice.createdAt.toISOString().slice(0, 10),
    CurrencyCode: 'USD',
  }));

  const format = req.nextUrl.searchParams.get('format') || 'json';
  if (format === 'xml') {
    const xml = `<Invoices>${payload
      .map((invoice) => `<Invoice><InvoiceNumber>${escapeXml(invoice.InvoiceNumber)}</InvoiceNumber><ContactName>${escapeXml(invoice.ContactName)}</ContactName><Reference>${escapeXml(invoice.Reference)}</Reference><Status>${escapeXml(invoice.Status)}</Status><SubTotal>${invoice.SubTotal.toFixed(2)}</SubTotal><TotalTax>${invoice.TotalTax.toFixed(2)}</TotalTax><Total>${invoice.Total.toFixed(2)}</Total><Date>${invoice.Date}</Date><DueDate>${invoice.DueDate || ''}</DueDate><CurrencyCode>${invoice.CurrencyCode}</CurrencyCode></Invoice>`)
      .join('')}</Invoices>`;
    return new NextResponse(xml, { headers: { 'Content-Type': 'application/xml' } });
  }

  return NextResponse.json({ export: 'xero', invoices: payload });
}
