import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../../src/server/db';
import { getAccessContext } from '../../../../../src/server/access';
import { buildCsv, buildExcelTable, buildOverviewReport } from '../../../../../src/server/reporting';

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

  const format = String(request.nextUrl.searchParams.get('format') || 'csv').toLowerCase();
  const report = await buildOverviewReport(access.companyId);
  const headers = ['Day', 'Sessions', 'Users', 'Products'];
  const rows = report.rows.map((row: { day: string; sessions: number; users: number; products: number }) => [
    row.day,
    row.sessions,
    row.users,
    row.products,
  ]);

  if (format === 'excel') {
    return new NextResponse(buildExcelTable('Presentor Reports Overview', headers, rows), {
      headers: {
        'Content-Type': 'application/vnd.ms-excel; charset=utf-8',
        'Content-Disposition': 'attachment; filename="presentor-reports-overview.xls"',
      },
    });
  }

  return new NextResponse(buildCsv(headers, rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="presentor-reports-overview.csv"',
    },
  });
}
