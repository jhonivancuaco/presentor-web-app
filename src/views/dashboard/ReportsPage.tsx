'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { DashboardLayout } from '../../components/DashboardLayout';
import { api } from '../../lib/api';

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

const Line = dynamic(() => import('react-chartjs-2').then((mod) => mod.Line), {
  ssr: false,
  loading: () => <div className="text-sm text-gray-500">Loading chart...</div>,
});

const Bar = dynamic(() => import('react-chartjs-2').then((mod) => mod.Bar), {
  ssr: false,
  loading: () => <div className="text-sm text-gray-500">Loading chart...</div>,
});

interface ReportsResponse {
  range: {
    from: string | null;
    to: string | null;
    days: number;
    timezone: string;
  } | null;
  totals: {
    sessions: number;
    users: number;
    products: number;
  };
  rows: Array<{
    day: string;
    sessions: number;
    users: number;
    products: number;
  }>;
  methodBreakdown: Array<{ label: string; count: number }>;
  sourceBreakdown: Array<{ label: string; count: number }>;
}

function formatDayLabel(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatLabel(value: string) {
  return String(value || 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function ReportsPage() {
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<'csv' | 'excel' | ''>('');

  useEffect(() => {
    const loadReport = async () => {
      setLoading(true);
      setError('');

      try {
        const payload = await api.getReportsOverview<ReportsResponse>();
        setReport(payload);
      } catch (loadError) {
        setError((loadError as Error).message);
      } finally {
        setLoading(false);
      }
    };

    loadReport();
  }, []);

  const timelineChartData = useMemo(() => {
    const rows = report?.rows || [];
    return {
      labels: rows.map((row) => formatDayLabel(row.day)),
      datasets: [
        {
          label: 'Sessions',
          data: rows.map((row) => row.sessions),
          borderColor: 'rgb(37, 99, 235)',
          backgroundColor: 'rgba(37, 99, 235, 0.10)',
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        },
        {
          label: 'Users',
          data: rows.map((row) => row.users),
          borderColor: 'rgb(13, 148, 136)',
          backgroundColor: 'rgba(13, 148, 136, 0.10)',
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        },
        {
          label: 'Products',
          data: rows.map((row) => row.products),
          borderColor: 'rgb(245, 158, 11)',
          backgroundColor: 'rgba(245, 158, 11, 0.10)',
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        },
      ],
    };
  }, [report?.rows]);

  const breakdownChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
        },
      },
    }),
    []
  );

  const highestDailySessions = useMemo(
    () => (report?.rows || []).reduce((max, row) => Math.max(max, Number(row.sessions || 0)), 0),
    [report?.rows]
  );

  const methodChartData = useMemo(
    () => ({
      labels: (report?.methodBreakdown || []).map((item) => formatLabel(item.label)),
      datasets: [
        {
          label: 'Sessions',
          data: (report?.methodBreakdown || []).map((item) => item.count),
          backgroundColor: ['rgba(37, 99, 235, 0.8)', 'rgba(13, 148, 136, 0.8)', 'rgba(245, 158, 11, 0.8)'],
          borderColor: ['rgb(37, 99, 235)', 'rgb(13, 148, 136)', 'rgb(245, 158, 11)'],
          borderWidth: 1,
        },
      ],
    }),
    [report?.methodBreakdown]
  );

  const sourceChartData = useMemo(
    () => ({
      labels: (report?.sourceBreakdown || []).map((item) => formatLabel(item.label)),
      datasets: [
        {
          label: 'Sessions',
          data: (report?.sourceBreakdown || []).map((item) => item.count),
          backgroundColor: ['rgba(124, 58, 237, 0.8)', 'rgba(219, 39, 119, 0.8)', 'rgba(8, 145, 178, 0.8)'],
          borderColor: ['rgb(124, 58, 237)', 'rgb(219, 39, 119)', 'rgb(8, 145, 178)'],
          borderWidth: 1,
        },
      ],
    }),
    [report?.sourceBreakdown]
  );

  return (
    <DashboardLayout currentPage="reports">
      <div className="mx-auto space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Logs and Reports</h1>
              <p className="mt-1 text-sm text-gray-600">
                Reference-inspired reporting view using the current company data model for sessions, users,
                and products over the last 30 days.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading || exporting !== ''}
                onClick={async () => {
                  setExporting('csv');
                  try {
                    await api.exportReports('csv');
                  } finally {
                    setExporting('');
                  }
                }}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exporting === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
              </button>
              <button
                type="button"
                disabled={loading || exporting !== ''}
                onClick={async () => {
                  setExporting('excel');
                  try {
                    await api.exportReports('excel');
                  } finally {
                    setExporting('');
                  }
                }}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {exporting === 'excel' ? 'Exporting Excel...' : 'Export Excel'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="text-sm text-gray-600">Total Sessions</div>
            <div className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? '-' : report?.totals.sessions || 0}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="text-sm text-gray-600">Total Users</div>
            <div className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? '-' : report?.totals.users || 0}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="text-sm text-gray-600">Total Products</div>
            <div className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? '-' : report?.totals.products || 0}
            </div>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="text-sm text-gray-600">Highest Daily Sessions</div>
            <div className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? '-' : highestDailySessions}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Session Logs</h2>
            <p className="text-sm text-gray-600">
              Daily sessions, users, and products from day -30 to today.
              {report?.range?.timezone ? ` Timezone: ${report.range.timezone}.` : ''}
            </p>
          </div>

          {loading ? (
            <div className="text-sm text-gray-500">Loading reports...</div>
          ) : error ? (
            <div className="text-sm text-red-600">{error}</div>
          ) : !report?.rows.length ? (
            <div className="text-sm text-gray-500">No report rows available.</div>
          ) : (
            <div className="h-[360px]">
              <Line
                data={timelineChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'top' as const } },
                  scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
                }}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Access Methods</h2>
              <p className="text-sm text-gray-600">Login sessions grouped by authentication method.</p>
            </div>
            {loading ? (
              <div className="text-sm text-gray-500">Loading reports...</div>
            ) : error ? (
              <div className="text-sm text-red-600">{error}</div>
            ) : !(report?.methodBreakdown.length) ? (
              <div className="text-sm text-gray-500">No method data found.</div>
            ) : (
              <div className="h-[320px]">
                <Bar data={methodChartData} options={breakdownChartOptions} />
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Access Sources</h2>
              <p className="text-sm text-gray-600">Login sessions grouped by source channel.</p>
            </div>
            {loading ? (
              <div className="text-sm text-gray-500">Loading reports...</div>
            ) : error ? (
              <div className="text-sm text-red-600">{error}</div>
            ) : !(report?.sourceBreakdown.length) ? (
              <div className="text-sm text-gray-500">No source data found.</div>
            ) : (
              <div className="h-[320px]">
                <Bar data={sourceChartData} options={breakdownChartOptions} />
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
