import { describe, it, expect } from 'vitest';
import { canViewMatter, canEditBilling, canAccessDocument } from '@/lib/permissions';

describe('permissions', () => {
  const admin = { id: 'u1', firmId: 'f1', role: 'ADMIN' };
  const attorney = { id: 'u2', firmId: 'f1', role: 'ATTORNEY' };
  const paralegal = { id: 'u3', firmId: 'f1', role: 'PARALEGAL' };
  const otherFirm = { id: 'u4', firmId: 'f2', role: 'ATTORNEY' };

  const matter = { id: 'm1', firmId: 'f1', assignedTo: null };
  const assignedMatter = { id: 'm2', firmId: 'f1', assignedTo: 'u2' };

  it('allows admin and attorneys to view matters', () => {
    expect(canViewMatter(admin, matter)).toBe(true);
    expect(canViewMatter(attorney, matter)).toBe(true);
  });

  it('prevents other firms from viewing matters', () => {
    expect(canViewMatter(otherFirm, matter)).toBe(false);
  });

  it('attorney can edit billing for assigned matter', () => {
    expect(canEditBilling(attorney, assignedMatter)).toBe(true);
    // paralegal cannot
    expect(canEditBilling(paralegal, assignedMatter)).toBe(false);
  });

  it('document access follows matter membership or uploader', () => {
    const docWithMatter = { id: 'd1', matterId: 'm1', matter };
    expect(canAccessDocument(attorney, docWithMatter)).toBe(true);

    const standalone = { id: 'd2', uploadedBy: 'u2' };
    expect(canAccessDocument(attorney, standalone)).toBe(false);
    expect(canAccessDocument(attorney, { ...standalone, uploadedBy: 'u2' })).toBe(false);
    expect(canAccessDocument({ id: 'u2' }, standalone)).toBe(true);
  });
});
