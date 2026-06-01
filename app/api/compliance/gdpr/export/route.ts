import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { canPerformGDPR } from '@/lib/permissions';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated' }, { status: 403 });
  if (!canPerformGDPR(user)) return NextResponse.json({ error: 'Insufficient permissions — PARTNER+ required' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { clientId } = body;
  if (!clientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 });

  const client = await prisma.client.findFirst({
    where: { id: clientId, firmId: user.firmId },
    include: {
      matters: {
        include: {
          invoices: { select: { invoiceNo: true, amount: true, status: true, createdAt: true } },
          deadlines: { select: { title: true, dueDate: true, status: true } },
        },
      },
      kycRecords: { select: { checkedAt: true, overallStatus: true } },
      communications: { select: { subject: true, direction: true, importedAt: true } },
      trustAccounts: {
        include: { transactions: { select: { type: true, amount: true, createdAt: true, description: true } } },
      },
    },
  });

  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  // Build SAR export
  const exportData = {
    exportedAt: new Date().toISOString(),
    requestBasis: 'GDPR Article 20 — Right to Data Portability / Subject Access Request',
    firmId: user.firmId,
    personal: {
      id: client.id,
      name: client.name,
      email: client.email,
      phone: client.phone,
      company: client.company,
      type: client.type,
      status: client.status,
      createdAt: client.createdAt,
    },
    matters: client.matters.map(m => ({
      id: m.id,
      title: m.title,
      type: m.type,
      status: m.status,
      jurisdiction: m.jurisdiction,
      createdAt: m.createdAt,
      invoices: m.invoices.map(inv => ({
        invoiceNo: inv.invoiceNo,
        amount: inv.amount,
        status: inv.status,
        createdAt: inv.createdAt,
      })),
      upcomingDeadlines: m.deadlines.filter(d => d.status !== 'COMPLETED').map(d => ({
        title: d.title,
        dueDate: d.dueDate,
        status: d.status,
      })),
    })),
    communications: client.communications.map(c => ({
      subject: c.subject,
      direction: c.direction,
      date: c.importedAt,
    })),
    trustAccounts: client.trustAccounts.map(ta => ({
      balance: ta.balance,
      currency: ta.currency,
      transactionCount: ta.transactions.length,
      transactions: ta.transactions.map(tx => ({
        type: tx.type,
        amount: tx.amount,
        description: tx.description,
        date: tx.createdAt,
      })),
    })),
    kycChecks: client.kycRecords.map(k => ({
      checkedAt: k.checkedAt,
      overallStatus: k.overallStatus,
    })),
    notice: 'This export contains all personal data held about you by the firm as of the export date. Document content is not included in this export as it may contain privileged legal information.',
  };

  // Log the SAR export
  const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined;
  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.GDPR_EXPORT,
    resourceType: 'Client',
    resourceId: clientId,
    metadata: {
      exportedAt: new Date().toISOString(),
      gdprBasis: 'Art. 20 GDPR — Subject Access Request',
    },
    ipAddress,
  });

  return NextResponse.json({ export: exportData });
}