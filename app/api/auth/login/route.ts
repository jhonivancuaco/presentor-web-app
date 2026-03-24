import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { AppUser } from '../../../../src/server/models';
import { buildSession } from '../../../../src/server/session';
import { signToken } from '../../../../src/server/auth';
import { recordLoginSession } from '../../../../src/server/login-sessions';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const { email, username, identifier, password } = await request.json();
    const normalizedIdentifier = String(identifier || '').trim().toLowerCase();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedUsername = String(username || '').trim().toLowerCase();

    const user = await AppUser.findOne(
      normalizedIdentifier
        ? normalizedIdentifier.includes('@')
          ? { email: normalizedIdentifier }
          : { username: normalizedIdentifier }
        : normalizedEmail
          ? { email: normalizedEmail }
          : { username: normalizedUsername }
    );
    if (!user) {
      return NextResponse.json({ error: 'Invalid email/username or password' }, { status: 401 });
    }

    const isValid = await bcrypt.compare(password || '', user.password_hash);
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid email/username or password' }, { status: 401 });
    }

    const session = await buildSession(String(user._id), request.headers.get('x-acting-company-id'));
    if (!session) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    const sessionId = crypto.randomUUID();
    const token = signToken(String(user._id), sessionId);

    if (session.company) {
      await recordLoginSession({
        sessionId,
        companyId: String(session.company.id),
        companyName: session.company.name,
        userId: String(session.profile.id),
        userName: String(session.profile.name),
        userEmail: String(user.email),
        username: user.username,
        role: session.profile.role,
        method: 'password',
        source: 'dashboard',
      });
    }

    return NextResponse.json({ token, ...session });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to sign in' }, { status: 500 });
  }
}
