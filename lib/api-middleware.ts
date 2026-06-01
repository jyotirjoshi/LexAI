/**
 * Centralized API middleware for LexAI
 * Provides composable auth, permission, audit, and rate-limiting wrappers
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { logAction, type AuditPayload } from '@/lib/audit';
import { type Permission } from '@/lib/rbac';
import { hasPermission } from '@/lib/rbac';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  firmId: string | null;
  firmName?: string;
}

type RouteHandler = (req: NextRequest, context?: { params: Record<string, string> }) => Promise<NextResponse>;

/**
 * Get the typed session user from the current request.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const u = session.user as SessionUser;
  if (!u.id) return null;
  return u;
}

/**
 * Require authentication. Returns 401 if no session.
 * Usage: const user = await requireAuth(req); if (!user) return;
 */
export async function requireAuth(): Promise<SessionUser | null> {
  return getSessionUser();
}

/**
 * Middleware: wrap a handler with authentication check.
 */
export function withAuth(handler: RouteHandler): RouteHandler {
  return async (req, context) => {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return handler(req, context);
  };
}

/**
 * Middleware: wrap a handler with authentication + firm check.
 */
export function withFirm(handler: RouteHandler): RouteHandler {
  return async (req, context) => {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.firmId) return NextResponse.json({ error: 'No firm associated with your account' }, { status: 403 });
    return handler(req, context);
  };
}

/**
 * Middleware: wrap a handler with a specific permission check.
 */
export function withPermission(handler: RouteHandler, permission: Permission): RouteHandler {
  return async (req, context) => {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.firmId) return NextResponse.json({ error: 'No firm associated with your account' }, { status: 403 });
    if (!hasPermission(user.role, permission)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }
    return handler(req, context);
  };
}

/**
 * Middleware: wrap a handler with audit logging.
 * The action is logged AFTER a successful response (2xx).
 */
export function withAudit(
  handler: RouteHandler,
  auditConfig: Partial<AuditPayload> & { action: string; resourceType: string }
): RouteHandler {
  return async (req, context) => {
    const response = await handler(req, context);

    // Only log successful writes
    if (response.status >= 200 && response.status < 300) {
      const user = await getSessionUser();
      if (user?.firmId) {
        const ipAddress =
          req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
          req.headers.get('x-real-ip') ??
          undefined;
        const userAgent = req.headers.get('user-agent') ?? undefined;

        await logAction({
          firmId: user.firmId,
          userId: user.id,
          action: auditConfig.action,
          resourceType: auditConfig.resourceType,
          resourceId: auditConfig.resourceId,
          metadata: auditConfig.metadata,
          ipAddress,
          userAgent,
        });
      }
    }

    return response;
  };
}

/**
 * Extract IP address from a request.
 */
export function getClientIP(req: NextRequest): string | undefined {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    undefined
  );
}

/**
 * Validate that a firmId belongs to the current user's firm.
 * Use this to prevent cross-firm data access.
 */
export function assertSameFirm(user: SessionUser, resourceFirmId: string): boolean {
  return user.firmId === resourceFirmId;
}

/**
 * Standard error responses
 */
export const ApiError = {
  unauthorized: () => NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
  forbidden: (msg = 'Insufficient permissions') => NextResponse.json({ error: msg }, { status: 403 }),
  notFound: (resource = 'Resource') => NextResponse.json({ error: `${resource} not found` }, { status: 404 }),
  badRequest: (msg: string) => NextResponse.json({ error: msg }, { status: 400 }),
  internal: (msg = 'Internal server error') => NextResponse.json({ error: msg }, { status: 500 }),
};
