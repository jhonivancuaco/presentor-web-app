'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../src/contexts/AuthContext';
import { canManageCompany, canManageUsers } from '../../src/lib/roles';
import { updateDocumentIcons } from '../../src/lib/favicon';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, company, loading, requiresCompanySelection } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const originalHeadRef = useRef<{
    title: string;
    icons: Array<{ rel: string; href: string }>;
  } | null>(null);

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      router.replace('/login');
      return;
    }

    if (requiresCompanySelection) {
      router.replace('/login');
      return;
    }

    if (
      (pathname === '/dashboard/users' || pathname === '/dashboard/logins' || pathname === '/dashboard/reports') &&
      !canManageUsers(profile?.role)
    ) {
      router.replace('/dashboard');
      return;
    }

    if (pathname === '/dashboard/settings' && !canManageCompany(profile?.role)) {
      router.replace('/dashboard');
    }
  }, [loading, pathname, profile?.role, requiresCompanySelection, router, user]);

  useLayoutEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    if (!originalHeadRef.current) {
      const iconElements = [
        "link[rel='icon']",
        "link[rel='shortcut icon']",
        "link[rel='apple-touch-icon']",
      ]
        .map((selector) => document.querySelector<HTMLLinkElement>(selector))
        .filter((element): element is HTMLLinkElement => Boolean(element));

      originalHeadRef.current = {
        title: document.title,
        icons: iconElements.map((element) => ({
          rel: element.rel,
          href: element.href,
        })),
      };
    }

    const nextTitle = loading ? 'Loading...' : company?.name || 'Presentor';
    const nextIcon = loading ? '/favicon.ico' : company?.logo_url || '/favicon.ico';
    const iconVersion = loading ? 'loading' : company?.updated_at || company?.logo_url || 'default';

    document.title = nextTitle;
    updateDocumentIcons(nextIcon, iconVersion);
  }, [company?.logo_url, company?.name, company?.updated_at, loading, pathname]);

  useEffect(() => {
    return () => {
      if (typeof document === 'undefined' || !originalHeadRef.current) {
        return;
      }

      document.title = originalHeadRef.current.title;
      originalHeadRef.current.icons.forEach(({ rel, href }) => {
        const currentIcon = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
        if (currentIcon) {
          currentIcon.href = href;
        }
      });
    };
  }, []);

  if (loading || !user) {
    return null;
  }

  return <>{children}</>;
}
