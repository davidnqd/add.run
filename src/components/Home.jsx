// A tile's picture: its mark drawn large. Longer marks are drawn smaller.
const Mark = ({ children }) => (
  <svg class="mark" viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" rx="11" />
    <text x="24" y="25" text-anchor="middle" dominant-baseline="middle" font-size={[...String(children)].length > 3 ? 14 : [...String(children)].length > 2 ? 17 : 22}>{children}</text>
  </svg>
);

export function Home({ sections }) {
  return sections.map((section) => (
    <section key={section.title}>
      <h2>{section.href ? <a href={section.href}>{section.title} ›</a> : section.title}</h2>
      <ul class="tiles">
        {section.tiles.map((tile) => (
          <li key={tile.href}>
            <a href={tile.href} {...(tile.href.startsWith('https:') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <Mark>{tile.mark}</Mark>
              <strong>{tile.title}</strong>
              <span>{tile.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  ));
}
