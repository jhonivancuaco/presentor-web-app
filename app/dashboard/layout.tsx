'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../src/contexts/AuthContext';
import { canManageCompany, canManageUsers } from '../../src/lib/roles';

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

    if ((pathname === '/dashboard/users' || pathname === '/dashboard/logins') && !canManageUsers(profile?.role)) {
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

    const iconSelectors = [
      "link[rel='icon']",
      "link[rel='shortcut icon']",
      "link[rel='apple-touch-icon']",
    ] as const;

    if (!originalHeadRef.current) {
      const iconElements = iconSelectors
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

    document.title = nextTitle;

    iconSelectors.forEach((selector, index) => {
      const rel = selector.match(/rel='([^']+)'/)?.[1] || 'icon';
      let element = document.querySelector<HTMLLinkElement>(selector);

      if (!element) {
        element = document.createElement('link');
        element.rel = rel;
        document.head.appendChild(element);
      }

      element.href = nextIcon;
      if (index === 0) {
        element.type = 'image/x-icon';
      }
    });
  }, [company?.logo_url, company?.name, loading, pathname]);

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
