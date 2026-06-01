import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { buildActivityDescription, buildActivityTitle, matchActivityToMatter, normalizeActivityPayload } from '@/lib/activity';
import { logAuditEvent } from '@/lib/audit';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });

  const activities = await prisma.activityCapture.findMany({
    where: { firmId: user.firmId },
    include: {
      matter: { select: { id: true, title: true, clientName: true } },
      client: { select: { id: true, name: true, company: true, email: true } },
      timeEntry: { select: { id: true, hours: true, narrative: true, date: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return NextResponse.json({ activities });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const payloads = Array.isArray(body?.activities) ? body.activities : [body];
  if (payloads.length === 0) return NextResponse.json({ error: 'No activities provided' }, { status: 400 });

  const created = [];

  for (const raw of payloads) {
    const normalized = normalizeActivityPayload({
      ...raw,
      userId: user.id,
      title: raw?.title || buildActivityTitle(raw),
      description: raw?.description || buildActivityDescription(raw),
    });

    const suggestion = await matchActivityToMatter(user.firmId, {
      ...raw,
      userId: user.id,
      title: normalized.title,
      description: normalized.description,
      matterId: raw?.matterId || null,
    });

    const activity = await prisma.activityCapture.create({
      data: {
        firmId: user.firmId,
        ...normalized,
        matterId: normalized.matterId || suggestion.matterId || null,
        clientId: normalized.clientId || suggestion.clientId || null,
        status: suggestion.confidence >= 0.7 ? 'MATCHED' : 'PENDING',
        confidence: Math.max(normalized.confidence, suggestion.confidence),
        matchReason: normalized.matchReason || suggestion.reason,
      },
      include: {
        matter: { select: { id: true, title: true, clientName: true } },
        client: { select: { id: true, name: true, company: true, email: true } },
        timeEntry: { select: { id: true, hours: true, narrative: true, date: true } },
      },
    });

    created.push(activity);
  }

  await logAuditEvent({
    firmId: user.firmId,
    userId: user.id,
    action: 'ACTIVITY_CAPTURE_INGEST',
    resourceType: 'activity',
    metadata: { count: created.length },
  });

  return NextResponse.json({ activities: created }, { status: 201 });
}
