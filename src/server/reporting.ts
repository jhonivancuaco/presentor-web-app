import { LoginSession, Product, UserProfile } from './models';

const DEFAULT_LOOKBACK_DAYS = 30;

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

function escapeCsv(value: unknown) {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function buildOverviewReport(companyId: string, lookbackDays = DEFAULT_LOOKBACK_DAYS) {
  const now = new Date();
  const startDate = new Date(now);
  startDate.setUTCHours(0, 0, 0, 0);
  startDate.setUTCDate(startDate.getUTCDate() - lookbackDays);

  const [sessionsDaily, usersDaily, productsDaily, totalSessions, totalUsers, totalProducts, methods, sources] =
    await Promise.all([
      LoginSession.aggregate([
        {
          $match: {
            company_id: companyId,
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
            company_id: companyId,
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
            company_id: companyId,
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
      LoginSession.countDocuments({ company_id: companyId }),
      UserProfile.countDocuments({ company_id: companyId }),
      Product.countDocuments({ company_id: companyId }),
      LoginSession.aggregate([
        { $match: { company_id: companyId } },
        { $group: { _id: '$method', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      LoginSession.aggregate([
        { $match: { company_id: companyId } },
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

  return {
    range: {
      from: rows[0]?.day || null,
      to: rows[rows.length - 1]?.day || null,
      days: lookbackDays,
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
  };
}

export async function buildEngagementSummary(companyId: string) {
  const [topUsers, topProducts, latestSessions] = await Promise.all([
    LoginSession.aggregate([
      { $match: { company_id: companyId } },
      {
        $group: {
          _id: '$user_id',
          user_name: { $first: '$user_name' },
          user_email: { $first: '$user_email' },
          username: { $first: '$username' },
          sessions: { $sum: 1 },
          last_seen_at: { $max: '$created_at' },
        },
      },
      { $sort: { sessions: -1, last_seen_at: -1 } },
      { $limit: 5 },
    ]),
    Product.aggregate([
      { $match: { company_id: companyId } },
      {
        $project: {
          name: 1,
          attachment_count: { $size: { $ifNull: ['$attachments', []] } },
          updated_at: 1,
        },
      },
      { $sort: { attachment_count: -1, updated_at: -1 } },
      { $limit: 5 },
    ]),
    LoginSession.find({ company_id: companyId }).sort({ created_at: -1 }).limit(10),
  ]);

  return {
    topUsers: topUsers.map((user) => ({
      user_id: String(user._id || ''),
      user_name: String(user.user_name || ''),
      user_email: String(user.user_email || ''),
      username: typeof user.username === 'string' ? user.username : null,
      sessions: Number(user.sessions || 0),
      last_seen_at: new Date(user.last_seen_at || new Date()).toISOString(),
    })),
    topProducts: topProducts.map((product) => ({
      product_id: String(product._id || ''),
      name: String(product.name || ''),
      attachment_count: Number(product.attachment_count || 0),
      updated_at: new Date(product.updated_at || new Date()).toISOString(),
    })),
    latestSessions: latestSessions.map((session) => ({
      session_id: String(session.session_id || session._id),
      user_name: String(session.user_name || ''),
      method: String(session.method || ''),
      source: String(session.source || ''),
      created_at: new Date(session.created_at || new Date()).toISOString(),
    })),
  };
}

export async function buildSessionsDaily(companyId: string, lookbackDays = DEFAULT_LOOKBACK_DAYS) {
  const report = await buildOverviewReport(companyId, lookbackDays);

  return {
    range: report.range,
    rows: report.rows.map((row) => ({
      day: row.day,
      sessions: row.sessions,
    })),
  };
}

export function buildCsv(headers: string[], rows: Array<Array<unknown>>) {
  return [headers.map(escapeCsv).join(','), ...rows.map((row) => row.map(escapeCsv).join(','))].join('\n');
}

export function buildExcelTable(title: string, headers: string[], rows: Array<Array<unknown>>) {
  const headerHtml = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('');
  const rowHtml = rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <table>
      <thead><tr>${headerHtml}</tr></thead>
      <tbody>${rowHtml}</tbody>
    </table>
  </body>
</html>`;
}
