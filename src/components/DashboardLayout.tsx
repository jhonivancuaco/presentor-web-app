'use client';

import { ReactNode, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  Building2,
  History,
  LogOut,
  Menu,
  X,
  Presentation
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { canManageCompany, canManageUsers } from '../lib/roles';
import { api } from '../lib/api';

interface DashboardLayoutProps {
  children: ReactNode;
  currentPage: string;
}

interface NavItem {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  path: string;
  requiresUsersAccess?: boolean;
  requiresCompanyAccess?: boolean;
}

const navItems: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'users', label: 'Users', icon: Users, path: '/dashboard/users', requiresUsersAccess: true },
  { id: 'logins', label: 'Logins', icon: History, path: '/dashboard/logins', requiresUsersAccess: true },
  { id: 'products', label: 'Products', icon: Package, path: '/dashboard/products' },
  { id: 'settings', label: 'Company Settings', icon: Building2, path: '/dashboard/settings', requiresCompanyAccess: true },
];

export function DashboardLayout({ children, currentPage }: DashboardLayoutProps) {
  const { profile, company, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname?.startsWith('/dashboard')) {
      return;
    }

    api.setLastDashboardPath(pathname, company?.id || profile?.company_id || null);
  }, [company?.id, pathname, profile?.company_id]);

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const filteredNavItems = navItems.filter((item) => {
    if (item.requiresCompanyAccess) {
      return canManageCompany(profile?.role);
    }
    if (item.requiresUsersAccess) {
      return canManageUsers(profile?.role);
    }
    return true;
  });

  const themeColor = company?.theme_color || '#007bff';

  return (
    <div className="min-h-screen bg-gray-50">
      <div
        className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-gray-200 z-30"
        style={{ borderBottomColor: `${themeColor}20` }}
      >
        <div className="h-full px-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100"
            >
              {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
            <div className="flex items-center space-x-2">
              {company?.logo_url ? (
                <img src={company.logo_url} alt={company.name} className="h-8 w-8 rounded" />
              ) : (
                <Presentation className="h-8 w-8" style={{ color: themeColor }} />
              )}
              <span className="text-xl font-bold text-gray-900">{company?.name || 'Presentor'}</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-gray-900">
                {profile?.name}
              </div>
              <div className="text-xs text-gray-500 capitalize">{profile?.role}</div>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Sign out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <div
        className={`fixed top-16 left-0 bottom-0 w-64 bg-white border-r border-gray-200 transform transition-transform duration-200 ease-in-out z-20 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <nav className="p-4 space-y-1">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <a
                key={item.id}
                href={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
                  isActive
                    ? 'text-white font-medium'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                style={isActive ? { backgroundColor: themeColor } : {}}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-10 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="lg:ml-64 pt-16">
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
