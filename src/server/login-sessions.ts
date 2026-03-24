import { LoginSession } from './models';

interface RecordLoginSessionInput {
  sessionId: string;
  companyId: string;
  companyName: string;
  userId: string;
  userName: string;
  userEmail: string;
  username?: string | null;
  role: string;
  method?: string;
  source?: string;
}

export async function recordLoginSession(input: RecordLoginSessionInput) {
  await LoginSession.create({
    session_id: input.sessionId,
    company_id: input.companyId,
    company_name: input.companyName,
    user_id: input.userId,
    user_name: input.userName,
    user_email: input.userEmail,
    username: input.username || null,
    role: input.role,
    method: input.method || 'password',
    source: input.source || 'dashboard',
    created_at: new Date(),
  });
}
