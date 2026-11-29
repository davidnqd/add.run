# add.run

A static, installable site of mobile-friendly tools that run in the browser, served at https://add.run.

## Layout

- `index.md`: the tool list. Add a link here for each new tool.
- `*.md`: one tool per page. Front matter sets the layout, CDN `scripts` and the `handler` name.
- `*.html`: standalone pages, also with front matter, built on `_layouts/base.html`.
- `_layouts/`: `base` (head, header, footer, scripts), and on it `default` (text input to output), `supplier` (generate button), `calculator`, `empty`, `index`.
- `assets/js/calculators/`: the Date, Number, String and Data calculators, each a list of functions with fields and a `run`; `calculator.js` builds the page. `*.md` pages pick a `calculator`, and may pick a `function` and `presets`.
- `assets/js/handlers.js`: generator pages only (`layout: supplier`).
- `_data/libraries.yml`: CDN libraries the calculators load when a function needs them.
- `assets/js/schema.worker.js` and `schema-fetch.worker.js`: schema validation (Ajv needs `eval`) and schema download. Each needs its own Content Security Policy.
- `assets/js/tools/`: tool logic as ES modules with no DOM use except where noted. CDN libraries are passed in or read from globals.
- `assets/js/common.js`: generator output, copy and the snackbar. Output is always written as text.
- `assets/js/editor.js`: the DevTools page. It alone runs `localStorage['.profile']`.
- `sw.js`: service worker. Jekyll fills its precache list from the pages and `assets/`.

## Working here

- Jekyll, plain JavaScript, no framework.
- Checks: `npm ci`, `npm run lint`, `npm test`.
- Treat tool input, including the `?q=` parameter and file contents, as untrusted. Never put it in `innerHTML` or the URL. Only the Date and Number calculators store it, as history in this browser; String and Data inputs, files and secrets are never stored.
- Libraries come from cdnjs at an exact version with an integrity hash. Pin the same version in `package.json`.
- No inline scripts or event handler attributes.
- Colors are the variables at the top of `assets/css/styles.css`, one set for dark and one for light; `test/theme.test.js` checks their contrast.

## Publishing

- GitHub Pages serves the `gh-pages` branch behind Cloudflare, so a push to it is a release.
- `.github/workflows/pages.yml` tests and builds; its deploy job needs the Pages source set to GitHub Actions.
- The workflow copies scripts and styles to `/assets/v/<commit>/` (`scripts/version-assets.mjs`). Reference them as `/assets/js/` and `/assets/css/` in source; imports between modules stay relative.
- Pages and local files are fetched network first, so a publish reaches installed apps on their next online visit.
