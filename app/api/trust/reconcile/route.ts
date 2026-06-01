import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { bankStatementBalance } = body;

  if (typeof bankStatementBalance !== 'number') {
    return NextResponse.json({ error: 'bankStatementBalance must be a number' }, { status: 400 });
  }

  // Sum all trust account balances for this firm
  const accounts = await prisma.trustAccount.findMany({
    where: { firmId: user.firmId },
    select: { balance: true },
  });
  const clientLedgerTotal = accounts.reduce((sum, a) => sum + a.balance, 0);

  // Account balance (total across all client ledgers — should match bank statement)
  const accountBalance = clientLedgerTotal;
  const discrepancy = bankStatementBalance - clientLedgerTotal;
  const matched = Math.abs(discrepancy) < 0.01; // Account for floating point

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: 'TRUST_RECONCILE',
    resourceType: 'TrustAccount',
    metadata: {
      bankStatementBalance,
      clientLedgerTotal,
      discrepancy,
      matched,
      accountCount: accounts.length,
    },
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  return NextResponse.json({
    reconciliation: {
      bankBalance: bankStatementBalance,
      clientLedgerTotal,
      accountBalance,
      discrepancy,
      matched,
      checkedAt: new Date().toISOString(),
      accountCount: accounts.length,
    },
  });
}
