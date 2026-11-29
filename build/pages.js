// Writes a real HTML file for every address, so deep links and old bookmarks are served directly.
import fs from 'node:fs';
import path from 'node:path';

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function pageHtml(template, { title, description, path: address }) {
  const name = address === '/' ? title : `${title} - add.run`;
  return template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(name)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (match, open, close) => `${open}${escape(description)}${close}`);
}

export const staticPages = (pages, styles) => {
  let out;
  return {
    name: 'static-pages',
    apply: 'build',
    configResolved(config) {
      out = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
      for (const page of pages) {
        fs.writeFileSync(path.join(out, page.path === '/' ? 'index.html' : `${page.path.slice(1)}.html`), pageHtml(template, page));
      }
      // The plain pages share the app's styles.
      fs.copyFileSync(styles, path.join(out, 'classic.css'));
    },
  };
};
