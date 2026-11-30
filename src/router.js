// Which of the app's pages an address shows. Other addresses are left to the browser.
export function findPage(pages, pathname) {
  const clean = pathname.replace(/(?:index)?\.html$/, '').replace(/(.)\/$/, '$1') || '/';
  const page = pages.find((other) => other.path === clean);
  // Another address for a page shows that page, and names it as the canonical one.
  return page?.canonical ? { ...pages.find((other) => other.path === page.canonical), path: page.path, canonical: page.canonical } : page;
}

// The address that stands for a mode: its page without presets, or else the calculator's own.
export function modePath(pages, calculator, mode) {
  const page = pages.find((other) => other.calculator === calculator && other.mode === mode && !other.presets);
  return page?.path ?? `/${calculator}`;
}

export const SITE = 'https://add.run';
// The title in the browser tab and in search results. The heading on the page stays short.
export const headTitle = (page) => page.headTitle ?? (page.home ? page.title : `${page.title} - add.run`);
// The one address search engines should keep for what a page shows.
export const canonicalUrl = (page) => SITE + (page.canonical ?? page.path);

// A link may pick a mode, and the button to highlight. It never carries what was typed.
export function opened(page, search) {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const operation = params.get('op');
  if (!mode && !operation) return page;
  return { ...page, mode: mode ?? page.mode, presets: operation ? { ...page.presets, operation } : page.presets };
}

// The link a click should follow without reloading, if any.
export function inAppLink(event, pages, origin) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const link = event.target.closest?.('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return null;
  const url = new URL(link.href, origin);
  return url.origin === origin && findPage(pages, url.pathname) ? url : null;
}
