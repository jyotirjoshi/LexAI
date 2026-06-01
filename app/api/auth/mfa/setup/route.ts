import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { generateSecret } from 'otplib';
import QRCode from 'qrcode';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { encryptField } from '@/lib/encryption';

function generateBackupCodes(): string[] {
  return Array.from({ length: 8 }, () => Math.random().toString(36).slice(2, 10).toUpperCase());
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { id: string; email?: string | null; name?: string | null };
  const account = await prisma.user.findUnique({ where: { id: user.id } });

  if (!account) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const secret = generateSecret();
  const issuer = process.env.NEXTAUTH_URL ? new URL(process.env.NEXTAUTH_URL).hostname : 'LexAI';
  const otpauth = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account.email)}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}`;
  const qrDataUrl = await QRCode.toDataURL(otpauth);
  const backupCodes = generateBackupCodes();

  await prisma.user.update({
    where: { id: account.id },
    data: {
      mfaSecret: await encryptField(secret),
      mfaEnabled: false,
    },
  });

  return NextResponse.json({
    qrDataUrl,
    otpauth,
    backupCodes,
  });
}
