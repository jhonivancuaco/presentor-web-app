import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { AppUser, toPublicUser } from '../../../../src/server/models';
import { canAssignRole, canManageUsers, normalizeUserRole } from '../../../../src/lib/roles';
import { getAccessContext } from '../../../../src/server/access';
import { generateSecretPassword } from '../../../../src/lib/passwords';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  await connectToDatabase();
  const { id } = await context.params;

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!canManageUsers(access.role)) {
    return NextResponse.json({ error: 'You do not have permission to update users' }, { status: 403 });
  }

  const account = await AppUser.findById(id);
  if (!account || account.company_id !== access.companyId) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const { username, email, password, name, oppi, team, reissueSecretPassword, role } = await request.json();

  if (name !== undefined) account.name = name;
  if (oppi !== undefined) account.oppi = String(oppi || '').trim() || null;
  if (team !== undefined) account.team = String(team || '').trim() || null;

  if (role !== undefined) {
    const nextRole = normalizeUserRole(role);
    if (!canAssignRole(access.role, nextRole)) {
      return NextResponse.json({ error: 'You do not have permission to assign that role' }, { status: 403 });
    }

    if (account.role === 'admin' && nextRole !== 'admin') {
      const adminCount = await AppUser.countDocuments({ company_id: access.companyId, role: 'admin' });
      if (adminCount <= 1) {
        return NextResponse.json({ error: 'The only admin at this company cannot be changed to another access level' }, { status: 400 });
      }
    }

    account.role = nextRole;
  }

  if (username !== undefined) {
    const normalizedUsername = String(username || '').trim().toLowerCase();
    const existing = normalizedUsername
      ? await AppUser.findOne({ username: normalizedUsername, _id: { $ne: account._id } })
      : null;
    if (existing) {
      return NextResponse.json({ error: 'Username already in use' }, { status: 409 });
    }
    account.username = normalizedUsername || null;
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await AppUser.findOne({ email: normalizedEmail, _id: { $ne: account._id } });
    if (existing) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }
    account.email = normalizedEmail;
  }

  if (password) {
    if (String(password).length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
    }
    account.password_hash = await bcrypt.hash(password, 10);
  }

  if (reissueSecretPassword) {
    const nextSecretPassword = generateSecretPassword();
    account.secret_password = nextSecretPassword;
    account.secret_password_hash = await bcrypt.hash(nextSecretPassword, 10);
  }

  account.updated_at = new Date();
  await account.save();
  return NextResponse.json({
    user: {
      ...toPublicUser(account),
      secret_password: account.secret_password || null,
    },
  });
}
