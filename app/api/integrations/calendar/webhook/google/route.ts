import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const headers = Object.fromEntries(Array.from(req.headers.entries()));
    const channelId = headers['x-goog-channel-id'] || headers['x-goog-channel-token'] || headers['x-goog-resource-id'];
    const resourceState = headers['x-goog-resource-state'] || '';
    const body = await req.text().catch(() => '');

    let connection = null;
    if (channelId) {
      connection = await prisma.calendarConnection.findFirst({ where: { OR: [{ syncCursor: channelId }, { id: channelId }] } });
    }

    if (connection) {
      await prisma.calendarConnection.update({ where: { id: connection.id }, data: { lastSyncAt: new Date(), lastError: null, syncStatus: 'ACTIVE' } });

      const resourceDeadlineId = headers['x-goog-resource-id'] && String(headers['x-goog-resource-id']).includes('deadline:')
        ? String(headers['x-goog-resource-id']).split('deadline:')[1]
        : '';

      if (resourceDeadlineId) {
        await prisma.calendarEventSync.create({
          data: {
            firmId: connection.firmId,
            calendarConnectionId: connection.id,
            deadlineId: resourceDeadlineId,
            provider: 'google',
            externalEventId: channelId || '',
            payloadJson: JSON.stringify({ headers, resourceState, body }),
          },
        }).catch(() => null);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: 'webhook error' }, { status: 500 });
  }
}
