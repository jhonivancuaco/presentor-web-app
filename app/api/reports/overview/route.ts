import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { getAccessContext } from '../../../../src/server/access';
import { LoginSession, Product, UserProfile } from '../../../../src/server/models';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LOOKBACK_DAYS = 30;

interface AggregateCountRow {
  _id: string;
  count: number;
}

function toDayKey(value: Date) {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildDateRows(startDate: Date, endDate: Date) {
  const rows: Array<{
    day: string;
    sessions: number;
    users: number;
    products: number;
  }> = [];

  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    rows.push({
      day: toDayKey(cursor),
      sessions: 0,
      users: 0,
      products: 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return rows;
}

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({
      range: null,
      totals: {
        sessions: 0,
        users: 0,
        products: 0,
      },
      rows: [],
      methodBreakdown: [],
      sourceBreakdown: [],
    });
  }

  const now = new Date();
  const startDate = new Date(now);
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - LOOKBACK_DAYS);

  const [sessionsDaily, usersDaily, productsDaily, totalSessions, totalUsers, totalProducts, methods, sources] =
    await Promise.all([
      LoginSession.aggregate([
        {
          $match: {
            company_id: access.companyId,
            created_at: { $gte: startDate, $lte: now },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$created_at',
                timezone: 'UTC',
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      UserProfile.aggregate([
        {
          $match: {
            company_id: access.companyId,
            created_at: { $gte: startDate, $lte: now },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$created_at',
                timezone: 'UTC',
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Product.aggregate([
        {
          $match: {
            company_id: access.companyId,
            created_at: { $gte: startDate, $lte: now },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$created_at',
                timezone: 'UTC',
              },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      LoginSession.countDocuments({ company_id: access.companyId }),
      UserProfile.countDocuments({ company_id: access.companyId }),
      Product.countDocuments({ company_id: access.companyId }),
      LoginSession.aggregate([
        { $match: { company_id: access.companyId } },
        { $group: { _id: '$method', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      LoginSession.aggregate([
        { $match: { company_id: access.companyId } },
        { $group: { _id: '$source', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
    ]);

  const rows = buildDateRows(startDate, now);
  const rowsByDay = new Map(rows.map((row) => [row.day, row]));

  (sessionsDaily as AggregateCountRow[]).forEach((row) => {
    const item = rowsByDay.get(String(row._id));
    if (item) item.sessions = Number(row.count || 0);
  });

  (usersDaily as AggregateCountRow[]).forEach((row) => {
    const item = rowsByDay.get(String(row._id));
    if (item) item.users = Number(row.count || 0);
  });

  (productsDaily as AggregateCountRow[]).forEach((row) => {
    const item = rowsByDay.get(String(row._id));
    if (item) item.products = Number(row.count || 0);
  });

  return NextResponse.json({
    range: {
      from: rows[0]?.day || null,
      to: rows[rows.length - 1]?.day || null,
      days: LOOKBACK_DAYS,
      timezone: 'UTC',
    },
    totals: {
      sessions: totalSessions,
      users: totalUsers,
      products: totalProducts,
    },
    rows,
    methodBreakdown: (methods as AggregateCountRow[]).map((row) => ({
      label: String(row._id || 'unknown'),
      count: Number(row.count || 0),
    })),
    sourceBreakdown: (sources as AggregateCountRow[]).map((row) => ({
      label: String(row._id || 'unknown'),
      count: Number(row.count || 0),
    })),
  });
}
