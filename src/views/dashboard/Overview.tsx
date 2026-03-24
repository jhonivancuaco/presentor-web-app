'use client';

import { useEffect, useState } from 'react';
import { Users, Package, TrendingUp, Calendar } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../lib/api';

interface Stats {
  totalUsers: number;
  totalProducts: number;
  recentActivity: number;
  recentActivities: Array<{
    id: string;
    title: string;
    description: string;
    created_at: string;
    kind: 'session' | 'user' | 'product';
  }>;
}

function formatRelativeTime(value: string) {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) {
    return '';
  }

  const diffMinutes = Math.max(1, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  return `${Math.floor(diffHours / 24)}d ago`;
}

export function Overview() {
  const { company } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalProducts: 0,
    recentActivity: 0,
    recentActivities: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      if (!company) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const response = await api.getDashboardStats();
        setStats(response);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [company?.id]);

  const themeColor = company?.theme_color || '#007bff';

  return (
    <DashboardLayout currentPage="overview">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Dashboard Overview</h1>
          <p className="text-gray-600">Welcome back! Here's what's happening with your business.</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white p-6 rounded-xl shadow-sm animate-pulse">
                <div className="h-12 w-12 bg-gray-200 rounded-lg mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded w-1/3"></div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: `${themeColor}20` }}
                >
                  <Users className="h-6 w-6" style={{ color: themeColor }} />
                </div>
                <div className="text-sm font-medium text-gray-600 mb-1">Total Users</div>
                <div className="text-3xl font-bold text-gray-900">{stats.totalUsers}</div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: `${themeColor}20` }}
                >
                  <Package className="h-6 w-6" style={{ color: themeColor }} />
                </div>
                <div className="text-sm font-medium text-gray-600 mb-1">Total Products</div>
                <div className="text-3xl font-bold text-gray-900">{stats.totalProducts}</div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: `${themeColor}20` }}
                >
                  <TrendingUp className="h-6 w-6" style={{ color: themeColor }} />
                </div>
                <div className="text-sm font-medium text-gray-600 mb-1">Activity Score</div>
                <div className="text-3xl font-bold text-gray-900">{stats.recentActivity}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Quick Actions</h2>
                <div className="space-y-3">
                  <a
                    href="/dashboard/products"
                    className="block p-4 border-2 border-gray-200 rounded-lg hover:border-opacity-50 transition-colors"
                    style={{ borderColor: `${themeColor}40` }}
                  >
                    <div className="font-semibold text-gray-900 mb-1">Manage Products</div>
                    <div className="text-sm text-gray-600">Add, edit, or remove products from your catalog</div>
                  </a>
                  <a
                    href="/dashboard/users"
                    className="block p-4 border-2 border-gray-200 rounded-lg hover:border-opacity-50 transition-colors"
                    style={{ borderColor: `${themeColor}40` }}
                  >
                    <div className="font-semibold text-gray-900 mb-1">Manage Team</div>
                    <div className="text-sm text-gray-600">Invite new staff members and manage roles</div>
                  </a>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm">
                <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center space-x-2">
                  <Calendar className="h-5 w-5" />
                  <span>Recent Activity</span>
                </h2>
                <div className="space-y-4">
                  {stats.recentActivities.length === 0 ? (
                    <div className="text-center text-gray-500 text-sm py-4">
                      No recent activity to display
                    </div>
                  ) : (
                    stats.recentActivities.map((activity, index) => (
                      <div
                        key={activity.id}
                        className={`flex items-start space-x-3 pb-4 ${
                          index !== stats.recentActivities.length - 1 ? 'border-b border-gray-100' : ''
                        }`}
                      >
                        <div className="w-2 h-2 rounded-full mt-2" style={{ backgroundColor: themeColor }}></div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-sm font-medium text-gray-900">{activity.title}</div>
                            <div className="text-xs text-gray-400 whitespace-nowrap">
                              {formatRelativeTime(activity.created_at)}
                            </div>
                          </div>
                          <div className="text-xs text-gray-500 mt-1">{activity.description}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
