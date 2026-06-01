/**
 * /api/settings/mfa — TOTP MFA Setup and Verification
 *
 * GET  — generate new TOTP secret + QR code URI for setup
 * POST — verify TOTP code and enable MFA for user
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import * as OTPAuth from 'otpauth';
import crypto from 'crypto';

function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(`${code.slice(0, 4)}-${code.slice(4)}`);
  }
  return codes;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; email?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  // Generate a new secret
  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({
    issuer: 'LexAI',
    label: user.email || 'User',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: secret,
  });

  const uri = totp.toString();
  const base32Secret = secret.base32;

  // Save the pending secret to the user record temporarily
  // We don't set mfaEnabled to true until they verify it
  await prisma.user.update({
    where: { id: user.id },
    data: { mfaSecret: base32Secret },
  });

  return NextResponse.json({
    secret: base32Secret,
    uri, // can be rendered as a QR code by the frontend
  });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const body = await req.json();
  const token = String(body.token || '').trim();

  if (!token || token.length !== 6) {
    return NextResponse.json({ error: 'Invalid token format. Must be 6 digits.' }, { status: 400 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mfaSecret: true, mfaEnabled: true },
  });

  if (!dbUser || !dbUser.mfaSecret) {
    return NextResponse.json({ error: 'MFA setup not initiated. Please request a new QR code.' }, { status: 400 });
  }

  const totp = new OTPAuth.TOTP({
    issuer: 'LexAI',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(dbUser.mfaSecret),
  });

  const delta = totp.validate({ token, window: 1 });

  if (delta === null) {
    await logAction({
      firmId: user.firmId,
      userId: user.id,
      action: AUDIT_ACTIONS.MFA_FAILED,
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
    });
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
  }

  // Token is valid! Enable MFA and generate backup codes
  const backupCodes = generateBackupCodes();
  
  await prisma.user.update({
    where: { id: user.id },
    data: {
      mfaEnabled: true,
      mfaBackupCodes: JSON.stringify(backupCodes),
    },
  });

  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.MFA_SETUP,
    resourceType: 'User',
    resourceId: user.id,
    ipAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined,
  });

  return NextResponse.json({
    success: true,
    backupCodes, // ONLY shown once
  });
}
