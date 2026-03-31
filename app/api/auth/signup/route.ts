import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { AppUser, Company } from '../../../../src/server/models';
import { normalizeUserRole } from '../../../../src/lib/roles';
import { buildSession } from '../../../../src/server/session';
import { signToken } from '../../../../src/server/auth';
import { generateSecretPassword } from '../../../../src/lib/passwords';
import { recordLoginSession } from '../../../../src/server/login-sessions';
import { normalizeUploadUrl } from '../../../../src/server/uploads';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  let companyId: string | null = null;
  let userId: string | null = null;

  try {
    await connectToDatabase();

    const {
      username,
      email,
      password,
      name,
      companyName,
      companyLogo,
      themeColor,
    } = await request.json();

    if (!username || !email || !password || !name || !companyName) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (String(password).length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
    }

    const normalizedEmail = String(email).toLowerCase();
    const normalizedUsername = String(username).trim().toLowerCase();

    const existing = await AppUser.findOne({
      $or: [
        { email: normalizedEmail },
        { username: normalizedUsername },
      ],
    });
    if (existing) {
      return NextResponse.json({ error: 'Email or username already in use' }, { status: 409 });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const secretPassword = generateSecretPassword();
    const secret_password_hash = await bcrypt.hash(secretPassword, 10);

    const company = await Company.create({
      name: companyName,
      logo_url: normalizeUploadUrl(companyLogo) || null,
      theme_color: themeColor || '#007bff',
      product_grid_columns: 3,
      updated_at: new Date(),
    });
    companyId = company._id;

    const user = await AppUser.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password_hash,
      secret_password_hash,
      secret_password: secretPassword,
      name,
      role: normalizeUserRole('owner'),
      company_id: company._id,
      updated_at: new Date(),
    });
    userId = user._id;

    const session = await buildSession(String(user._id));
    const sessionId = crypto.randomUUID();
    const token = signToken(String(user._id), sessionId);

    if (session?.company) {
      await recordLoginSession({
        sessionId,
        companyId: String(session.company.id),
        companyName: session.company.name,
        userId: String(user._id),
        userName: String(user.name),
        userEmail: String(user.email),
        username: user.username,
        role: session.profile.role,
        method: 'signup',
        source: 'dashboard',
      });
    }

    return NextResponse.json({ token, ...session }, { status: 201 });
  } catch (error) {
    console.error(error);

    if (userId) {
      await AppUser.deleteOne({ _id: userId }).catch(() => undefined);
    }

    if (companyId) {
      await Company.deleteOne({ _id: companyId }).catch(() => undefined);
    }

    const mongoError = error as { code?: number; keyPattern?: Record<string, number> };
    if (mongoError.code === 11000) {
      if (mongoError.keyPattern?.username) {
        return NextResponse.json({ error: 'Username already in use' }, { status: 409 });
      }

      if (mongoError.keyPattern?.email) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
      }

      return NextResponse.json({ error: 'Email or username already in use' }, { status: 409 });
    }

    return NextResponse.json({ error: 'Failed to sign up' }, { status: 500 });
  }
}
