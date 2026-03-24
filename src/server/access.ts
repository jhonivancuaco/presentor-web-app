import { NextRequest } from 'next/server';
import { getUserIdFromRequest } from './auth';
import { AppUser } from './models';
import { normalizeUserRole, type UserRole } from '../lib/roles';

export interface AccessContext {
  userId: string;
  profile: {
    _id: string;
    role: string;
    name?: string | null;
    username?: string | null;
    email?: string | null;
    company_id?: string | null;
  };
  baseRole: UserRole;
  role: UserRole;
  companyId: string | null | undefined;
  actingCompanyId: string | null;
}

export async function getAccessContext(request: NextRequest): Promise<AccessContext | null> {
  const userId = getUserIdFromRequest(request);
  if (!userId) {
    return null;
  }

  const profile = await AppUser.findById(userId);
  if (!profile) {
    return null;
  }

  const baseRole = normalizeUserRole(profile.role);
  const actingCompanyId = request.headers.get('x-acting-company-id');
  const companyId = baseRole === 'developer' && actingCompanyId ? actingCompanyId : profile.company_id;
  const role = baseRole === 'developer' && actingCompanyId ? 'admin' : baseRole;

  return {
    userId,
    profile,
    baseRole,
    role,
    companyId,
    actingCompanyId: actingCompanyId || null,
  };
}
