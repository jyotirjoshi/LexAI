import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction } from '@/lib/audit';

function parseAmount(value: unknown): number {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Amount must be a positive number');
  }
  return amount;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated with current user' }, { status: 400 });

  const trustAccounts = await prisma.trustAccount.findMany({
    where: { firmId: user.firmId },
    include: {
      client: { select: { id: true, name: true, email: true } },
      matter: { select: { id: true, title: true } },
      transactions: {
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: { authorizedBy: { select: { id: true, name: true, email: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ trustAccounts });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated with current user' }, { status: 400 });

  const body = await req.json();
  const action = String(body.action || 'transaction');

  if (action === 'account') {
    const clientId = String(body.clientId || '').trim();
    if (!clientId) {
      return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
    }

    const client = await prisma.client.findFirst({
      where: { id: clientId, firmId: user.firmId },
      select: { id: true },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found for this firm' }, { status: 404 });
    }

    const matterId = String(body.matterId || '').trim() || null;
    if (matterId) {
      const matter = await prisma.matter.findFirst({
        where: { id: matterId, firmId: user.firmId },
        select: { id: true, clientId: true },
      });

      if (!matter) {
        return NextResponse.json({ error: 'Matter not found for this firm' }, { status: 404 });
      }

      if (matter.clientId && matter.clientId !== clientId) {
        return NextResponse.json({ error: 'Matter does not belong to the selected client' }, { status: 400 });
      }
    }

    const trustAccount = await prisma.trustAccount.create({
      data: {
        firmId: user.firmId,
        clientId,
        matterId,
        balance: Number(body.balance || 0),
        currency: String(body.currency || 'USD').toUpperCase(),
      },
    });

    await logAction({
      firmId: user.firmId,
      userId: user.id,
      action: 'TRUST_ACCOUNT_CREATE',
      resourceType: 'TrustAccount',
      resourceId: trustAccount.id,
      after: trustAccount,
    });

    return NextResponse.json({ trustAccount }, { status: 201 });
  }

  const trustAccountId = String(body.trustAccountId || '').trim();
  const type = String(body.type || '').trim().toUpperCase();
  const description = String(body.description || '').trim();

  if (!trustAccountId || !type || !description) {
    return NextResponse.json({ error: 'trustAccountId, type, and description are required' }, { status: 400 });
  }

  const amount = parseAmount(body.amount);

  const trustAccount = await prisma.trustAccount.findFirst({
    where: { id: trustAccountId, firmId: user.firmId },
  });

  if (!trustAccount) {
    return NextResponse.json({ error: 'Trust account not found' }, { status: 404 });
  }

  const balanceBefore = trustAccount.balance;
  let balanceAfter = balanceBefore;

  if (type === 'DEPOSIT') {
    balanceAfter = balanceBefore + amount;
  } else if (type === 'WITHDRAWAL' || type === 'TRANSFER' || type === 'FEE_EARNED') {
    balanceAfter = balanceBefore - amount;
    if (balanceAfter < 0) {
      return NextResponse.json({ error: 'Withdrawal exceeds available trust balance' }, { status: 400 });
    }
  } else {
    return NextResponse.json({ error: 'Unsupported transaction type' }, { status: 400 });
  }

  const [updatedAccount, transaction] = await prisma.$transaction([
    prisma.trustAccount.update({
      where: { id: trustAccountId },
      data: { balance: balanceAfter },
    }),
    prisma.trustTransaction.create({
      data: {
        trustAccountId,
        type,
        amount,
        description,
        balanceBefore,
        balanceAfter,
        authorizedById: user.id,
      },
      include: {
        authorizedBy: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: `TRUST_TRANSACTION_${type}`,
    resourceType: 'TrustTransaction',
    resourceId: transaction.id,
    before: { balanceBefore },
    after: { balanceAfter, trustAccountId, amount, description },
  });

  return NextResponse.json({ trustAccount: updatedAccount, transaction }, { status: 201 });
}
