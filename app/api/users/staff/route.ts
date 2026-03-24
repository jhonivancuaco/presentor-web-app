import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { AppUser, toPublicUser } from '../../../../src/server/models';
import { canAssignRole, canManageUsers, normalizeUserRole } from '../../../../src/lib/roles';
import { getAccessContext } from '../../../../src/server/access';
import { generateSecretPassword } from '../../../../src/lib/passwords';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageUsers(access.role)) {
    return NextResponse.json({ error: 'You do not have permission to create users' }, { status: 403 });
  }

  const { username, email, password, name, oppi, team, role } = await request.json();
  const nextRole = normalizeUserRole(role || 'representative');

  if (!email || !password || !name) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  if (!canAssignRole(access.role, nextRole)) {
    return NextResponse.json({ error: 'You do not have permission to assign that role' }, { status: 403 });
  }

  if (String(password).length < 6) {
    return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
  }

  const existing = await AppUser.findOne({ email: String(email).toLowerCase() });
  if (existing) {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }

  const normalizedUsername = String(username || '').trim().toLowerCase() || null;
  if (normalizedUsername) {
    const existingUsername = await AppUser.findOne({ username: normalizedUsername });
    if (existingUsername) {
      return NextResponse.json({ error: 'Username already in use' }, { status: 409 });
    }
  }

  const password_hash = await bcrypt.hash(password, 10);
  const secretPassword = generateSecretPassword();
  const secret_password_hash = await bcrypt.hash(secretPassword, 10);

  const staffUser = await AppUser.create({
    username: normalizedUsername,
    email: String(email).trim().toLowerCase(),
    password_hash,
    secret_password_hash,
    secret_password: secretPassword,
    name,
    oppi: String(oppi || '').trim() || null,
    team: String(team || '').trim() || null,
    role: nextRole,
    company_id: access.companyId,
    updated_at: new Date(),
  });

  return NextResponse.json({
    user: {
      ...toPublicUser(staffUser),
      secret_password: staffUser.secret_password || null,
    },
  }, { status: 201 });
}
