import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { buildSession } from '../../../../src/server/session';
import { signToken } from '../../../../src/server/auth';
import { recordActivityLog } from '../../../../src/server/activity-logs';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const session = await buildSession(access.userId, request.headers.get('x-acting-company-id'));
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const sessionId = crypto.randomUUID();
  const token = signToken(access.userId, sessionId);

  if (access.companyId) {
    await recordActivityLog({
      companyId: access.companyId,
      userId: access.userId,
      userName: String(access.profile.name || access.profile.username || access.profile.email || 'User'),
      userEmail: String(access.profile.email || ''),
      username: access.profile.username || null,
      sessionId,
      action: 'refresh_session',
      resourceType: 'session',
      resourceId: sessionId,
      description: `${String(access.profile.name || access.profile.username || 'User')} refreshed the session`,
      metadata: {
        source: 'dashboard',
      },
    });
  }

  return NextResponse.json({ token, ...session });
}
