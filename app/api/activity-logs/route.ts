import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../src/server/db';
import { getAccessContext } from '../../../src/server/access';
import { listActivityLogs } from '../../../src/server/activity-logs';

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

  const limit = Number(request.nextUrl.searchParams.get('limit') || '200');
  const logs = await listActivityLogs({
    companyId: access.companyId,
    limit,
  });

  return NextResponse.json({ logs });
}
