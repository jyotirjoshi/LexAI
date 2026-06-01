import crypto from 'crypto';
import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import { buildCalendarConnectUrl, type CalendarProvider, type OAuthState } from '@/lib/calendar';
import { hasRole } from '@/lib/rbac';

function isProvider(value: string): value is CalendarProvider {
  return value === 'google' || value === 'microsoft';
}

export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isProvider(params.provider)) {
    return NextResponse.json({ error: 'Unsupported provider' }, { status: 400 });
  }

  const user = session.user as { id: string; firmId?: string };
  if (!user.firmId) {
    return NextResponse.json({ error: 'No firm' }, { status: 400 });
  }

  if (!hasRole((session.user as { role?: string }).role, 'PARALEGAL')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const returnTo = req.nextUrl.searchParams.get('returnTo') || '/settings/integrations';
  const state: OAuthState = {
    firmId: user.firmId,
    userId: user.id,
    provider: params.provider,
    returnTo,
    nonce: crypto.randomUUID(),
  };

  const url = buildCalendarConnectUrl(params.provider, state);
  return NextResponse.redirect(url);
}