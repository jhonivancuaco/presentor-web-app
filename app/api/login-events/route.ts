import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../src/server/db';
import { getAccessContext } from '../../../src/server/access';
import { LoginSession, toEntity } from '../../../src/server/models';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({ logs: [] });
  }

  const logs = await LoginSession.find({ company_id: access.companyId }).sort({ created_at: -1 }).limit(500);
  return NextResponse.json({
    logs: logs.map((log) => toEntity(log)),
  });
}
