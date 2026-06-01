import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { encryptField, decryptField } from '@/lib/encryption';
import { logAction } from '@/lib/audit';
import nodemailer from 'nodemailer';

async function resolvePortalToken(request: NextRequest): Promise<string | null> {
  const cookieToken = cookies().get('portal_access_token')?.value;
  if (cookieToken) return cookieToken;
  return request.nextUrl.searchParams.get('token');
}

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

async function notifyClient(email: string, link: string, subject: string): Promise<boolean> {
  const transport = buildTransport();
  if (!transport || !process.env.PORTAL_EMAIL_FROM) return false;

  await transport.sendMail({
    from: process.env.PORTAL_EMAIL_FROM,
    to: email,
    subject: `New secure portal message: ${subject}`,
    text: `You have a new secure message in your LexAI portal. Open your portal here: ${link}\n\nDo not reply to this email.`,
  });

  return true;
}

async function loadPortalContext(token: string) {
  return prisma.portalToken.findUnique({
    where: { token },
    include: {
      client: { select: { id: true, name: true, email: true } },
      matter: { select: { id: true, title: true } },
    },
  });
}

export async function GET(req: NextRequest) {
  const token = await resolvePortalToken(req);
  if (!token) return NextResponse.json({ error: 'Portal token required' }, { status: 401 });

  const portalToken = await loadPortalContext(token);
  if (!portalToken || portalToken.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Invalid portal token' }, { status: 404 });
  }

  const messages = await prisma.communication.findMany({
    where: {
      firmId: portalToken.firmId,
      matterId: portalToken.matterId ?? undefined,
      clientId: portalToken.clientId ?? undefined,
    },
    orderBy: { importedAt: 'asc' },
  });

  return NextResponse.json({
    messages: await Promise.all(
      messages.map(async (message) => ({
        id: message.id,
        subject: message.subject,
        from: message.from,
        to: message.to,
        direction: message.direction,
        body: message.encrypted ? await decryptField(message.body) : message.body,
        importedAt: message.importedAt,
      }))
    ),
  });
}

export async function POST(req: NextRequest) {
  const token = await resolvePortalToken(req);
  if (!token) return NextResponse.json({ error: 'Portal token required' }, { status: 401 });

  const portalToken = await loadPortalContext(token);
  if (!portalToken || portalToken.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Invalid portal token' }, { status: 404 });
  }

  const body = await req.json();
  const messageText = String(body.message || '').trim();
  if (!messageText) {
    return NextResponse.json({ error: 'message is required' }, { status: 400 });
  }

  const encryptedBody = await encryptField(messageText);
  const message = await prisma.communication.create({
    data: {
      firmId: portalToken.firmId,
      matterId: portalToken.matterId,
      clientId: portalToken.clientId,
      createdById: null,
      direction: 'INBOUND',
      subject: String(body.subject || 'Client message'),
      body: encryptedBody,
      from: portalToken.client?.email || 'client@portal.local',
      to: portalToken.firmId,
      sentAt: new Date(),
      encrypted: true,
    },
  });

  await logAction({
    firmId: portalToken.firmId,
    userId: undefined,
    action: 'PORTAL_MESSAGE_CREATE',
    resourceType: 'Communication',
    resourceId: message.id,
    after: { subject: message.subject, matterId: portalToken.matterId, clientId: portalToken.clientId },
    userAgent: req.headers.get('user-agent') ?? undefined,
  });

  const portalLink = `${process.env.NEXTAUTH_URL || ''}/portal/${token}`;
  await notifyClient(portalToken.client?.email || '', portalLink, String(body.subject || 'Client message')).catch(() => null);

  return NextResponse.json({ message: { ...message, body: messageText } }, { status: 201 });
}
