import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { buildCourtEvent, decryptTokenPair, refreshCalendarAccessToken, type CalendarProvider } from '@/lib/calendar';
import { hasRole } from '@/lib/rbac';

function isProvider(value: string): value is CalendarProvider {
  return value === 'google' || value === 'microsoft';
}

async function getAccessToken(connection: { id: string; accessToken: string; refreshToken: string }) {
  const decrypted = await decryptTokenPair(connection.accessToken, connection.refreshToken);
  return {
    accessToken: decrypted.accessToken,
    refreshToken: decrypted.refreshToken,
  };
}

async function refreshTokensIfNeeded(provider: CalendarProvider, refreshToken: string, connectionId: string) {
  const refreshed = await refreshCalendarAccessToken(provider, refreshToken);
  const encrypted = await import('@/lib/calendar').then((mod) => mod.encryptTokenPair(refreshed.accessToken, refreshed.refreshToken || refreshToken));

  await prisma.calendarConnection.update({
    where: { id: connectionId },
    data: {
      accessToken: encrypted.accessToken,
      refreshToken: encrypted.refreshToken,
      lastSyncAt: new Date(),
    },
  });

  return refreshed.accessToken;
}

async function authorizedFetch(provider: CalendarProvider, connection: { id: string; accessToken: string; refreshToken: string }, url: string, init: RequestInit) {
  let token = (await getAccessToken({ id: connection.id, accessToken: connection.accessToken, refreshToken: connection.refreshToken })).accessToken;
  let response = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (response.status === 401) {
    token = await refreshTokensIfNeeded(provider, (await getAccessToken({ id: connection.id, accessToken: connection.accessToken, refreshToken: connection.refreshToken })).refreshToken, connection.id);
    response = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
  }

  return response;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = session.user as { firmId?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }

  if (!hasRole((session.user as { role?: string }).role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const connectionId = String(body.connectionId || '').trim();
  const direction = String(body.direction || 'push') === 'pull' ? 'pull' : 'push';

  const connection = await prisma.calendarConnection.findFirst({
    where: {
      id: connectionId || undefined,
      firmId: user.firmId,
    },
  });

  if (!connection || !isProvider(connection.provider)) {
    return NextResponse.json({ error: 'Calendar connection not found' }, { status: 404 });
  }

  try {
    const provider = connection.provider as unknown as string;
    if (direction === 'pull') {
        const calendarId = connection.calendarId || (provider === 'microsoft' ? 'me' : 'primary');
      const pullUrl = connection.provider === 'google'
        ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(new Date().toISOString())}`
        : `https://graph.microsoft.com/v1.0/me/events?$top=25&$orderby=start/dateTime`;

      const response = await authorizedFetch(provider as any, { id: connection.id, accessToken: connection.accessToken, refreshToken: connection.refreshToken }, pullUrl, { method: 'GET' });
      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = await response.json() as { items?: Array<Record<string, unknown>>; value?: Array<Record<string, unknown>> };
      await prisma.calendarConnection.update({
        where: { id: connection.id },
        data: { lastSyncAt: new Date(), syncStatus: 'ACTIVE', lastError: null },
      });

      return NextResponse.json({
        syncMode: 'pull',
        events: data.items || data.value || [],
      });
    }

    const deadlines = await prisma.deadline.findMany({
      where: {
        matter: { firmId: user.firmId },
        dueDate: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        status: { not: 'CANCELLED' },
      },
      include: { matter: { select: { title: true, clientName: true } } },
      orderBy: { dueDate: 'asc' },
      take: 50,
    });

    const results: Array<{ deadlineId: string; externalEventId: string; action: string }> = [];

    for (const deadline of deadlines) {
      const event = buildCourtEvent(deadline);
      const existing = await prisma.calendarEventSync.findUnique({
        where: {
          calendarConnectionId_deadlineId: {
            calendarConnectionId: connection.id,
            deadlineId: deadline.id,
          },
        },
      });

      const calendarId = connection.calendarId || (connection.provider === 'microsoft' ? 'me' : 'primary');
      const baseUrl = provider === 'google'
        ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
        : 'https://graph.microsoft.com/v1.0/me/events';

      const response = await authorizedFetch(provider as any, { id: connection.id, accessToken: connection.accessToken, refreshToken: connection.refreshToken }, existing?.externalEventId ? `${baseUrl}/${encodeURIComponent(existing.externalEventId)}` : baseUrl, {
        method: existing?.externalEventId ? 'PATCH' : 'POST',
        body: JSON.stringify(connection.provider === 'google'
          ? {
              summary: event.summary,
              description: event.description,
              start: { dateTime: event.start },
              end: { dateTime: event.end },
            }
          : {
              subject: event.summary,
              body: { contentType: 'text', content: event.description },
              start: { dateTime: event.start, timeZone: 'UTC' },
              end: { dateTime: event.end, timeZone: 'UTC' },
            }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const payload = await response.json() as { id?: string };
      const externalEventId = payload.id || existing?.externalEventId || deadline.id;

      await prisma.calendarEventSync.upsert({
        where: {
          calendarConnectionId_deadlineId: {
            calendarConnectionId: connection.id,
            deadlineId: deadline.id,
          },
        },
        create: {
          firmId: connection.firmId,
          calendarConnectionId: connection.id,
          deadlineId: deadline.id,
          matterId: deadline.matterId,
          provider: connection.provider,
          externalEventId,
          payloadJson: JSON.stringify({ summary: event.summary, description: event.description, start: event.start, end: event.end }),
          lastSyncedAt: new Date(),
        },
        update: {
          externalEventId,
          payloadJson: JSON.stringify({ summary: event.summary, description: event.description, start: event.start, end: event.end }),
          lastSyncedAt: new Date(),
          syncState: 'SYNCED',
        },
      });

      results.push({ deadlineId: deadline.id, externalEventId, action: existing?.externalEventId ? 'updated' : 'created' });
    }

    await prisma.calendarConnection.update({
      where: { id: connection.id },
      data: { lastSyncAt: new Date(), syncStatus: 'ACTIVE', lastError: null },
    });

    return NextResponse.json({ syncMode: 'push', connectionId: connection.id, results });
  } catch (error) {
    await prisma.calendarConnection.update({
      where: { id: connection.id },
      data: { syncStatus: 'ERROR', lastError: error instanceof Error ? error.message : 'Calendar sync failed' },
    });

    return NextResponse.json({ error: 'Calendar sync failed', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}