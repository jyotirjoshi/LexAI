/**
 * Permission matrix for LexAI
 * Implements granular access control per SRA (UK) and ABA (US) requirements
 */

import { normalizeUserRole, ROLES, hasMinimumRole, hasPermission, PERMISSIONS, type Permission } from '@/lib/rbac';

export interface SessionUserLike {
  id?: string;
  firmId?: string | null;
  role?: string | null;
}

export interface MatterLike {
  id?: string;
  firmId?: string | null;
  assignedTo?: string | null;
}

export interface DocumentLike {
  id?: string;
  matterId?: string | null;
  matter?: MatterLike | null;
  uploadedBy?: string | null;
}

export interface TrustAccountLike {
  firmId?: string | null;
}

function isSameFirm(user: SessionUserLike, firmId?: string | null): boolean {
  return Boolean(user.firmId && firmId && user.firmId === firmId);
}

/** Partners and Admins can view all matters; Attorneys see assigned or unassigned; Paralegals view-only */
export function canViewMatter(user: SessionUserLike, matter: MatterLike): boolean {
  if (!isSameFirm(user, matter.firmId)) return false;
  const role = normalizeUserRole(user.role);
  if (role === ROLES.ADMIN || role === ROLES.PARTNER) return true;
  if (role === ROLES.ATTORNEY) return !matter.assignedTo || matter.assignedTo === user.id;
  if (role === ROLES.PARALEGAL) return !matter.assignedTo || matter.assignedTo === user.id;
  return false;
}

/** Only ADMIN, PARTNER or the assigned ATTORNEY can edit billing */
export function canEditBilling(user: SessionUserLike, matter: MatterLike): boolean {
  if (!isSameFirm(user, matter.firmId)) return false;
  const role = normalizeUserRole(user.role);
  if (role === ROLES.ADMIN || role === ROLES.PARTNER) return true;
  return role === ROLES.ATTORNEY && (!matter.assignedTo || matter.assignedTo === user.id);
}

/** Document access follows matter access; additionally allow the uploader */
export function canAccessDocument(user: SessionUserLike, document: DocumentLike): boolean {
  if (document.matter) return canViewMatter(user, document.matter);
  if (!document.matterId) {
    // Firm-level documents (no matter) — accessible to ATTORNEY+
    return Boolean(user.firmId) && hasMinimumRole(user.role, ROLES.ATTORNEY);
  }
  return false;
}

/** Only ADMIN can delete matters */
export function canDeleteMatter(user: SessionUserLike, matter: MatterLike): boolean {
  return isSameFirm(user, matter.firmId) && normalizeUserRole(user.role) === ROLES.ADMIN;
}

/** Trust management requires ATTORNEY+ and same firm */
export function canManageTrust(user: SessionUserLike, account?: TrustAccountLike): boolean {
  if (account && !isSameFirm(user, account.firmId)) return false;
  return hasMinimumRole(user.role, ROLES.ATTORNEY) && Boolean(user.firmId);
}

/** Portal management: ATTORNEY+ */
export function canManagePortal(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.ATTORNEY) && Boolean(user.firmId);
}

/** Audit log: PARTNER+ */
export function canViewAuditLog(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.PARTNER) && Boolean(user.firmId);
}

/** Workflow management: ATTORNEY+ */
export function canManageWorkflows(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.ATTORNEY) && Boolean(user.firmId);
}

/** Firm admin operations: ADMIN only */
export function canAdminFirm(user: SessionUserLike): boolean {
  return normalizeUserRole(user.role) === ROLES.ADMIN;
}

/** KYC checks: ATTORNEY+ */
export function canManageKYC(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.ATTORNEY) && Boolean(user.firmId);
}

/** GDPR operations: ADMIN or PARTNER */
export function canPerformGDPR(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.PARTNER) && Boolean(user.firmId);
}

/** Conflict checks: PARALEGAL+ */
export function canRunConflictCheck(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.PARALEGAL) && Boolean(user.firmId);
}

/** Signature management: ATTORNEY+ */
export function canManageSignatures(user: SessionUserLike): boolean {
  return hasMinimumRole(user.role, ROLES.ATTORNEY) && Boolean(user.firmId);
}

/**
 * Central permission check — use this in API routes
 * @example checkPermission(user, PERMISSIONS.MANAGE_TRUST)
 */
export function checkPermission(user: SessionUserLike, permission: Permission, resourceFirmId?: string | null): boolean {
  if (resourceFirmId && !isSameFirm(user, resourceFirmId)) return false;
  return hasPermission(user.role, permission);
}

// Re-export PERMISSIONS for convenience
export { PERMISSIONS };
