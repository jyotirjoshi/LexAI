import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { logAction, AUDIT_ACTIONS } from '@/lib/audit';
import { canPerformGDPR } from '@/lib/permissions';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm associated' }, { status: 403 });
  if (!canPerformGDPR(user)) return NextResponse.json({ error: 'Insufficient permissions — PARTNER+ required' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { clientId } = body;
  if (!clientId) return NextResponse.json({ error: 'clientId is required' }, { status: 400 });

  // Verify client belongs to firm
  const client = await prisma.client.findFirst({
    where: { id: clientId, firmId: user.firmId },
  });
  if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

  const anonymizedName = `ANONYMIZED-${clientId.slice(0, 8).toUpperCase()}`;

  // Anonymize personal data — keeps matter structure for billing audit
  await prisma.client.update({
    where: { id: clientId },
    data: {
      name: anonymizedName,
      email: null,
      phone: null,
      company: 'ANONYMIZED',
      notes: null,
    },
  });

  // Revoke any active portal tokens
  await prisma.portalToken.deleteMany({
    where: { clientId, firmId: user.firmId },
  });

  // Anonymize KYC records (keep structure, remove personal data)
  await prisma.kycRecord.updateMany({
    where: { clientId, firmId: user.firmId },
    data: {
      sourceFundsDeclaration: null,
      notes: 'ANONYMIZED - GDPR Art. 17 erasure',
    },
  });

  // Log the GDPR erasure action
  const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? undefined;
  await logAction({
    firmId: user.firmId,
    userId: user.id,
    action: AUDIT_ACTIONS.GDPR_ERASURE,
    resourceType: 'Client',
    resourceId: clientId,
    metadata: {
      anonymizedAs: anonymizedName,
      performedAt: new Date().toISOString(),
      gdprBasis: 'Art. 17 GDPR — Right to Erasure',
    },
    ipAddress,
  });

  return NextResponse.json({
    success: true,
    message: `Client data anonymized as "${anonymizedName}". Matter records preserved for compliance. Portal access revoked.`,
    anonymizedAs: anonymizedName,
  });
}