import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { hasRole } from '@/lib/rbac';
import { matchActivityToMatter, normalizeActivityPayload } from '@/lib/activity';

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const activity = await prisma.activityCapture.findFirst({
    where: { id: params.id, firmId: user.firmId },
  });

  if (!activity) return NextResponse.json({ error: 'Activity not found' }, { status: 404 });

  const body = await req.json();
  const normalized = normalizeActivityPayload({
    sourcePlatform: body.sourcePlatform || activity.sourcePlatform,
    sourceApp: body.sourceApp ?? activity.sourceApp ?? undefined,
    sourceDevice: body.sourceDevice ?? activity.sourceDevice ?? undefined,
    sourceLabel: body.sourceLabel ?? activity.sourceLabel ?? undefined,
    title: body.title ?? activity.title,
    subject: body.subject ?? activity.subject ?? undefined,
    description: body.description ?? activity.description,
    participantName: body.participantName ?? activity.participantName ?? undefined,
    participantEmail: body.participantEmail ?? activity.participantEmail ?? undefined,
    durationMinutes: body.durationMinutes ?? activity.durationMinutes,
    startedAt: body.startedAt ?? activity.startedAt,
    endedAt: body.endedAt ?? activity.endedAt,
    matterId: body.matterId ?? activity.matterId,
    clientId: body.clientId ?? activity.clientId,
    userId: body.userId ?? activity.userId,
    workType: body.workType ?? activity.workType,
    narrative: body.narrative ?? activity.narrative ?? undefined,
    confidence: typeof body.confidence === 'number' ? body.confidence : activity.confidence,
    matchReason: body.matchReason ?? activity.matchReason ?? undefined,
    rawMetadata: body.rawMetadata ?? activity.rawMetadata,
    externalId: body.externalId ?? activity.externalId ?? undefined,
  });

  let matterId = normalized.matterId;
  let clientId = normalized.clientId;
  let confidence = normalized.confidence;
  let matchReason = normalized.matchReason;

  if (!matterId && (body.rematch || !activity.matterId)) {
    const suggestion = await matchActivityToMatter(user.firmId, {
      ...(normalized as any),
      matterId: undefined,
    });
    matterId = suggestion.matterId || null;
    clientId = suggestion.clientId || null;
    confidence = Math.max(confidence, suggestion.confidence);
    matchReason = matchReason || suggestion.reason;
  }

  const updated = await prisma.activityCapture.update({
    where: { id: activity.id },
    data: {
      ...normalized,
      matterId,
      clientId,
      confidence,
      matchReason,
      status: body.status || activity.status,
    },
    include: {
      matter: { select: { id: true, title: true, clientName: true } },
      client: { select: { id: true, name: true, company: true, email: true } },
      timeEntry: { select: { id: true, hours: true, narrative: true, date: true } },
      user: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ activity: updated });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = session.user as { id: string; firmId?: string; role?: string };
  if (!user.firmId) return NextResponse.json({ error: 'No firm' }, { status: 400 });
  if (!hasRole(user.role, 'PARALEGAL')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const activity = await prisma.activityCapture.findFirst({ where: { id: params.id, firmId: user.firmId } });
  if (!activity) return NextResponse.json({ error: 'Activity not found' }, { status: 404 });

  const updated = await prisma.activityCapture.update({
    where: { id: activity.id },
    data: { status: 'DISMISSED' },
  });

  return NextResponse.json({ activity: updated });
}
