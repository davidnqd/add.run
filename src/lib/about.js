// A page's heading, text, example and links. The build writes it into the HTML and the app
// shows the same thing, so it is plain `h` calls that both can load.
import { h } from 'preact';

const NOTES = {
  date: 'Runs in your browser. Results are kept in this browser’s history until you clear it.',
  number: 'Runs in your browser. Results are kept in this browser’s history until you clear it.',
  string: 'Runs in your browser. What you type is not saved.',
  data: 'Runs in your browser. What you type is not saved.',
};

// The other pages of the same calculator.
export const related = (pages, page) => pages.filter((other) => other.calculator === page.calculator && !other.canonical && other.path !== page.path);

const links = (list) => h('ul', { class: 'links' }, list.map((other) => h('li', { key: other.path }, h('a', { href: other.path }, other.title))));

// The home page's heading and opening text, also used by the app's tiles page.
export const homeIntro = (page) => [
  h('h1', { key: 'h1' }, 'add.run', h('span', { class: 'visually-hidden' }, ': '), h('span', { class: 'subtitle' }, page.subtitle)),
  h('p', { key: 'details', class: 'details' }, page.details, ' The source code is open ',
    h('a', { href: 'https://github.com/davidnqd/add.run', rel: 'noopener' }, 'on GitHub'), ' under the AGPL license.'),
];

export function About({ pages, page }) {
  const home = page.home;
  return h('div', { class: 'about' },
    home ? homeIntro(page) : [h('h1', { key: 'h1' }, page.title), ...page.about.map((text) => h('p', { key: text }, text))],
    page.example && h('p', { class: 'example' }, `Example: ${page.example.text}`),
    !home && h('p', { class: 'note' }, NOTES[page.calculator]),
    !home && h('nav', { 'aria-label': 'Related tools' }, h('h2', null, 'Related tools'), links([...related(pages, page), { path: '/', title: 'All tools' }])),
    home && links(pages.filter((other) => other.calculator && !other.canonical)));
}
