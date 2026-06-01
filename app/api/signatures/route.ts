import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import * as docusign from '@/lib/esign/docusign';
import { hasRole } from '@/lib/rbac';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { firmId?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  }

  const signatureRequests = await prisma.signatureRequest.findMany({
    where: { firmId: user.firmId },
    orderBy: { updatedAt: 'desc' },
    include: {
      document: { select: { id: true, originalName: true, signatureStatus: true } },
      createdBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ signatureRequests });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm context' }, { status: 400 });
  }

  if (!hasRole(user.role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json();
  const documentId = String(body.documentId || '').trim();
  const provider = String(body.provider || 'INTERNAL').trim() || 'INTERNAL';
  const recipients = Array.isArray(body.recipients) ? body.recipients : [];

  if (!documentId || recipients.length === 0) {
    return NextResponse.json({ error: 'documentId and recipients are required' }, { status: 400 });
  }

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: { matter: { select: { firmId: true } } },
  });

  if (!document || document.matter?.firmId !== user.firmId) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  const signatureRequest = await prisma.signatureRequest.create({
    data: {
      firmId: user.firmId,
      documentId,
      createdById: user.id,
      provider,
      recipients: JSON.stringify(recipients),
      status: 'PENDING',
    },
  });
  await prisma.document.update({ where: { id: documentId }, data: { signatureStatus: 'REQUESTED' } });

  // If using DocuSign, create an envelope and persist envelopeId
  if (provider.toLowerCase() === 'docusign') {
    try {
      const documentUrl = `${process.env.NEXTAUTH_URL || ''}/api/documents/${documentId}/download`;
      const returnUrl = `${process.env.NEXTAUTH_URL || ''}`;
      const envelope = await docusign.createEnvelope(documentUrl, recipients, returnUrl);

      await prisma.signatureRequest.update({ where: { id: signatureRequest.id }, data: { envelopeId: envelope.envelopeId } });

      return NextResponse.json({ signatureRequest: { ...signatureRequest, envelopeId: envelope.envelopeId }, signingUrl: envelope.signingUrl });
    } catch (err) {
      // Fall back to internal signing URL but mark error
      await prisma.signatureRequest.update({ where: { id: signatureRequest.id }, data: { status: 'ERROR' } });
      return NextResponse.json({ error: 'Failed to create DocuSign envelope' }, { status: 500 });
    }
  }

  return NextResponse.json({ signatureRequest, signingUrl: `${process.env.NEXTAUTH_URL || ''}/signatures/${signatureRequest.signingToken}` });
}