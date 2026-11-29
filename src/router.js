// Which of the app's pages an address shows. Other addresses are left to the browser.
export function findPage(pages, pathname) {
  const clean = pathname.replace(/(?:index)?\.html$/, '').replace(/(.)\/$/, '$1') || '/';
  return pages.find((page) => page.path === clean);
}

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
