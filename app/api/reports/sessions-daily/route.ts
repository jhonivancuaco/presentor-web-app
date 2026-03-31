import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { buildSessionsDaily } from '../../../../src/server/reporting';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({
      range: null,
      rows: [],
    });
  }

  const days = Number(request.nextUrl.searchParams.get('days') || '30');
  return NextResponse.json(await buildSessionsDaily(access.companyId, days));
}
