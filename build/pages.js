// Writes a real HTML file for every address, so deep links and old bookmarks are served directly.
import fs from 'node:fs';
import path from 'node:path';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { About } from '../src/lib/about.js';
import { Sidebar } from '../src/lib/sidebar.js';
import { canonicalUrl, findPage, SITE } from '../src/router.js';

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// Tags a link preview reads when the address is shared.
const preview = (page, name) => Object.entries({
  'og:type': 'website', 'og:site_name': 'add.run', 'og:title': name, 'og:description': page.description,
  'og:url': canonicalUrl(page), 'og:image': `${SITE}/assets/icons/icon-512.png`,
}).map(([property, content]) => `<meta property="${property}" content="${escape(content)}">`).join('\n  ');

export function pageHtml(template, page, pages, sections) {
  const name = page.path === '/' ? page.title : `${page.title} - add.run`;
  const side = sections && !page.home ? renderToString(h(Sidebar, { sections, current: page.canonical ?? page.path })) : '';
  const body = side + renderToString(h('main', { class: 'prerender' }, h(About, { pages, page })));
  return template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(name)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (match, open, close) => `${open}${escape(page.description)}${close}`)
    .replace(/(<link rel="canonical" href=")[^"]*(">)/, (match, open, close) => `${open}${escape(canonicalUrl(page))}${close}\n  ${preview(page, name)}`)
    .replace('<body></body>', () => `<body>${body}</body>`);
}

export const sitemap = (pages) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.filter((page) => !page.canonical).map((page) => `  <url><loc>${escape(canonicalUrl(page))}</loc></url>`).join('\n')}
</urlset>
`;

export const staticPages = (pages, sections) => {
  let out;
  return {
    name: 'static-pages',
    apply: 'build',
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
      for (const { path: address } of pages) {
        const page = findPage(pages, address);
        fs.writeFileSync(path.join(out, address === '/' ? 'index.html' : `${address.slice(1)}.html`), pageHtml(template, page, pages, sections));
      }
      fs.writeFileSync(path.join(out, 'sitemap.xml'), sitemap(pages));
    },
  };
};
