import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'presentor-dev-secret';

export function signToken(userId: string, sessionId: string = randomUUID()) {
  return jwt.sign({ sub: userId, sid: sessionId }, JWT_SECRET, { expiresIn: '7d' });
}

export function getAuthPayloadFromRequest(request: NextRequest): { userId: string | null; sessionId: string | null } {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return { userId: null, sessionId: null };
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub?: string; sid?: string };
    return {
      userId: payload.sub || null,
      sessionId: payload.sid || null,
    };
  } catch {
    return { userId: null, sessionId: null };
  }
}

export function getUserIdFromRequest(request: NextRequest): string | null {
  return getAuthPayloadFromRequest(request).userId;
}
