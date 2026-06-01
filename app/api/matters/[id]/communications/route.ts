import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { encryptField, decryptField } from '@/lib/encryption';
import { logAuditEvent } from '@/lib/audit';
import { hasRole } from '@/lib/rbac';
import { canViewMatter } from '@/lib/permissions';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const matter = await prisma.matter.findFirst({
    where: { id: params.id, firmId: user.firmId },
    select: { id: true, firmId: true, assignedTo: true },
  });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canViewMatter(user, matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const communications = await prisma.communication.findMany({
    where: { matterId: params.id, firmId: user.firmId },
    orderBy: { importedAt: 'asc' },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      client: { select: { id: true, name: true } },
    },
  });

  const decrypted = await Promise.all(
    communications.map(async (comm) => {
      let body = comm.body;
      if (comm.encrypted) {
        try {
          body = await decryptField(comm.body);
        } catch {
          body = '[Encrypted message — decryption failed]';
        }
      }
      return {
        id: comm.id,
        direction: comm.direction,
        subject: comm.subject,
        body,
        from: comm.from,
        to: comm.to,
        cc: comm.cc,
        sentAt: comm.sentAt,
        importedAt: comm.importedAt,
        createdBy: comm.createdBy,
        client: comm.client,
      };
    })
  );

  return NextResponse.json({ communications: decrypted });
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string; email?: string | null; name?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const matter = await prisma.matter.findFirst({
    where: { id: params.id, firmId: user.firmId },
    select: { id: true, clientId: true, firmId: true, assignedTo: true },
  });
  if (!matter) return NextResponse.json({ error: 'Matter not found' }, { status: 404 });
  if (!canViewMatter(user, matter)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const subject = String(body.subject || 'Internal note').trim();
  const messageBody = String(body.body || '').trim();
  const direction = String(body.direction || 'INTERNAL').toUpperCase();
  const to = String(body.to || '').trim();

  if (!messageBody) return NextResponse.json({ error: 'body is required' }, { status: 400 });

  const encryptedBody = await encryptField(messageBody);

  const communication = await prisma.communication.create({
    data: {
      firmId: user.firmId,
      matterId: params.id,
      clientId: matter.clientId || null,
      createdById: user.id,
      direction,
      subject,
      body: encryptedBody,
      from: user.email || user.id,
      to: to || null,
      sentAt: new Date(),
      encrypted: true,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'COMMUNICATION_CREATE',
    resourceType: 'Communication',
    resourceId: communication.id,
    metadata: { matterId: params.id, direction, subject },
  });

  return NextResponse.json({
    communication: { ...communication, body: messageBody },
  }, { status: 201 });
}
