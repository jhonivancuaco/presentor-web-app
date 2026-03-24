'use client';

import { useEffect, useMemo, useState } from 'react';
import { History, Search, Shield, UserRound } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { api } from '../../lib/api';
import type { LoginSession } from '../../lib/types';

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return date.toLocaleString();
}

export function LoginsPage() {
  const [logs, setLogs] = useState<LoginSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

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

  const filteredLogs = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) {
      return logs;
    }

    return logs.filter((log) =>
      [
        log.user_name,
        log.user_email,
        log.username,
        log.role,
        log.method,
        log.source,
        log.company_name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    );
  }, [logs, query]);

  return (
    <DashboardLayout currentPage="logins">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Logins</h1>
            <p className="text-gray-600">Track dashboard access sessions for the current company.</p>
          </div>

          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by user, email, role, method..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 mb-8">
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50">
              <History className="h-6 w-6 text-blue-600" />
            </div>
            <div className="text-sm font-medium text-gray-600">Total Sessions</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">{logs.length}</div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-50">
              <UserRound className="h-6 w-6 text-emerald-600" />
            </div>
            <div className="text-sm font-medium text-gray-600">Unique Users</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">
              {new Set(logs.map((log) => log.user_id)).size}
            </div>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-amber-50">
              <Shield className="h-6 w-6 text-amber-600" />
            </div>
            <div className="text-sm font-medium text-gray-600">Admin Sessions</div>
            <div className="mt-1 text-3xl font-bold text-gray-900">
              {logs.filter((log) => log.role === 'admin').length}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl bg-white shadow-sm">
          {loading ? (
            <div className="p-6 text-sm text-gray-500">Loading login sessions...</div>
          ) : error ? (
            <div className="p-6 text-sm text-red-600">{error}</div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-6 text-sm text-gray-500">No login sessions found for this company yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Time</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Username</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Access</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Method</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {filteredLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-700">{formatDateTime(log.created_at)}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">{log.user_name}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-700">{log.username || '-'}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-700">{log.user_email}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm capitalize text-gray-700">{log.role}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm capitalize text-gray-700">
                        {String(log.method).replace(/-/g, ' ')}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm capitalize text-gray-700">{log.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
