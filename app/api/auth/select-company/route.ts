import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { Company } from '../../../../src/server/models';
import { buildSession } from '../../../../src/server/session';
import { getAuthPayloadFromRequest } from '../../../../src/server/auth';
import { recordLoginSession } from '../../../../src/server/login-sessions';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access || access.baseRole !== 'developer') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { companyId } = await request.json();
  const normalizedCompanyId = String(companyId || '').trim();
  if (!normalizedCompanyId) {
    return NextResponse.json({ error: 'Company is required' }, { status: 400 });
  }

  const company = await Company.findById(normalizedCompanyId);
  if (!company) {
    return NextResponse.json({ error: 'Company not found' }, { status: 404 });
  }

  const session = await buildSession(access.userId, normalizedCompanyId);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const { sessionId } = getAuthPayloadFromRequest(request);
  await recordLoginSession({
    sessionId: sessionId || crypto.randomUUID(),
    companyId: String(company._id),
    companyName: String(company.name),
    userId: access.userId,
    userName: access.profile.name || access.profile.username || access.profile.email || 'Developer',
    userEmail: access.profile.email || '',
    username: access.profile.username,
    role: session.profile.role,
    method: 'developer-company-select',
    source: 'dashboard',
  });

  return NextResponse.json(session);
}
