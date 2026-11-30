// A page's heading, text, example and links. The build writes it into the HTML and the app
// shows the same thing, so it is plain `h` calls that both can load.
import { h } from 'preact';

// Why running locally matters, then what each calculator keeps.
const LOCAL = 'What you type and the files you choose are worked on here and never sent to a server, so there is nothing to log or track, and results are instant because nothing waits on a round trip.';
const NOTES = {
  date: `${LOCAL} Results are kept in this browser’s history until you clear it.`,
  number: `${LOCAL} Results are kept in this browser’s history until you clear it.`,
  string: `${LOCAL} Nothing you type is saved.`,
  data: `${LOCAL} Nothing you type is saved.`,
};


const links = (list) => h('ul', { class: 'links' }, list.map((other) => h('li', { key: other.path }, h('a', { href: other.path }, other.title))));

// The home page's heading and opening text, also used by the app's tiles page.
export const homeIntro = (page) => [
  h('h1', { key: 'h1' }, 'add.run', h('span', { class: 'visually-hidden' }, ': '), h('span', { class: 'subtitle' }, page.subtitle)),
  h('p', { key: 'details', class: 'details' }, page.details),
];

export function About({ pages, page }) {
  const home = page.home;
  if (home) return h('div', { class: 'about' }, homeIntro(page), links(pages.filter((other) => other.calculator && !other.canonical)));
  const [why, ...rest] = page.about;
  // The heading, why the tool is used and the privacy line fit a phone screen with the tool.
  // The rest is behind More info: still in the page, so search engines read it.
  return h('div', { class: 'about' },
    h('h1', null, page.title),
    h('p', null, why),
    h('p', { class: 'note' }, h('strong', null, 'Runs 100% in your browser.'), ' Nothing you enter leaves this device.'),
    h('details', { class: 'more' },
      h('summary', null, 'More info'),
      rest.map((text) => h('p', { key: text }, text)),
      page.example && h('p', { class: 'example' }, `Example: ${page.example.text}`),
      // Supporting sections under the one h1, then questions and answers.
      (page.sections ?? []).map((section) => h('section', { key: section.heading },
        h('h2', null, section.heading),
        section.text.map((text) => h('p', { key: text }, text)))),
      page.faq && h('section', { key: 'faq', class: 'faq' },
        h('h2', null, 'FAQ'),
        page.faq.map(({ question, answer }) => [h('h3', { key: question }, question), h('p', { key: answer }, answer)])),
      h('p', { class: 'privacy' }, NOTES[page.calculator])));
}
