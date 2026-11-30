import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { TipCup } from './TipJar.jsx';
import { openSpotlight } from './Spotlight.jsx';

export const SearchButton = () => (
  <button type="button" class="round" aria-label="Search tools" title="Search tools (⌘K or Ctrl+K)" onClick={openSpotlight}>
    <Icon><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></Icon>
  </button>
);

// The controls, gathered at the bottom right. `menu` is shown above the mode button.
export function Bar({ title, mode, menu, form, onClear, menuOpen, setMenuOpen }) {
  const area = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const away = (event) => {
      // A node that was re-rendered by the click itself is no longer in the menu.
      if (event.target.isConnected && !area.current.contains(event.target)) setMenuOpen(false);
    };
    const escape = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  return (
    <nav class="bar" ref={area} aria-label="Controls">
      <span class="name">{title}</span>
      <TipCup />
      <a class="round" href="/" aria-label="Home" title="Home">
        <Icon><path d="M4 11 12 4l8 7" /><path d="M6 10v10h12V10" /></Icon>
      </a>
      {menu && (
        <button type="button" class="round mode" aria-haspopup="true" aria-expanded={String(menuOpen)} onClick={() => setMenuOpen(!menuOpen)}>
          {mode} {menuOpen ? '▾' : '▴'}
        </button>
      )}
      <SearchButton />
      {form && (
        <button type="button" class="round" aria-label="Clear history" title="Clear history" disabled={!onClear} onClick={onClear}>
          <Icon><path d="M4 7h16" /><path d="M10 11v6m4-6v6" /><path d="M6 7l1 13h10l1-13" /><path d="M9 7V4h6v3" /></Icon>
        </button>
      )}
      {form && <button type="submit" form={form} class="round run" aria-label="Run" title="Run">▶</button>}
      {menu && menuOpen && <div class="menu" role="group" aria-label="Mode and options">{menu}</div>}
    </nav>
  );
}
