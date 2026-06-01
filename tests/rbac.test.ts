import { describe, it, expect } from 'vitest';
import { hasRole, normalizeUserRole } from '@/lib/rbac';

describe('rbac utilities', () => {
  it('normalizes common role aliases', () => {
    expect(normalizeUserRole('partner')).toBe('ADMIN');
    expect(normalizeUserRole('staff')).toBe('PARALEGAL');
    expect(normalizeUserRole('attorney')).toBe('ATTORNEY');
    expect(normalizeUserRole(undefined)).toBe('VIEWER');
  });

  it('hasRole enforces minimum role', () => {
    expect(hasRole('ADMIN', 'ATTORNEY')).toBe(true);
    expect(hasRole('PARALEGAL', 'ATTORNEY')).toBe(false);
    expect(hasRole('staff', 'PARALEGAL')).toBe(true);
    expect(hasRole(null, 'VIEWER')).toBe(true);
  });
});
