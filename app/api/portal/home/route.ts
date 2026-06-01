import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { decryptField } from '@/lib/encryption';

async function resolveToken(request: NextRequest): Promise<string | null> {
  const cookieToken = cookies().get('portal_access_token')?.value;
  if (cookieToken) return cookieToken;

  const queryToken = request.nextUrl.searchParams.get('token');
  return queryToken || null;
}

export async function GET(req: NextRequest) {
  const token = await resolveToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Portal token required' }, { status: 401 });
  }

  const portalToken = await prisma.portalToken.findUnique({
    where: { token },
    include: {
      client: { select: { id: true, name: true, email: true, company: true } },
      matter: { select: { id: true, title: true, status: true, type: true, jurisdiction: true, description: true } },
      firm: { select: { id: true, name: true } },
    },
  });

  if (!portalToken || portalToken.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Invalid or expired portal session' }, { status: 404 });
  }

  const matterIds = portalToken.matterId ? [portalToken.matterId] : [];
  const documents = await prisma.document.findMany({
    where: {
      matterId: portalToken.matterId ?? undefined,
      sharedWithClientAt: { not: null },
    },
    select: {
      id: true,
      originalName: true,
      summary: true,
      createdAt: true,
      sharedWithClientAt: true,
      signatureStatus: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const deadlines = portalToken.matterId
    ? await prisma.deadline.findMany({
        where: { matterId: portalToken.matterId, status: { not: 'COMPLETED' } },
        select: { id: true, title: true, dueDate: true, priority: true, status: true },
        orderBy: { dueDate: 'asc' },
        take: 10,
      })
    : [];

  const rawMessages = await prisma.communication.findMany({
    where: {
      firmId: portalToken.firmId,
      matterId: portalToken.matterId ?? undefined,
      clientId: portalToken.clientId ?? undefined,
    },
    orderBy: { importedAt: 'asc' },
    take: 100,
  });

  const messages = await Promise.all(
    rawMessages.map(async (message) => ({
      id: message.id,
      subject: message.subject,
      from: message.from,
      to: message.to,
      direction: message.direction,
      body: message.encrypted ? await decryptField(message.body) : message.body,
      sentAt: message.sentAt,
      importedAt: message.importedAt,
    }))
  );

  return NextResponse.json({
    portalToken: {
      id: portalToken.id,
      firmName: portalToken.firm.name,
      client: portalToken.client,
      matter: portalToken.matter,
      expiresAt: portalToken.expiresAt,
    },
    matter: portalToken.matter,
    deadlines,
    documents,
    messages,
  });
}
