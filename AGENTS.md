# add.run

A static, installable site of mobile-friendly tools that run in the browser, served at https://add.run.

## Layout

- `index.md`: the tool list. Add a link here for each new tool.
- `*.md`: one tool per page. Front matter sets the layout, CDN `scripts` and the `handler` name.
- `*.html`: standalone pages, also with front matter, built on `_layouts/base.html`.
- `_layouts/`: `base` (head, header, footer, scripts), and on it `default` (text input to output), `supplier` (generate button), `tool` (modes and several fields), `empty`, `index`.
- `assets/js/handlers.js`: one function per `handler` name; `page.js` wires it to the page.
- `assets/js/specs/`: for `layout: tool` pages, the fields and results for each `tool` name; `tool-shell.js` builds the controls.
- `assets/js/tools/`: tool logic as ES modules with no DOM use except where noted. CDN libraries are passed in or read from globals.
- `assets/js/common.js`: input, output and copy behaviour. Output is always written as text.
- `assets/js/editor.js`: the DevTools page. It alone runs `localStorage['.profile']`.
- `sw.js`: service worker. Jekyll fills its precache list from the pages and `assets/`.

## Working here

- Jekyll, plain JavaScript, no framework.
- Checks: `npm ci`, `npm run lint`, `npm test`.
- Treat tool input, including the `?q=` parameter and file contents, as untrusted. Never put it in `innerHTML`, the URL or storage.
- Libraries come from cdnjs at an exact version with an integrity hash. Pin the same version in `package.json`.
- No inline scripts or event handler attributes.

## Publishing

- GitHub Pages serves the `gh-pages` branch behind Cloudflare, so a push to it is a release.
- `.github/workflows/pages.yml` tests and builds; its deploy job needs the Pages source set to GitHub Actions.
- Pages and local files are fetched network first, so a publish reaches installed apps on their next online visit.
