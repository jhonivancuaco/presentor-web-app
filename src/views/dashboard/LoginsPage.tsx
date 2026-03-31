'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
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
import type { LoginSession } from '../../lib/types';

const LOGS_PER_PAGE = 10;
const ANALYTICS_LOOKBACK_DAYS = 16;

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

interface LoginSessionGroup {
  id: string;
  session_id: string;
  started_at: string;
  ended_at: string;
  user_id: string;
  user_name: string;
  user_email: string;
  username?: string | null;
  role: string;
  method: string;
  source: string;
  company_name: string;
  event_count: number;
  items: LoginSession[];
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return date.toLocaleString();
}

function getDurationText(startValue: string, endValue: string) {
  const start = new Date(startValue).getTime();
  const end = new Date(endValue).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return '-';
  }

  const totalSeconds = Math.round((end - start) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const minuteLabel = minutes === 1 ? 'minute' : 'minutes';
  const secondLabel = seconds === 1 ? 'second' : 'seconds';
  return `${minutes} ${minuteLabel} and ${seconds} ${secondLabel}`;
}

function toActivityTitle(log: LoginSession) {
  return String(log.method || 'login')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function formatDayKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDayLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatLabel(value: string) {
  return String(value || 'unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function groupLogsIntoSessions(logs: LoginSession[]) {
  const grouped = new Map<string, LoginSessionGroup>();

  logs.forEach((log) => {
    const key = String(log.session_id || log.id).trim();
    if (!key) {
      return;
    }

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        id: key,
        session_id: key,
        started_at: log.created_at,
        ended_at: log.created_at,
        user_id: log.user_id,
        user_name: log.user_name,
        user_email: log.user_email,
        username: log.username,
        role: log.role,
        method: log.method,
        source: log.source,
        company_name: log.company_name,
        event_count: 1,
        items: [log],
      });
      return;
    }

    existing.items.push(log);
    existing.event_count = existing.items.length;

    if (new Date(log.created_at).getTime() < new Date(existing.started_at).getTime()) {
      existing.started_at = log.created_at;
    }

    if (new Date(log.created_at).getTime() > new Date(existing.ended_at).getTime()) {
      existing.ended_at = log.created_at;
      existing.method = log.method;
      existing.source = log.source;
      existing.role = log.role;
    }
  });

  return Array.from(grouped.values())
    .map((group) => ({
      ...group,
      items: [...group.items].sort(
        (left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
      ),
    }))
    .sort((left, right) => new Date(right.ended_at).getTime() - new Date(left.ended_at).getTime());
}

export function LoginsPage() {
  const [logs, setLogs] = useState<LoginSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [openSessionId, setOpenSessionId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUserKey, setSelectedUserKey] = useState('');
  const [exporting, setExporting] = useState<'csv' | 'excel' | ''>('');

  useEffect(() => {
    const loadLogs = async () => {
      setLoading(true);
      setError('');

      try {
        const items = await api.listLoginSessions();
        setLogs(items);
      } catch (loadError) {
        setError((loadError as Error).message);
      } finally {
        setLoading(false);
      }
    };

    loadLogs();
  }, []);

  const groupedLogs = useMemo(() => groupLogsIntoSessions(logs), [logs]);

  const filteredLogs = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      return groupedLogs;
    }

    return groupedLogs.filter((log) =>
      [
        log.user_name,
        log.user_email,
        log.username,
        log.role,
        log.method,
        log.source,
        log.company_name,
        log.session_id,
        ...log.items.map((item) => `${item.method} ${item.source}`),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [groupedLogs, query]);

  const userOptions = useMemo(() => {
    const options = new Map<string, string>();

    groupedLogs.forEach((log) => {
      const key = String(log.user_id || log.username || log.user_email || '').trim();
      if (!key) {
        return;
      }

      const identifier = String(log.username || log.user_email || '').trim();
      const name = String(log.user_name || '').trim();
      const label =
        name && identifier && name.toLowerCase() !== identifier.toLowerCase()
          ? `${name} (${identifier})`
          : name || identifier || key;

      if (!options.has(key)) {
        options.set(key, label);
      }
    });

    return Array.from(options.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }, [groupedLogs]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PER_PAGE));

  useEffect(() => {
    setCurrentPage(1);
    setOpenSessionId(null);
  }, [query]);

  useEffect(() => {
    if (!selectedUserKey) {
      return;
    }

    const exists = userOptions.some((option) => option.value === selectedUserKey);
    if (!exists) {
      setSelectedUserKey('');
    }
  }, [selectedUserKey, userOptions]);

  useEffect(() => {
    setCurrentPage((previous) => {
      if (previous < 1) return 1;
      if (previous > totalPages) return totalPages;
      return previous;
    });
  }, [totalPages]);

  const paginatedLogs = useMemo(() => {
    const startIndex = (currentPage - 1) * LOGS_PER_PAGE;
    return filteredLogs.slice(startIndex, startIndex + LOGS_PER_PAGE);
  }, [currentPage, filteredLogs]);

  const pageStart = filteredLogs.length === 0 ? 0 : (currentPage - 1) * LOGS_PER_PAGE + 1;
  const pageEnd = filteredLogs.length === 0 ? 0 : Math.min(currentPage * LOGS_PER_PAGE, filteredLogs.length);

  const graphLogs = useMemo(() => {
    if (!selectedUserKey) {
      return groupedLogs;
    }

    return groupedLogs.filter((log) => String(log.user_id || log.username || log.user_email || '').trim() === selectedUserKey);
  }, [groupedLogs, selectedUserKey]);

  const selectedUserLabel = useMemo(() => {
    if (!selectedUserKey) {
      return 'All Users';
    }

    return userOptions.find((option) => option.value === selectedUserKey)?.label || 'Selected User';
  }, [selectedUserKey, userOptions]);

  const analytics = useMemo(() => {
    const endDate = new Date();
    endDate.setHours(0, 0, 0, 0);

    const startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - (ANALYTICS_LOOKBACK_DAYS - 1));

    const dayRows: Array<{ day: string; sessions: number; events: number }> = [];
    const dayMap = new Map<string, { day: string; sessions: number; events: number }>();
    const methodMap = new Map<string, number>();
    const sourceMap = new Map<string, number>();

    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      const day = formatDayKey(cursor);
      const row = { day, sessions: 0, events: 0 };
      dayRows.push(row);
      dayMap.set(day, row);
      cursor.setDate(cursor.getDate() + 1);
    }

    graphLogs.forEach((log) => {
      const createdAt = new Date(log.started_at);
      const dayKey = formatDayKey(createdAt);
      const row = dayMap.get(dayKey);
      if (row) {
        row.sessions += 1;
        row.events += log.event_count;
      }

      const methodKey = String(log.method || 'unknown').trim() || 'unknown';
      methodMap.set(methodKey, (methodMap.get(methodKey) || 0) + 1);

      const sourceKey = String(log.source || 'unknown').trim() || 'unknown';
      sourceMap.set(sourceKey, (sourceMap.get(sourceKey) || 0) + 1);
    });

    const toBreakdown = (map: Map<string, number>) =>
      Array.from(map.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));

    return {
      timeline: dayRows,
      methods: toBreakdown(methodMap),
      sources: toBreakdown(sourceMap),
    };
  }, [graphLogs]);

  const timelineChartData = useMemo(
    () => ({
      labels: analytics.timeline.map((row) => formatDayLabel(row.day)),
      datasets: [
        {
          label: 'Sessions',
          data: analytics.timeline.map((row) => row.sessions),
          borderColor: 'rgb(37, 99, 235)',
          backgroundColor: 'rgba(37, 99, 235, 0.10)',
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        },
        {
          label: 'Events',
          data: analytics.timeline.map((row) => row.events),
          borderColor: 'rgb(219, 39, 119)',
          backgroundColor: 'rgba(219, 39, 119, 0.08)',
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: 2,
        },
      ],
    }),
    [analytics.timeline]
  );

  const methodChartData = useMemo(
    () => ({
      labels: analytics.methods.map((item) => formatLabel(item.label)),
      datasets: [
        {
          label: 'Sessions',
          data: analytics.methods.map((item) => item.count),
          backgroundColor: ['rgba(37, 99, 235, 0.8)', 'rgba(13, 148, 136, 0.8)', 'rgba(245, 158, 11, 0.8)'],
          borderColor: ['rgb(37, 99, 235)', 'rgb(13, 148, 136)', 'rgb(245, 158, 11)'],
          borderWidth: 1,
        },
      ],
    }),
    [analytics.methods]
  );

  const sourceChartData = useMemo(
    () => ({
      labels: analytics.sources.map((item) => formatLabel(item.label)),
      datasets: [
        {
          label: 'Sessions',
          data: analytics.sources.map((item) => item.count),
          backgroundColor: ['rgba(124, 58, 237, 0.8)', 'rgba(219, 39, 119, 0.8)', 'rgba(8, 145, 178, 0.8)'],
          borderColor: ['rgb(124, 58, 237)', 'rgb(219, 39, 119)', 'rgb(8, 145, 178)'],
          borderWidth: 1,
        },
      ],
    }),
    [analytics.sources]
  );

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

  const paginationItems = useMemo(() => {
    if (totalPages <= 1) {
      return [];
    }

    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    return Array.from(pages)
      .filter((page) => page >= 1 && page <= totalPages)
      .sort((left, right) => left - right);
  }, [currentPage, totalPages]);

  return (
    <DashboardLayout currentPage="logins">
      <div className="mx-auto space-y-6">
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Activity Logs</h1>
              <p className="text-sm text-gray-600">
                One row per session. Open Activity to view the available login timeline.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:min-w-[22rem]">
              <div className="flex flex-wrap gap-2 sm:justify-end">
                <button
                  type="button"
                  disabled={loading || exporting !== ''}
                  onClick={async () => {
                    setExporting('csv');
                    try {
                      await api.exportLoginEvents('csv');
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
                      await api.exportLoginEvents('excel');
                    } finally {
                      setExporting('');
                    }
                  }}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {exporting === 'excel' ? 'Exporting Excel...' : 'Export Excel'}
                </button>
              </div>

              <div>
                <label htmlFor="activity-search" className="mb-1 block text-xs font-medium text-gray-600">
                  Search
                </label>
                <input
                  id="activity-search"
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by user, session, action..."
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          </div>

          <div className="mb-4 text-xs text-gray-500">
            Showing <span className="font-semibold text-gray-700">{pageStart}</span>-
            <span className="font-semibold text-gray-700">{pageEnd}</span> of{' '}
            <span className="font-semibold text-gray-700">{filteredLogs.length}</span> sessions
            {' '} (Page {currentPage} of {totalPages})
          </div>

          {loading ? (
            <div className="text-sm text-gray-500">Loading activity logs...</div>
          ) : error ? (
            <div className="text-sm text-red-600">{error}</div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-sm text-gray-500">No activity logs available.</div>
          ) : (
            <>
              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full table-fixed text-sm text-gray-700">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Start Time</th>
                      <th className="px-4 py-3 text-left font-semibold">End Time</th>
                      <th className="px-4 py-3 text-left font-semibold">User</th>
                      <th className="px-4 py-3 text-left font-semibold">Identifier</th>
                      <th className="px-4 py-3 text-left font-semibold">Method</th>
                      <th className="px-4 py-3 text-left font-semibold">Source</th>
                      <th className="px-4 py-3 text-left font-semibold">Count</th>
                      <th className="px-4 py-3 text-left font-semibold">Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedLogs.map((log) => {
                      const isOpen = openSessionId === log.id;
                      return (
                        <Fragment key={log.id}>
                          <tr className="border-t border-gray-100 align-top">
                            <td className="px-4 py-3">{formatDateTime(log.started_at)}</td>
                            <td className="px-4 py-3">{formatDateTime(log.ended_at)}</td>
                            <td className="px-4 py-3">{log.user_name || '-'}</td>
                            <td className="truncate px-4 py-3">{log.username || log.user_email || '-'}</td>
                            <td className="px-4 py-3 capitalize">{String(log.method || '-').replace(/-/g, ' ')}</td>
                            <td className="px-4 py-3 capitalize">{log.source || '-'}</td>
                            <td className="px-4 py-3 font-semibold text-gray-800">{log.event_count}</td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setOpenSessionId((current) => (current === log.id ? null : log.id))}
                                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                              >
                                {isOpen ? 'Hide Activity' : 'View Activity'}
                              </button>
                            </td>
                          </tr>

                          {isOpen && (
                            <tr className="border-t border-gray-100">
                              <td colSpan={8} className="bg-gray-50 px-4 py-4">
                                <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                                  <div className="rounded-lg border border-gray-200 bg-white">
                                    <div className="border-b border-gray-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
                                      Activity Timeline
                                    </div>
                                    <div className="max-h-72 overflow-auto px-3 py-2">
                                      <div className="space-y-2">
                                        {log.items.map((item) => (
                                          <div
                                            key={item.id}
                                            className="rounded border border-gray-100 bg-gray-50 px-3 py-2"
                                          >
                                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                              <div className="text-sm font-medium text-gray-800">
                                                {toActivityTitle(item)}
                                              </div>
                                              <div className="text-xs text-gray-500">
                                                {formatDateTime(item.created_at)}
                                              </div>
                                            </div>
                                            <div className="mt-1 text-xs text-gray-600">
                                              {item.company_name} via {String(item.source || 'dashboard').replace(/-/g, ' ')}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="rounded-lg border border-gray-200 bg-white p-3 text-xs">
                                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
                                      Session Summary
                                    </div>
                                    <div className="space-y-2 text-gray-700">
                                      <div>
                                        <span className="font-semibold text-gray-900">Start:</span>{' '}
                                        {formatDateTime(log.started_at)}
                                      </div>
                                      <div>
                                        <span className="font-semibold text-gray-900">End:</span>{' '}
                                        {formatDateTime(log.ended_at)}
                                      </div>
                                      <div>
                                        <span className="font-semibold text-gray-900">Duration:</span>{' '}
                                        {getDurationText(log.started_at, log.ended_at)}
                                      </div>
                                      <div>
                                        <span className="font-semibold text-gray-900">Method:</span>{' '}
                                        <span className="capitalize">{String(log.method || '-').replace(/-/g, ' ')}</span>
                                      </div>
                                      <div>
                                        <span className="font-semibold text-gray-900">Source:</span>{' '}
                                        <span className="capitalize">{log.source || '-'}</span>
                                      </div>
                                      <div>
                                        <span className="font-semibold text-gray-900">Event Count:</span> {log.event_count}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-gray-500">
                    Page <span className="font-semibold text-gray-700">{currentPage}</span> of{' '}
                    <span className="font-semibold text-gray-700">{totalPages}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((previous) => Math.max(1, previous - 1))}
                      disabled={currentPage <= 1}
                      className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>
                    {paginationItems.map((page, index) => {
                      const previousPage = paginationItems[index - 1];
                      const showGap = Number.isFinite(previousPage) && page - previousPage > 1;
                      return (
                        <Fragment key={`page-${page}`}>
                          {showGap ? <span className="px-1 text-xs text-gray-400">...</span> : null}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                              page === currentPage
                                ? 'border-blue-300 bg-blue-50 text-blue-700'
                                : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {page}
                          </button>
                        </Fragment>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setCurrentPage((previous) => Math.min(totalPages, previous + 1))}
                      disabled={currentPage >= totalPages}
                      className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Session Trend</h2>
            <p className="text-sm text-gray-600">
              Session analytics for {selectedUserLabel} over the last {ANALYTICS_LOOKBACK_DAYS} days.
            </p>
          </div>
          <div className="mb-5 w-full sm:max-w-md">
            <label htmlFor="logins-graph-user-filter" className="mb-1 block text-sm font-medium text-gray-700">
              Filter graph by user
            </label>
            <select
              id="logins-graph-user-filter"
              value={selectedUserKey}
              onChange={(event) => setSelectedUserKey(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All users</option>
              {userOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {loading ? (
            <div className="text-sm text-gray-500">Loading activity analytics...</div>
          ) : graphLogs.length === 0 ? (
            <div className="text-sm text-gray-500">No session data available for charts.</div>
          ) : (
            <div className="h-[320px]">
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
              <p className="text-sm text-gray-600">Session count grouped by login method.</p>
            </div>
            {loading ? (
              <div className="text-sm text-gray-500">Loading activity analytics...</div>
            ) : !analytics.methods.length ? (
              <div className="text-sm text-gray-500">No method data available.</div>
            ) : (
              <div className="h-[280px]">
                <Bar data={methodChartData} options={breakdownChartOptions} />
              </div>
            )}
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Access Sources</h2>
              <p className="text-sm text-gray-600">Session count grouped by source channel.</p>
            </div>
            {loading ? (
              <div className="text-sm text-gray-500">Loading activity analytics...</div>
            ) : !analytics.sources.length ? (
              <div className="text-sm text-gray-500">No source data available.</div>
            ) : (
              <div className="h-[280px]">
                <Bar data={sourceChartData} options={breakdownChartOptions} />
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
