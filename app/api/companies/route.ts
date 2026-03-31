import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../src/server/db';
import { Company } from '../../../src/server/models';
import { getAccessContext } from '../../../src/server/access';
import { normalizeUploadUrl } from '../../../src/server/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (access.baseRole !== 'developer') {
    return NextResponse.json({ error: 'Only developers can browse companies' }, { status: 403 });
  }

  const companies = await Company.find({}).sort({ name: 1 });
  return NextResponse.json({
    companies: companies.map((company) => ({
      id: company._id,
      name: company.name,
      logo_url: normalizeUploadUrl(company.logo_url),
      theme_color: company.theme_color,
      product_grid_columns: Number(company.product_grid_columns || 3),
      created_at: company.created_at,
      updated_at: company.updated_at,
    })),
  });
}
