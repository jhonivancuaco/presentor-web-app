import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { AppUser } from '../../../../src/server/models';
import { recordActivityLog } from '../../../../src/server/activity-logs';
import { getAuthPayloadFromRequest } from '../../../../src/server/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { currentPassword, newPassword } = await request.json();
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: 'Current password and new password are required' }, { status: 400 });
  }

  if (String(newPassword).length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
  }

  const user = await AppUser.findById(access.userId);
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const isValid = await bcrypt.compare(String(currentPassword), String(user.password_hash || ''));
  if (!isValid) {
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 });
  }

  user.password_hash = await bcrypt.hash(String(newPassword), 10);
  user.updated_at = new Date();
  await user.save();

  if (access.companyId) {
    const auth = getAuthPayloadFromRequest(request);
    await recordActivityLog({
      companyId: access.companyId,
      userId: access.userId,
      userName: String(user.name || user.username || user.email || 'User'),
      userEmail: String(user.email || ''),
      username: user.username || null,
      sessionId: auth.sessionId,
      action: 'change_password',
      resourceType: 'account',
      resourceId: String(user._id),
      description: `${String(user.name || user.username || 'User')} changed the password`,
      metadata: {
        source: 'settings',
      },
    });
  }

  return NextResponse.json({ success: true });
}
