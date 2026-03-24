export type UserRole = 'admin' | 'developer' | 'representative';

export const assignableRoles: UserRole[] = ['admin', 'representative'];

export function normalizeUserRole(role: string | null | undefined): UserRole {
  if (role === 'owner') return 'admin';
  if (role === 'staff') return 'representative';
  if (role === 'developer') return 'developer';
  if (role === 'representative') return 'representative';
  return 'admin';
}

export function canManageUsers(role: string | null | undefined) {
  const normalized = normalizeUserRole(role);
  return normalized === 'admin' || normalized === 'developer';
}

export function canManageCompany(role: string | null | undefined) {
  return normalizeUserRole(role) === 'admin';
}

export function canAssignRole(actorRole: string | null | undefined, targetRole: UserRole) {
  if (targetRole === 'developer') {
    return false;
  }

  const normalized = normalizeUserRole(actorRole);
  if (normalized === 'admin') {
    return targetRole === 'admin' || targetRole === 'representative';
  }
  if (normalized === 'developer') {
    return targetRole === 'representative';
  }
  return false;
}
