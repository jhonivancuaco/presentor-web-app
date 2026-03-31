import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { LoginSession } from '../../../../src/server/models';
import { buildCsv, buildExcelTable } from '../../../../src/server/reporting';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({ error: 'No company selected' }, { status: 400 });
  }

  const logs = await LoginSession.find({ company_id: access.companyId }).sort({ created_at: -1 }).limit(1000);
  const headers = ['Timestamp', 'User', 'Email', 'Username', 'Role', 'Method', 'Source', 'Session ID'];
  const rows = logs.map((log: { created_at?: Date; user_name?: string; user_email?: string; username?: string | null; role?: string; method?: string; source?: string; session_id?: string }) => [
    new Date(log.created_at || new Date()).toISOString(),
    String(log.user_name || ''),
    String(log.user_email || ''),
    String(log.username || ''),
    String(log.role || ''),
    String(log.method || ''),
    String(log.source || ''),
    String(log.session_id || ''),
  ]);

  const format = String(request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
  if (format === 'excel') {
    return new NextResponse(buildExcelTable('Presentor Login Events', headers, rows), {
      headers: {
        'Content-Type': 'application/vnd.ms-excel; charset=utf-8',
        'Content-Disposition': 'attachment; filename="presentor-login-events.xls"',
      },
    });
  }

  return new NextResponse(buildCsv(headers, rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="presentor-login-events.csv"',
    },
  });
}
