import { AppUser, Company, toPublicUser } from './models';
import { normalizeUserRole } from '../lib/roles';
import type { SessionData } from '../lib/types';
import { normalizeUploadUrl } from './uploads';

export async function buildSession(userId: string, actingCompanyId?: string | null): Promise<SessionData | null> {
  const user = await AppUser.findById(userId);
  if (!user) {
    return null;
  }

  const normalizedRole = normalizeUserRole(user.role);
  const effectiveCompanyId = normalizedRole === 'developer' && actingCompanyId
    ? actingCompanyId
    : user.company_id;

  const company = effectiveCompanyId ? await Company.findById(effectiveCompanyId) : null;
  if (effectiveCompanyId && !company) {
    return null;
  }

  const effectiveRole = normalizedRole === 'developer' && actingCompanyId ? 'admin' : normalizedRole;

  return {
    user: {
      id: String(user._id),
      email: String(user.email),
      created_at: new Date(user.created_at).toISOString(),
    },
    profile: {
      ...toPublicUser(user),
      id: String(user._id),
      email: String(user.email),
      name: String(user.name),
      role: effectiveRole,
      base_role: normalizedRole,
      company_id: effectiveCompanyId || null,
      created_at: new Date(user.created_at).toISOString(),
      updated_at: new Date(user.updated_at).toISOString(),
    },
    company: company
        ? {
          id: String(company._id),
          name: String(company.name),
          logo_url: normalizeUploadUrl(company.logo_url),
          theme_color: String(company.theme_color),
          product_grid_columns: Number(company.product_grid_columns || 3),
          created_at: new Date(company.created_at).toISOString(),
          updated_at: new Date(company.updated_at).toISOString(),
        }
      : null,
  };
}
