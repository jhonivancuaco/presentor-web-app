import type { FilterQuery } from 'mongoose';
import { ActivityLog, LoginSession, toEntity } from './models';

interface RecordActivityLogInput {
  companyId: string;
  userId: string;
  userName: string;
  userEmail: string;
  username?: string | null;
  sessionId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string | null;
  description: string;
  metadata?: Record<string, unknown> | null;
}

interface ListActivityLogsOptions {
  companyId: string;
  userId?: string;
  limit?: number;
}

function toLoginActivity(log: Record<string, unknown>) {
  const method = String(log.method || 'password');
  const source = String(log.source || 'dashboard');
  const role = String(log.role || 'user');
  const companyName = String(log.company_name || '');

  return {
    id: `login:${String(log.id)}`,
    source_type: 'login_session',
    company_id: String(log.company_id || ''),
    user_id: String(log.user_id || ''),
    user_name: String(log.user_name || ''),
    user_email: String(log.user_email || ''),
    username: typeof log.username === 'string' ? log.username : null,
    session_id: typeof log.session_id === 'string' ? log.session_id : null,
    action: 'login',
    resource_type: 'session',
    resource_id: typeof log.session_id === 'string' ? log.session_id : null,
    description: `${String(log.user_name || 'User')} signed in via ${method}`,
    metadata: {
      method,
      source,
      role,
      company_name: companyName,
    },
    created_at: String(log.created_at || new Date().toISOString()),
  };
}

function toActivityLogItem(log: Record<string, unknown>) {
  const createdAt = String(log.created_at || new Date().toISOString());

  return {
    ...log,
    created_at: createdAt,
    source_type: 'activity_log',
    metadata:
      log.metadata && typeof log.metadata === 'object' && !Array.isArray(log.metadata)
        ? log.metadata
        : null,
  };
}

export async function recordActivityLog(input: RecordActivityLogInput) {
  await ActivityLog.create({
    company_id: input.companyId,
    user_id: input.userId,
    user_name: input.userName,
    user_email: input.userEmail,
    username: input.username || null,
    session_id: input.sessionId || null,
    action: input.action,
    resource_type: input.resourceType || 'system',
    resource_id: input.resourceId || null,
    description: input.description,
    metadata: input.metadata || null,
    created_at: new Date(),
  });
}

export async function listActivityLogs(options: ListActivityLogsOptions) {
  const limit = Math.min(Math.max(Number(options.limit || 200), 1), 500);
  const activityQuery: FilterQuery<typeof ActivityLog> = {
    company_id: options.companyId,
  };
  const loginQuery: FilterQuery<typeof LoginSession> = {
    company_id: options.companyId,
  };

  if (options.userId) {
    activityQuery.user_id = options.userId;
    loginQuery.user_id = options.userId;
  }

  const [activityLogs, loginLogs] = await Promise.all([
    ActivityLog.find(activityQuery).sort({ created_at: -1 }).limit(limit),
    LoginSession.find(loginQuery).sort({ created_at: -1 }).limit(limit),
  ]);

  const combined = [
    ...activityLogs.map((log) => toActivityLogItem(toEntity(log) as Record<string, unknown>)),
    ...loginLogs.map((log) => toLoginActivity(toEntity(log) as Record<string, unknown>)),
  ].map((item) => item as { created_at: string } & Record<string, unknown>);

  return combined
    .sort((left, right) => new Date(String(right.created_at)).getTime() - new Date(String(left.created_at)).getTime())
    .slice(0, limit);
}
