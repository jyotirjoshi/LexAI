import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/db';
import { decryptTokenPair, encryptTokenPair, exchangeCalendarCode, type CalendarProvider, verifyOAuthState } from '@/lib/calendar';

function isProvider(value: string): value is CalendarProvider {
  return value === 'google' || value === 'microsoft';
}

async function fetchProviderAccount(provider: CalendarProvider, accessToken: string): Promise<{ externalAccountId?: string; email?: string }> {
  const url = provider === 'google'
    ? 'https://openidconnect.googleapis.com/v1/userinfo'
    : 'https://graph.microsoft.com/v1.0/me';

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    return {};
  }

  const data = await response.json() as { sub?: string; id?: string; email?: string; userPrincipalName?: string };
  return {
    externalAccountId: data.sub || data.id,
    email: data.email || data.userPrincipalName,
  };
}

export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  if (!isProvider(params.provider)) {
    return NextResponse.json({ error: 'Unsupported provider' }, { status: 400 });
  }

  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const code = req.nextUrl.searchParams.get('code') || '';
  const stateValue = req.nextUrl.searchParams.get('state') || '';
  const state = verifyOAuthState(stateValue);
  if (!code || !state || state.provider !== params.provider) {
    return NextResponse.json({ error: 'Invalid OAuth response' }, { status: 400 });
  }

  const tokenResponse = await exchangeCalendarCode(params.provider, code);
  const encrypted = await encryptTokenPair(tokenResponse.accessToken, tokenResponse.refreshToken);
  const account = await fetchProviderAccount(params.provider, tokenResponse.accessToken);

  const existing = await prisma.calendarConnection.findFirst({
    where: {
      firmId: state.firmId,
      userId: state.userId,
      provider: params.provider,
    },
  });

  const saved = existing
    ? await prisma.calendarConnection.update({
        where: { id: existing.id },
        data: {
          accessToken: encrypted.accessToken,
          refreshToken: encrypted.refreshToken,
          calendarId: account.externalAccountId || existing.calendarId,
          syncStatus: 'ACTIVE',
          lastError: null,
          lastSyncAt: new Date(),
        },
      })
    : await prisma.calendarConnection.create({
        data: {
          firmId: state.firmId,
          userId: state.userId,
          provider: params.provider,
          accessToken: encrypted.accessToken,
          refreshToken: encrypted.refreshToken,
          calendarId: account.externalAccountId,
          syncStatus: 'ACTIVE',
          syncMode: 'BIDIRECTIONAL',
          lastSyncAt: new Date(),
        },
      });

  const response = NextResponse.redirect(new URL(state.returnTo || '/settings/integrations', req.url));
  response.cookies.set('calendar_connection', saved.id, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60,
  });

  return response;
}