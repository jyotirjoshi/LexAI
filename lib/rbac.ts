/**
 * Role-Based Access Control (RBAC) for LexAI
 * 5-tier role hierarchy: ADMIN > PARTNER > ATTORNEY > PARALEGAL > VIEWER
 * Compliant with SRA guidance (UK) and ABA Model Rules (US)
 */

export const ROLES = {
  ADMIN: 'ADMIN',
  PARTNER: 'PARTNER',
  ATTORNEY: 'ATTORNEY',
  PARALEGAL: 'PARALEGAL',
  VIEWER: 'VIEWER',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

const ROLE_PRIORITY: Record<string, number> = {
  ADMIN: 5,
  PARTNER: 4,
  ATTORNEY: 3,
  PARALEGAL: 2,
  VIEWER: 1,
};

// Permission constants
export const PERMISSIONS = {
  VIEW_ALL_MATTERS: 'VIEW_ALL_MATTERS',
  EDIT_ANY_MATTER: 'EDIT_ANY_MATTER',
  DELETE_MATTER: 'DELETE_MATTER',
  VIEW_OWN_MATTERS: 'VIEW_OWN_MATTERS',
  EDIT_OWN_MATTER: 'EDIT_OWN_MATTER',
  EDIT_BILLING: 'EDIT_BILLING',
  VIEW_BILLING: 'VIEW_BILLING',
  MANAGE_TRUST: 'MANAGE_TRUST',
  VIEW_TRUST: 'VIEW_TRUST',
  MANAGE_PORTAL: 'MANAGE_PORTAL',
  VIEW_AUDIT_LOG: 'VIEW_AUDIT_LOG',
  EXPORT_AUDIT_LOG: 'EXPORT_AUDIT_LOG',
  MANAGE_WORKFLOWS: 'MANAGE_WORKFLOWS',
  VIEW_WORKFLOWS: 'VIEW_WORKFLOWS',
  MANAGE_FIRM_SETTINGS: 'MANAGE_FIRM_SETTINGS',
  MANAGE_USERS: 'MANAGE_USERS',
  RUN_CONFLICT_CHECK: 'RUN_CONFLICT_CHECK',
  MANAGE_KYC: 'MANAGE_KYC',
  MANAGE_DOCUMENTS: 'MANAGE_DOCUMENTS',
  VIEW_DOCUMENTS: 'VIEW_DOCUMENTS',
  MANAGE_SIGNATURES: 'MANAGE_SIGNATURES',
  VIEW_ANALYTICS: 'VIEW_ANALYTICS',
  GDPR_OPERATIONS: 'GDPR_OPERATIONS',
  MANAGE_CALENDAR: 'MANAGE_CALENDAR',
  MANAGE_COMPLIANCE: 'MANAGE_COMPLIANCE',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ROLE_PERMISSIONS: Record<string, Set<Permission>> = {
  ADMIN: new Set(Object.values(PERMISSIONS) as Permission[]),
  PARTNER: new Set([
    PERMISSIONS.VIEW_ALL_MATTERS,
    PERMISSIONS.EDIT_ANY_MATTER,
    PERMISSIONS.VIEW_OWN_MATTERS,
    PERMISSIONS.EDIT_OWN_MATTER,
    PERMISSIONS.EDIT_BILLING,
    PERMISSIONS.VIEW_BILLING,
    PERMISSIONS.MANAGE_TRUST,
    PERMISSIONS.VIEW_TRUST,
    PERMISSIONS.MANAGE_PORTAL,
    PERMISSIONS.VIEW_AUDIT_LOG,
    PERMISSIONS.EXPORT_AUDIT_LOG,
    PERMISSIONS.MANAGE_WORKFLOWS,
    PERMISSIONS.VIEW_WORKFLOWS,
    PERMISSIONS.RUN_CONFLICT_CHECK,
    PERMISSIONS.MANAGE_KYC,
    PERMISSIONS.MANAGE_DOCUMENTS,
    PERMISSIONS.VIEW_DOCUMENTS,
    PERMISSIONS.MANAGE_SIGNATURES,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.MANAGE_CALENDAR,
    PERMISSIONS.MANAGE_COMPLIANCE,
    PERMISSIONS.GDPR_OPERATIONS,
  ]),
  ATTORNEY: new Set([
    PERMISSIONS.VIEW_OWN_MATTERS,
    PERMISSIONS.EDIT_OWN_MATTER,
    PERMISSIONS.EDIT_BILLING,
    PERMISSIONS.VIEW_BILLING,
    PERMISSIONS.VIEW_TRUST,
    PERMISSIONS.MANAGE_PORTAL,
    PERMISSIONS.RUN_CONFLICT_CHECK,
    PERMISSIONS.MANAGE_DOCUMENTS,
    PERMISSIONS.VIEW_DOCUMENTS,
    PERMISSIONS.MANAGE_SIGNATURES,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.MANAGE_CALENDAR,
    PERMISSIONS.VIEW_WORKFLOWS,
  ]),
  PARALEGAL: new Set([
    PERMISSIONS.VIEW_OWN_MATTERS,
    PERMISSIONS.VIEW_BILLING,
    PERMISSIONS.VIEW_TRUST,
    PERMISSIONS.VIEW_DOCUMENTS,
    PERMISSIONS.RUN_CONFLICT_CHECK,
    PERMISSIONS.VIEW_WORKFLOWS,
    PERMISSIONS.VIEW_ANALYTICS,
  ]),
  VIEWER: new Set([
    PERMISSIONS.VIEW_OWN_MATTERS,
    PERMISSIONS.VIEW_DOCUMENTS,
    PERMISSIONS.VIEW_ANALYTICS,
  ]),
};

/**
 * Normalize role string to a canonical role.
 * Handles legacy role names from older data.
 */
export function normalizeUserRole(role?: string | null): Role {
  if (!role) return ROLES.VIEWER;
  const upper = role.toUpperCase();
  if (upper === 'PARTNER') return ROLES.PARTNER;
  if (upper === 'ADMIN') return ROLES.ADMIN;
  if (upper === 'ATTORNEY' || upper === 'ASSOCIATE' || upper === 'SOLICITOR' || upper === 'BARRISTER') return ROLES.ATTORNEY;
  if (upper === 'PARALEGAL' || upper === 'STAFF' || upper === 'LEGAL_ASSISTANT') return ROLES.PARALEGAL;
  return ROLES.VIEWER;
}

/**
 * Check if a user role meets a minimum required role.
 */
export function hasMinimumRole(userRole: string | null | undefined, requiredRole: Role): boolean {
  const normalizedRole = normalizeUserRole(userRole);
  const userPriority = ROLE_PRIORITY[normalizedRole] ?? 0;
  const requiredPriority = ROLE_PRIORITY[requiredRole] ?? 0;
  return userPriority >= requiredPriority;
}

/**
 * Get all permissions for a given role.
 */
export function getRolePermissions(role: string | null | undefined): Set<Permission> {
  const normalized = normalizeUserRole(role);
  return ROLE_PERMISSIONS[normalized] ?? new Set();
}

/**
 * Check if a role has a specific permission.
 */
export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  return getRolePermissions(role).has(permission);
}

// Legacy compatibility export
export { hasMinimumRole as hasRole };
