import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { recordActivityLog } from '../../../../src/server/activity-logs';
import { getAuthPayloadFromRequest } from '../../../../src/server/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (access.companyId) {
    const auth = getAuthPayloadFromRequest(request);
    await recordActivityLog({
      companyId: access.companyId,
      userId: access.userId,
      userName: String(access.profile.name || access.profile.username || access.profile.email || 'User'),
      userEmail: String(access.profile.email || ''),
      username: access.profile.username || null,
      sessionId: auth.sessionId,
      action: 'logout',
      resourceType: 'session',
      resourceId: auth.sessionId,
      description: `${String(access.profile.name || access.profile.username || 'User')} signed out`,
      metadata: {
        source: 'dashboard',
      },
    });
  }

  return NextResponse.json({ success: true });
}
