import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

function parseRecipients(raw: string): Array<{ name?: string; email?: string; role?: string; signedAt?: string }> {
  try {
    return JSON.parse(raw || '[]') as Array<{ name?: string; email?: string; role?: string; signedAt?: string }>;
  } catch {
    return [];
  }
}

export async function GET(_: NextRequest, { params }: { params: { token: string } }) {
  const signatureRequest = await prisma.signatureRequest.findUnique({
    where: { signingToken: params.token },
    include: {
      document: { select: { id: true, originalName: true, signatureStatus: true } },
      createdBy: { select: { name: true, email: true } },
    },
  });

  if (!signatureRequest) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({
    signatureRequest: {
      ...signatureRequest,
      recipients: parseRecipients(signatureRequest.recipients),
    },
  });
}

export async function POST(req: NextRequest, { params }: { params: { token: string } }) {
  const body = await req.json();
  const signerEmail = String(body.signerEmail || '').trim().toLowerCase();
  const signerName = String(body.signerName || '').trim();
  const signatureText = String(body.signatureText || '').trim();

  if (!signerEmail || !signatureText) {
    return NextResponse.json({ error: 'signerEmail and signatureText are required' }, { status: 400 });
  }

  const signatureRequest = await prisma.signatureRequest.findUnique({
    where: { signingToken: params.token },
    include: { document: true },
  });

  if (!signatureRequest) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const recipients = parseRecipients(signatureRequest.recipients);
  const recipientIndex = recipients.findIndex((recipient) => recipient.email?.toLowerCase() === signerEmail || !recipient.email);
  if (recipientIndex === -1) {
    return NextResponse.json({ error: 'Signer is not on the recipient list' }, { status: 403 });
  }

  recipients[recipientIndex] = {
    ...recipients[recipientIndex],
    name: signerName || recipients[recipientIndex].name,
    email: signerEmail,
    signedAt: new Date().toISOString(),
  };

  const completed = recipients.every((recipient) => Boolean(recipient.signedAt));

  await prisma.signatureRequest.update({
    where: { id: signatureRequest.id },
    data: {
      recipients: JSON.stringify(recipients),
      status: completed ? 'COMPLETED' : 'PARTIALLY_SIGNED',
      completedAt: completed ? new Date() : null,
      auditTrail: JSON.stringify([
        ...(signatureRequest.auditTrail ? JSON.parse(signatureRequest.auditTrail) as unknown[] : []),
        {
          signerEmail,
          signerName,
          signatureText,
          signedAt: new Date().toISOString(),
        },
      ]),
    },
  });

  if (completed) {
    await prisma.document.update({
      where: { id: signatureRequest.documentId },
      data: { signatureStatus: 'SIGNED' },
    });
  }

  return NextResponse.json({ status: completed ? 'COMPLETED' : 'PARTIALLY_SIGNED' });
}