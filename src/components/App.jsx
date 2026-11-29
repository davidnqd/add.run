import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import routes from '../routes.yml';
import { findPage, inAppLink, opened } from '../router.js';
import { calculators } from '../lib/calculators/index.js';
import { Calculator } from './Calculator.jsx';
import { Home } from './Home.jsx';
import { Snackbar } from './Snackbar.jsx';
import { ShareDialog } from './ShareDialog.jsx';
import { SharedResult } from './SharedResult.jsx';
import { Spotlight } from './Spotlight.jsx';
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
    const follow = (event) => {
      const url = inAppLink(event, routes.pages, location.origin);
      if (!url) return;
      event.preventDefault();
      go(url);
    };
    const back = () => setAddress(here());
    document.addEventListener('click', follow);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('click', follow);
      window.removeEventListener('popstate', back);
    };
  }, []);

  useEffect(() => {
    document.title = page.home ? page.title : `${page.title} - add.run`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
  }, [page]);

  const query = new URLSearchParams(address.search).get('q');
  return (
    <>
      {page.calculator ? (
        <>
          {shared && <SharedResult result={shared} onClose={() => setShared(null)} />}
          <Calculator key={address.pathname + address.search} calculator={calculators[page.calculator]} page={opened(page, address.search)} query={query} />
        </>
      ) : (
        <>
          <div class="scroll">
            <main class="index">
              <h1>{page.title}</h1>
              <p>{page.intro}</p>
              {shared && <SharedResult result={shared} onClose={() => setShared(null)} />}
              <Home sections={routes.sections} />
            </main>
            <footer>
              <a href="https://www.buymeacoffee.com/davidnqd">Buy me a coffee</a>
              <span>· © {new Date().getFullYear()} David Duong</span>
            </footer>
          </div>
          <nav class="bar" aria-label="Controls"><SearchButton /></nav>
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
