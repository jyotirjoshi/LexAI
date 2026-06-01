import crypto from 'crypto';
import prisma from '@/lib/db';

export interface AuditPayload {
  firmId: string;
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

// Standard action constants
export const AUDIT_ACTIONS = {
  // Auth
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  MFA_SETUP: 'MFA_SETUP',
  MFA_VERIFY: 'MFA_VERIFY',
  MFA_FAILED: 'MFA_FAILED',
  // Matters
  MATTER_CREATE: 'MATTER_CREATE',
  MATTER_UPDATE: 'MATTER_UPDATE',
  MATTER_DELETE: 'MATTER_DELETE',
  MATTER_STATUS_CHANGE: 'MATTER_STATUS_CHANGE',
  // Documents
  DOCUMENT_UPLOAD: 'DOCUMENT_UPLOAD',
  DOCUMENT_DOWNLOAD: 'DOCUMENT_DOWNLOAD',
  DOCUMENT_DELETE: 'DOCUMENT_DELETE',
  DOCUMENT_SHARE: 'DOCUMENT_SHARE',
  DOCUMENT_VERSION_CREATE: 'DOCUMENT_VERSION_CREATE',
  // Billing
  TIME_ENTRY_CREATE: 'TIME_ENTRY_CREATE',
  TIME_ENTRY_UPDATE: 'TIME_ENTRY_UPDATE',
  INVOICE_CREATE: 'INVOICE_CREATE',
  INVOICE_SEND: 'INVOICE_SEND',
  INVOICE_PAID: 'INVOICE_PAID',
  // Trust
  TRUST_ACCOUNT_CREATE: 'TRUST_ACCOUNT_CREATE',
  TRUST_TRANSACTION_DEPOSIT: 'TRUST_TRANSACTION_DEPOSIT',
  TRUST_TRANSACTION_WITHDRAWAL: 'TRUST_TRANSACTION_WITHDRAWAL',
  TRUST_TRANSACTION_TRANSFER: 'TRUST_TRANSACTION_TRANSFER',
  TRUST_TRANSACTION_FEE_EARNED: 'TRUST_TRANSACTION_FEE_EARNED',
  // Conflict
  CONFLICT_CHECK_CREATE: 'CONFLICT_CHECK_CREATE',
  CONFLICT_CLEARED: 'CONFLICT_CLEARED',
  // Portal
  PORTAL_TOKEN_CREATE: 'PORTAL_TOKEN_CREATE',
  PORTAL_DOCUMENT_VIEW: 'PORTAL_DOCUMENT_VIEW',
  PORTAL_MESSAGE_SEND: 'PORTAL_MESSAGE_SEND',
  // E-Sign
  SIGNATURE_REQUEST_SEND: 'SIGNATURE_REQUEST_SEND',
  SIGNATURE_COMPLETED: 'SIGNATURE_COMPLETED',
  SIGNATURE_DECLINED: 'SIGNATURE_DECLINED',
  // KYC
  KYC_CHECK_RUN: 'KYC_CHECK_RUN',
  // GDPR / Article 30
  GDPR_PROCESSING: 'GDPR_PROCESSING',
  GDPR_ERASURE: 'GDPR_ERASURE',
  GDPR_EXPORT: 'GDPR_EXPORT',
  // User management
  USER_CREATE: 'USER_CREATE',
  USER_UPDATE: 'USER_UPDATE',
  USER_ROLE_CHANGE: 'USER_ROLE_CHANGE',
  // Settings
  FIRM_SETTINGS_UPDATE: 'FIRM_SETTINGS_UPDATE',
  // Calendar
  CALENDAR_CONNECT: 'CALENDAR_CONNECT',
  CALENDAR_DISCONNECT: 'CALENDAR_DISCONNECT',
  CALENDAR_SYNC: 'CALENDAR_SYNC',
} as const;

/**
 * Compute SHA-256 hash for audit chain integrity.
 * Each entry links to the previous via previousHash to detect tampering.
 */
function computeChainHash(entry: AuditPayload, previousHash: string, timestamp: Date): string {
  const data = JSON.stringify({
    firmId: entry.firmId,
    userId: entry.userId,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    timestamp: timestamp.toISOString(),
    previousHash,
  });
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * Get the hash of the last audit log entry for a firm (for chain linking).
 */
async function getLastChainHash(firmId: string): Promise<string> {
  try {
    const last = await prisma.auditLog.findFirst({
      where: { firmId },
      orderBy: { createdAt: 'desc' },
      select: { metadata: true },
    });
    if (last?.metadata) {
      const meta = JSON.parse(last.metadata) as { chainHash?: string };
      return meta.chainHash ?? '0000000000000000000000000000000000000000000000000000000000000000';
    }
  } catch {
    // Ignore errors in chain retrieval
  }
  return '0000000000000000000000000000000000000000000000000000000000000000';
}

/**
 * Log an audit event with hash chain integrity.
 * Non-blocking — errors are caught and logged but never thrown.
 */
export async function logAction(payload: AuditPayload): Promise<void> {
  try {
    const now = new Date();
    const previousHash = await getLastChainHash(payload.firmId);
    const chainHash = computeChainHash(payload, previousHash, now);

    const metadata = {
      ...(payload.metadata ?? {}),
      chainHash,
      previousHash,
    };

    await prisma.auditLog.create({
      data: {
        firmId: payload.firmId,
        userId: payload.userId ?? null,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        before: payload.before ? JSON.stringify(payload.before) : null,
        after: payload.after ? JSON.stringify(payload.after) : null,
        metadata: JSON.stringify(metadata),
        ipAddress: payload.ipAddress ?? null,
        userAgent: payload.userAgent ?? null,
      },
    });
  } catch (err) {
    // Never throw — audit failures must not block user actions
    console.error('[Audit] Failed to write audit log:', err);
  }
}

/**
 * Convenience wrapper — skips if no firmId provided.
 */
export async function logAuditEvent(input: Partial<AuditPayload> & { firmId?: string }): Promise<void> {
  if (!input.firmId || !input.action || !input.resourceType) return;
  return logAction({
    firmId: input.firmId,
    userId: input.userId,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    before: input.before,
    after: input.after,
    metadata: input.metadata,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });
}

/**
 * Export audit logs as CSV string.
 */
export async function exportAuditLogsCSV(
  firmId: string,
  filters?: { action?: string; userId?: string; from?: Date; to?: Date }
): Promise<string> {
  const logs = await prisma.auditLog.findMany({
    where: {
      firmId,
      ...(filters?.action ? { action: filters.action } : {}),
      ...(filters?.userId ? { userId: filters.userId } : {}),
      ...(filters?.from || filters?.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 10000,
    include: { user: { select: { name: true, email: true } } },
  });

  const rows = logs.map((log) => [
    log.createdAt.toISOString(),
    log.action,
    log.resourceType,
    log.resourceId ?? '',
    log.user?.name ?? log.user?.email ?? log.userId ?? '',
    log.ipAddress ?? '',
    (log.before ?? '').substring(0, 200),
    (log.after ?? '').substring(0, 200),
  ]);

  const header = 'Timestamp,Action,Resource Type,Resource ID,User,IP Address,Before,After';
  const csvRows = rows.map((row) =>
    row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
  );

  return [header, ...csvRows].join('\n');
}

/**
 * Verify audit chain integrity for a firm.
 * Returns { valid: boolean; brokenAt?: string }
 */
export async function verifyAuditChain(firmId: string): Promise<{ valid: boolean; brokenAt?: string; checkedCount: number }> {
  const logs = await prisma.auditLog.findMany({
    where: { firmId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, metadata: true, createdAt: true },
  });

  let previousHash = '0000000000000000000000000000000000000000000000000000000000000000';

  for (const log of logs) {
    try {
      const meta = JSON.parse(log.metadata ?? '{}') as { chainHash?: string; previousHash?: string };
      if (meta.previousHash && meta.previousHash !== previousHash) {
        return { valid: false, brokenAt: log.id, checkedCount: logs.length };
      }
      if (meta.chainHash) {
        previousHash = meta.chainHash;
      }
    } catch {
      return { valid: false, brokenAt: log.id, checkedCount: logs.length };
    }
  }

  return { valid: true, checkedCount: logs.length };
}
