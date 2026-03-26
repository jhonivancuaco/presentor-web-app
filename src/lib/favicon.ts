'use client';

function getIconType(href: string) {
  const normalizedHref = href.toLowerCase();

  if (normalizedHref.endsWith('.png')) return 'image/png';
  if (normalizedHref.endsWith('.svg')) return 'image/svg+xml';
  if (normalizedHref.endsWith('.jpg') || normalizedHref.endsWith('.jpeg')) return 'image/jpeg';
  if (normalizedHref.endsWith('.webp')) return 'image/webp';
  if (normalizedHref.endsWith('.gif')) return 'image/gif';
  if (normalizedHref.endsWith('.ico')) return 'image/x-icon';

  return '';
}

function toAbsoluteHref(href: string) {
  if (typeof window === 'undefined') {
    return href;
  }

  return new URL(href, window.location.origin).toString();
}

function withCacheBuster(href: string, version?: string) {
  if (!version) {
    return href;
  }

  const absoluteHref = toAbsoluteHref(href);
  const url = new URL(absoluteHref);
  url.searchParams.set('v', version);
  return url.toString();
}

export function updateDocumentIcons(href: string, version?: string) {
  if (typeof document === 'undefined') {
    return;
  }

  const finalHref = withCacheBuster(href, version);
  const absoluteHref = toAbsoluteHref(finalHref);
  const type = getIconType(absoluteHref);
  const isIco = type === 'image/x-icon';

  document
    .querySelectorAll<HTMLLinkElement>("link[rel='icon'], link[rel='shortcut icon'], link[rel='apple-touch-icon']")
    .forEach((element) => element.remove());

  const definitions: Array<{ rel: string; sizes?: string }> = [
    { rel: 'icon', sizes: '32x32' },
    { rel: 'icon', sizes: '192x192' },
    { rel: 'apple-touch-icon', sizes: '180x180' },
  ];

  if (isIco) {
    definitions.unshift({ rel: 'shortcut icon', sizes: undefined });
  }

  definitions.forEach(({ rel, sizes }) => {
    const element = document.createElement('link');
    element.rel = rel;
    element.href = absoluteHref;
    if (type) {
      element.type = type;
    }
    if (sizes) {
      element.setAttribute('sizes', sizes);
    }
    document.head.appendChild(element);
  });
}
