'use client';

import { useLayoutEffect } from 'react';

export function DashboardLoadingScreen() {
  useLayoutEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    document.title = 'Loading...';

    const iconSelectors = [
      "link[rel='icon']",
      "link[rel='shortcut icon']",
      "link[rel='apple-touch-icon']",
    ] as const;

    iconSelectors.forEach((selector, index) => {
      const rel = selector.match(/rel='([^']+)'/)?.[1] || 'icon';
      let element = document.querySelector<HTMLLinkElement>(selector);

      if (!element) {
        element = document.createElement('link');
        element.rel = rel;
        document.head.appendChild(element);
      }

      element.href = '/favicon.ico';
      if (index === 0) {
        element.type = 'image/x-icon';
      }
    });
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
        <p className="mt-4 text-gray-600">Loading...</p>
      </div>
    </div>
  );
}
