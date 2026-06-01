import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { verify } from 'otplib';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { decryptField } from '@/lib/encryption';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { id: string };
  const body = await req.json();
  const code = String(body.code || '').trim();

  if (!code) {
    return NextResponse.json({ error: 'code is required' }, { status: 400 });
  }

  const account = await prisma.user.findUnique({ where: { id: user.id } });
  if (!account?.mfaSecret) {
    return NextResponse.json({ error: 'MFA has not been initialized' }, { status: 400 });
  }

  const secret = await decryptField(account.mfaSecret);
  const isValid = await verify({ token: code, secret });

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid code' }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { mfaEnabled: true },
  });

  return NextResponse.json({ verified: true });
}
