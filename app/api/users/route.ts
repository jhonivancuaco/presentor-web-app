import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../src/server/db';
import { AppUser, UserProfile, toPublicUser } from '../../../src/server/models';
import { normalizeUserRole } from '../../../src/lib/roles';
import { getAccessContext } from '../../../src/server/access';
import { generateSecretPassword } from '../../../src/lib/passwords';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const users = await UserProfile.find({ company_id: access.companyId }).sort({ created_at: -1 });
  const usersNeedingBackfill = users.filter(
    (user) =>
      !user.secret_password ||
      !user.secret_password_hash ||
      !user.name
  );
  if (usersNeedingBackfill.length > 0) {
    await Promise.all(
      usersNeedingBackfill.map(async (user) => {
        if (!user.secret_password || !user.secret_password_hash) {
          const secretPassword = generateSecretPassword();
          user.secret_password = secretPassword;
          user.secret_password_hash = await bcrypt.hash(secretPassword, 10);
        }
        if (!user.name) {
          user.name = user.username || user.email;
        }
        user.updated_at = new Date();
        await user.save();
      })
    );
  }

  const accounts = await AppUser.find({ _id: { $in: users.map((user) => user._id) } });
  const emailById = new Map(accounts.map((account) => [account._id, account.email]));

  return NextResponse.json({
    users: users.map((user) => ({
      ...toPublicUser(user),
      name: user.name || user.username || user.email,
      email: emailById.get(user._id) || '',
      secret_password: user.secret_password || null,
      role: normalizeUserRole(user.role),
    })),
  });
}
