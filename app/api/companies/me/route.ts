import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { Company, toEntity } from '../../../../src/server/models';
import { canManageCompany } from '../../../../src/lib/roles';
import { getAccessContext } from '../../../../src/server/access';
import { normalizeUploadUrl } from '../../../../src/server/uploads';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageCompany(access.role)) {
    return NextResponse.json({ error: 'Only admins can update company settings' }, { status: 403 });
  }

  const body = await request.json();
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.logo_url !== undefined) updates.logo_url = normalizeUploadUrl(body.logo_url);
  if (body.theme_color !== undefined) updates.theme_color = body.theme_color;
  if (body.product_grid_columns !== undefined) updates.product_grid_columns = Number(body.product_grid_columns || 3);

  const company = await Company.findByIdAndUpdate(access.companyId, { ...updates, updated_at: new Date() }, { new: true });

  if (!company) {
    return NextResponse.json({ error: 'Company not found' }, { status: 404 });
  }

  return NextResponse.json({ company: toEntity(company) });
}
