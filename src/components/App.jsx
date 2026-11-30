import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import routes from '../routes.yml';
import { canonicalUrl, findPage, inAppLink, modePath, opened } from '../router.js';
import { calculators } from '../lib/calculators/index.js';
import { Calculator } from './Calculator.jsx';
import { Home } from './Home.jsx';
import { Snackbar } from './Snackbar.jsx';
import { ShareDialog } from './ShareDialog.jsx';
import { SharedResult } from './SharedResult.jsx';
import { Spotlight } from './Spotlight.jsx';
import { TipCup } from './TipJar.jsx';
import { homeIntro } from '../lib/about.js';
import { Sidebar } from '../lib/sidebar.js';
import { SiteShare } from './SiteShare.jsx';
import { SearchButton } from './Bar.jsx';
import { readShared } from '../share.js';

const here = () => ({ pathname: location.pathname, search: location.search });
// Every tool the spotlight can open.
const TOOLS = routes.sections.flatMap((section) => section.tiles.map((tile) => ({ ...tile, section: section.title })));

export function App() {
  const [address, setAddress] = useState(here);
  const [update, setUpdate] = useState(null);
  const page = findPage(routes.pages, address.pathname) ?? routes.pages[0];
  const [shared, setShared] = useState(null);
  // Counts navigations. A calculator starts afresh for each, but not when only its mode changes.
  const [visit, setVisit] = useState(0);

  // A shared result is shown, then taken out of the address bar and the history.
  useEffect(() => {
    const take = () => {
      const found = readShared(location.hash);
      if (!found) return;
      setShared(found);
      history.replaceState(null, '', location.pathname + location.search);
    };
    take();
    window.addEventListener('hashchange', take);
    return () => window.removeEventListener('hashchange', take);
  }, []);

  const go = (url) => {
    history.pushState(null, '', url.pathname + url.search);
    setShared(null);
    setAddress(here());
    setVisit((count) => count + 1);
  };
  // The address follows the mode, so a bookmark or a copied link opens what is on screen.
  const follow = (mode) => {
    const path = modePath(routes.pages, page.calculator, mode);
    history.replaceState(null, '', path);
    setAddress(here());
  };
  const navigate = (href) => {
    const url = new URL(href, location.origin);
    if (url.origin !== location.origin) window.open(url, '_blank', 'noopener,noreferrer');
    else if (findPage(routes.pages, url.pathname)) go(url);
    else location.assign(url);
  };

  useEffect(() => {
    // A new version waits for the user, so a reload never throws away what they typed.
    const reload = registerSW({ onNeedRefresh: () => setUpdate(() => () => reload(true)) });
    const clicked = (event) => {
      const url = inAppLink(event, routes.pages, location.origin);
      if (!url) return;
      event.preventDefault();
      go(url);
    };
    const back = () => {
      setAddress(here());
      setVisit((count) => count + 1);
    };
    document.addEventListener('click', clicked);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('click', clicked);
      window.removeEventListener('popstate', back);
    };
  }, []);

  useEffect(() => {
    document.title = page.home ? page.title : `${page.title} - add.run`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonicalUrl(page));
  }, [page.path]);

  const query = new URLSearchParams(address.search).get('q');
  return (
    <>
      {/* Wide screens only; the home page already lists every tool. */}
      {!page.home && <Sidebar sections={routes.sections} current={page.canonical ?? page.path} />}
      {page.calculator ? (
        <>
          {shared && <SharedResult result={shared} onClose={() => setShared(null)} />}
          <Calculator key={visit} calculator={calculators[page.calculator]} page={opened(page, address.search)} query={query} onMode={follow} />
        </>
      ) : (
        <>
          <div class="scroll">
            <main class="index">
              {homeIntro(page)}
              {shared && <SharedResult result={shared} onClose={() => setShared(null)} />}
              <Home sections={routes.sections} />
            </main>
          </div>
          <nav class="bar" aria-label="Controls">
            <span class="copyright">© {new Date().getFullYear()} David Duong</span>
            <SiteShare />
            <TipCup />
            <SearchButton />
          </nav>
        </>
      )}
      {update && (
        <div class="update" role="status">
          <span>A new version is ready.</span>
          <button type="button" onClick={update}>Reload</button>
        </div>
      )}
      <Spotlight tools={TOOLS} navigate={navigate} />
      <ShareDialog />
      <Snackbar />
    </>
  );
}
