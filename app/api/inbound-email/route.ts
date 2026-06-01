import { NextRequest, NextResponse } from 'next/server';
import { simpleParser } from 'mailparser';
import prisma from '@/lib/db';
import { encryptField } from '@/lib/encryption';
import { logAction } from '@/lib/audit';

type ParsedInbound = {
  recipient?: string;
  from?: string;
  subject?: string;
  text?: string;
  html?: string;
  sentAt?: string;
  attachments?: Array<{ filename?: string; contentType?: string; size?: number }>;
};

function getHeaderValue(headers: Headers | Map<string, unknown> | undefined, ...names: string[]): string {
  if (!headers) return '';
  for (const name of names) {
    const value = typeof (headers as any).get === 'function'
      ? (headers as any).get(name)
      : (headers as any)[name];
    if (value) return value;
  }
  return '';
}

function extractMatterId(recipient: string): string | null {
  const localPart = recipient.split('@')[0]?.toLowerCase() || '';
  const match = localPart.match(/^matter[-_]?([a-z0-9]+)/i);
  return match?.[1] || null;
}

async function parseInboundRequest(req: NextRequest): Promise<ParsedInbound> {
  const contentType = req.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    return (await req.json()) as ParsedInbound;
  }

  if (contentType.includes('multipart/form-data') || contentType.includes('application/x-www-form-urlencoded')) {
    const formData = await req.formData();
    const parsed: ParsedInbound = {};
    for (const [key, value] of Array.from(formData.entries())) {
      const normalizedKey = String(key).toLowerCase();
      if (normalizedKey === 'to' || normalizedKey === 'recipient' || normalizedKey === 'envelope-to') parsed.recipient = String(value);
      if (normalizedKey === 'from') parsed.from = String(value);
      if (normalizedKey === 'subject') parsed.subject = String(value);
      if (normalizedKey === 'text' || normalizedKey === 'body-plain') parsed.text = String(value);
      if (normalizedKey === 'html' || normalizedKey === 'body-html') parsed.html = String(value);
      if (normalizedKey === 'date') parsed.sentAt = String(value);
    }
    return parsed;
  }

  const raw = await req.text();
  if (!raw) return {};

  const parsed = await simpleParser(raw);
  return {
    recipient: getHeaderValue(parsed.headers, 'x-original-to', 'delivered-to', 'to') || parsed.to?.text || '',
    from: parsed.from?.text || '',
    subject: parsed.subject || '(no subject)',
    text: parsed.text || parsed.html || '',
    sentAt: parsed.date?.toISOString(),
    attachments: parsed.attachments.map((attachment) => ({
      filename: attachment.filename || undefined,
      contentType: attachment.contentType || undefined,
      size: attachment.size || undefined,
    })),
  };
}

export async function POST(req: NextRequest) {
  const configuredSecret = process.env.INBOUND_EMAIL_SECRET;
  if (configuredSecret) {
    const providedSecret = req.headers.get('x-inbound-email-secret') || req.nextUrl.searchParams.get('secret') || '';
    if (providedSecret !== configuredSecret) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const payload = await parseInboundRequest(req);
  const recipient = String(payload.recipient || getHeaderValue(req.headers, 'x-original-to', 'delivered-to', 'to')).trim();
  if (!recipient) {
    return NextResponse.json({ error: 'Recipient address is required' }, { status: 400 });
  }

  const matterId = extractMatterId(recipient);
  if (!matterId) {
    return NextResponse.json({ error: 'Could not derive matter from recipient address' }, { status: 400 });
  }

  const matter = await prisma.matter.findUnique({
    where: { id: matterId },
    select: { id: true, firmId: true, clientId: true },
  });

  if (!matter) {
    return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  }

  const rawBody = String(payload.text || payload.html || '').trim();
  const encryptedBody = await encryptField(rawBody || '(empty message)');
  const attachments = JSON.stringify(payload.attachments || []);

  const communication = await prisma.communication.create({
    data: {
      firmId: matter.firmId,
      matterId: matter.id,
      clientId: matter.clientId,
      createdById: null,
      direction: 'INBOUND',
      subject: String(payload.subject || '(no subject)'),
      body: encryptedBody,
      from: String(payload.from || 'unknown@external.local'),
      to: recipient,
      cc: null,
      attachments,
      sentAt: payload.sentAt ? new Date(payload.sentAt) : new Date(),
      importedAt: new Date(),
      encrypted: true,
    },
  });

  await logAction({
    firmId: matter.firmId,
    userId: undefined,
    action: 'INBOUND_EMAIL_IMPORT',
    resourceType: 'Communication',
    resourceId: communication.id,
    after: {
      matterId: matter.id,
      subject: communication.subject,
      recipient,
      attachmentCount: JSON.parse(attachments).length,
    },
    userAgent: req.headers.get('user-agent') ?? undefined,
  });

  return NextResponse.json({ ok: true, communicationId: communication.id, matterId: matter.id });
}
