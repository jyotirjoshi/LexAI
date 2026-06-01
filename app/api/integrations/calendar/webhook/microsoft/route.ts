import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const validation = url.searchParams.get('validationToken') || url.searchParams.get('validationtoken');
  if (validation) {
    return new NextResponse(validation, { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }

  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json().catch(() => null);
    const notifications = Array.isArray(payload?.value) ? payload.value : [];

    for (const n of notifications) {
      const subscriptionId = n.subscriptionId || n.subscription || n.subscription_id || '';
      const resource = n.resource || n.resourceData || {};

      const connection = subscriptionId
        ? await prisma.calendarConnection.findFirst({ where: { OR: [{ syncCursor: subscriptionId }, { id: subscriptionId }] } })
        : null;

      if (connection) {
        await prisma.calendarConnection.update({ where: { id: connection.id }, data: { lastSyncAt: new Date(), lastError: null, syncStatus: 'ACTIVE' } });

        const resourceDeadlineId = typeof resource?.id === 'string' && resource.id.includes('deadline:')
          ? resource.id.split('deadline:')[1]
          : '';

        if (resourceDeadlineId) {
          await prisma.calendarEventSync.create({
            data: {
              firmId: connection.firmId,
              calendarConnectionId: connection.id,
              deadlineId: resourceDeadlineId,
              provider: 'microsoft',
              externalEventId: subscriptionId || '',
              payloadJson: JSON.stringify({ notification: n, resource }),
            },
          }).catch(() => null);
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'webhook processing failed' }, { status: 500 });
  }
}
