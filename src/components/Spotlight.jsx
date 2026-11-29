import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { rank } from '../search.js';

const RECENT = 'addrun-recent';
let show = () => {};
let actions = [];

export const openSpotlight = () => show(true);
// What the page on screen can do, besides opening tools.
export const setActions = (next) => { actions = next; };

function recent() {
  try {
    return JSON.parse(localStorage.getItem(RECENT)) ?? [];
  } catch {
    return [];
  }
}

// Only which tools were opened is remembered, never what was typed into them.
function remember(href) {
  try {
    localStorage.setItem(RECENT, JSON.stringify([href, ...recent().filter((other) => other !== href)].slice(0, 5)));
  } catch {
    // Blocked storage only costs the ordering.
  }
}

export function Spotlight({ tools, navigate }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef(null);

  // Listening before the first paint, so the shortcut works as soon as the page shows.
  useLayoutEffect(() => {
    show = (next) => {
      setOpen(next);
      setQuery('');
      setAt(0);
    };
    const keys = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        show(true);
      }
    };
    window.addEventListener('keydown', keys, true);
    return () => window.removeEventListener('keydown', keys, true);
  }, []);
  // Focused as soon as it exists, so nothing typed straight after opening is lost.
  useLayoutEffect(() => { if (open) input.current.focus(); }, [open]);

  if (!open) return null;
  const found = rank([...tools, ...actions], query, recent()).slice(0, 8);
  const choose = (item) => {
    setOpen(false);
    if (item.run) item.run();
    else {
      remember(item.href);
      navigate(item.href);
    }
  };
  // The best match is at the bottom, next to the box, so the arrows follow the screen.
  const keys = (event) => {
    if (event.key === 'Escape') setOpen(false);
    else if (event.key === 'Enter' && found[at]) choose(found[at]);
    else if (event.key === 'ArrowUp') setAt(Math.min(at + 1, found.length - 1));
    else if (event.key === 'ArrowDown') setAt(Math.max(at - 1, 0));
    else return;
    event.preventDefault();
  };

  return (
    <div class="spotlight" role="dialog" aria-modal="true" aria-label="Search tools" onPointerDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <ul>
        {found.map((item, i) => (
          <li key={item.href ?? item.title}>
            <button type="button" class="item" aria-current={i === at ? 'true' : undefined} onClick={() => choose(item)}>
              <span class="badge">{item.mark}</span>
              <span>{item.title}<small>{item.section}</small></span>
            </button>
          </li>
        ))}
        {!found.length && <li class="placeholder">Nothing matches</li>}
      </ul>
      <input ref={input} type="search" aria-label="Search tools and actions" placeholder="Search tools and actions…" autocomplete="off" value={query} onInput={(event) => { setQuery(event.currentTarget.value); setAt(0); }} onKeyDown={keys} />
    </div>
  );
}
