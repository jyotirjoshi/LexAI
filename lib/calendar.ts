import crypto from 'crypto';
import { encryptField, decryptField } from '@/lib/encryption';

export type CalendarProvider = 'google' | 'microsoft';

export interface OAuthState {
  firmId: string;
  userId: string;
  provider: CalendarProvider;
  returnTo?: string;
  nonce: string;
}

interface ProviderConfig {
  authUrl: string;
  tokenUrl: string;
  clientId?: string;
  clientSecret?: string;
  scopes: string[];
}

function getSecret(): string {
  return process.env.NEXTAUTH_SECRET || process.env.FIELD_ENCRYPTION_KEY || 'lexai-development-secret';
}

export function signOAuthState(state: OAuthState): string {
  const payload = Buffer.from(JSON.stringify(state), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyOAuthState(value: string): OAuthState | null {
  const [payload, signature] = value.split('.');
  if (!payload || !signature) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
  if (expected !== signature) return null;

  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as OAuthState;
  } catch {
    return null;
  }
}

function getProviderConfig(provider: CalendarProvider): ProviderConfig {
  if (provider === 'google') {
    return {
      authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET,
      scopes: ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/calendar.events'],
    };
  }

  return {
    authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    clientId: process.env.MICROSOFT_CALENDAR_CLIENT_ID,
    clientSecret: process.env.MICROSOFT_CALENDAR_CLIENT_SECRET,
    scopes: ['offline_access', 'openid', 'email', 'profile', 'https://graph.microsoft.com/Calendars.ReadWrite'],
  };
}

export function buildCalendarConnectUrl(provider: CalendarProvider, state: OAuthState): string {
  const config = getProviderConfig(provider);
  const redirectUri = getCalendarRedirectUri(provider);
  const params = new URLSearchParams({
    client_id: config.clientId || '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: config.scopes.join(' '),
    state: signOAuthState(state),
  });

  if (provider === 'google') {
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
    params.set('include_granted_scopes', 'true');
  }

  return `${config.authUrl}?${params.toString()}`;
}

export function getCalendarRedirectUri(provider: CalendarProvider): string {
  return `${process.env.NEXTAUTH_URL || ''}/api/integrations/calendar/${provider}/callback`;
}

export async function exchangeCalendarCode(provider: CalendarProvider, code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope?: string;
  externalAccountId?: string;
}> {
  const config = getProviderConfig(provider);
  const redirectUri = getCalendarRedirectUri(provider);
  const body = new URLSearchParams({
    client_id: config.clientId || '',
    client_secret: config.clientSecret || '',
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Calendar token exchange failed: ${text}`);
  }

  const data = await response.json() as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    id_token?: string;
  };

  if (!data.access_token || !data.refresh_token) {
    throw new Error('Calendar token response missing refresh token');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + Number(data.expires_in || 3600) * 1000),
    scope: data.scope,
  };
}

export async function refreshCalendarAccessToken(provider: CalendarProvider, refreshToken: string): Promise<{
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
  scope?: string;
}> {
  const config = getProviderConfig(provider);
  const body = new URLSearchParams({
    client_id: config.clientId || '',
    client_secret: config.clientSecret || '',
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Calendar refresh failed: ${text}`);
  }

  const data = await response.json() as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };

  if (!data.access_token) {
    throw new Error('Calendar refresh response missing access token');
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + Number(data.expires_in || 3600) * 1000),
    scope: data.scope,
  };
}

export async function encryptTokenPair(accessToken: string, refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
  return {
    accessToken: await encryptField(accessToken),
    refreshToken: await encryptField(refreshToken),
  };
}

export async function decryptTokenPair(accessToken: string, refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
  return {
    accessToken: await decryptField(accessToken),
    refreshToken: await decryptField(refreshToken),
  };
}

export function buildCourtEvent(deadline: {
  title: string;
  description?: string | null;
  dueDate: Date;
  matter?: { title: string; clientName?: string | null } | null;
}): { summary: string; description: string; start: string; end: string } {
  const start = new Date(deadline.dueDate);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  return {
    summary: deadline.title,
    description: [deadline.description, deadline.matter?.title, deadline.matter?.clientName].filter(Boolean).join('\n'),
    start: start.toISOString(),
    end: end.toISOString(),
  };
}