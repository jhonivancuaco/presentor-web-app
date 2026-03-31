import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../../src/server/db';
import { getAccessContext } from '../../../../../src/server/access';
import { listActivityLogs } from '../../../../../src/server/activity-logs';
import { AppUser } from '../../../../../src/server/models';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({ logs: [] });
  }

  const { id } = await context.params;
  const user = await AppUser.findById(id);
  if (!user || user.company_id !== access.companyId) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const limit = Number(request.nextUrl.searchParams.get('limit') || '200');
  const logs = await listActivityLogs({
    companyId: access.companyId,
    userId: id,
    limit,
  });

  return NextResponse.json({ logs });
}
