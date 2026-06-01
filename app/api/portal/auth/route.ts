import nodemailer from 'nodemailer';
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import prisma from '@/lib/db';
import { randomUUID } from 'crypto';
import { authOptions } from '@/lib/auth';
import { hasRole } from '@/lib/rbac';

function buildTransport() {
  if (process.env.SMTP_URL) {
    return nodemailer.createTransport(process.env.SMTP_URL);
  }

  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
    });
  }

  return null;
}

async function sendMagicLink(email: string, link: string): Promise<boolean> {
  const transport = buildTransport();
  if (!transport || !process.env.PORTAL_EMAIL_FROM) return false;

  await transport.sendMail({
    from: process.env.PORTAL_EMAIL_FROM,
    to: email,
    subject: 'Your secure LexAI portal link',
    text: `Use this secure link to access your portal: ${link}\n\nThis link expires in 7 days and can be used once.`,
  });

  return true;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { firmId?: string; role?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }
  if (!hasRole(user.role, 'ATTORNEY')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const clientId = String(body.clientId || '').trim();
  const matterId = String(body.matterId || '').trim() || null;
  const email = String(body.email || '').trim();

  if (!clientId || !email) {
    return NextResponse.json({ error: 'clientId and email are required' }, { status: 400 });
  }

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, firmId: true, email: true, name: true },
  });

  if (!client || !client.firmId || client.firmId !== user.firmId) {
    return NextResponse.json({ error: 'Client not found' }, { status: 404 });
  }

  if (client.email && client.email.toLowerCase() !== email.toLowerCase()) {
    return NextResponse.json({ error: 'Client email does not match the selected client' }, { status: 400 });
  }

  if (matterId) {
    const matter = await prisma.matter.findFirst({
      where: { id: matterId, firmId: client.firmId },
      select: { id: true, clientId: true },
    });

    if (!matter) {
      return NextResponse.json({ error: 'Matter not found for this firm' }, { status: 404 });
    }

    if (matter.clientId && matter.clientId !== client.id) {
      return NextResponse.json({ error: 'Matter does not belong to the selected client' }, { status: 400 });
    }
  }

  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const portalToken = await prisma.portalToken.create({
    data: {
      firmId: client.firmId,
      clientId,
      matterId,
      token,
      expiresAt,
    },
  });

  const link = `${process.env.NEXTAUTH_URL || ''}/portal/${token}`;
  const sent = await sendMagicLink(email, link);

  return NextResponse.json({
    portalToken,
    link,
    sent,
    recipient: client.email || email,
    clientName: client.name,
  });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') || '';
  if (!token) {
    return NextResponse.json({ error: 'token required' }, { status: 400 });
  }

  const portalToken = await prisma.portalToken.findUnique({ where: { token } });
  if (!portalToken || portalToken.usedAt || portalToken.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Invalid or expired token' }, { status: 404 });
  }

  const updated = await prisma.portalToken.update({
    where: { id: portalToken.id },
    data: { usedAt: new Date() },
  });

  const response = NextResponse.json({ portalToken: updated });
  response.cookies.set('portal_access_token', updated.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/portal',
    expires: updated.expiresAt,
  });

  return response;
}
