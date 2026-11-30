// Every tool, grouped by calculator, for wide screens. The build writes it into the HTML and the
// app shows the same thing, so it is plain `h` calls that both can load.
import { h } from 'preact';

export function Sidebar({ sections, current }) {
  return h('nav', { class: 'sidebar', 'aria-label': 'All tools' },
    h('a', { class: 'sidebar-home', href: '/' }, 'add.run'),
    sections.map((section) => h('section', { key: section.title },
      h('p', { class: 'sidebar-group' }, section.href ? h('a', { href: section.href }, section.title) : section.title),
      h('ul', null, section.tiles.map((tile) => {
        const outside = tile.href.startsWith('https:');
        return h('li', { key: tile.href }, h('a', {
          href: tile.href,
          'aria-current': tile.href === current ? 'page' : undefined,
          ...(outside ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
        }, tile.title));
      })))));
}
