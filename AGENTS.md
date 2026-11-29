# add.run

A static site of mobile-friendly tools that run in the browser, served at https://add.run.

## Layout

- `index.md`: the tool list. Add a link here for each new tool.
- `*.md`: one tool per page. Front matter sets the layout, CDN `scripts` and the JavaScript `handler`.
- `*.html`: standalone pages without front matter, so Liquid tags in them aren't rendered.
- `_layouts/`: `default` (text input to output), `supplier` (generate button), `empty`, `index`.
- `assets/js/common.js`: shared input, output and copy behaviour. It also runs `localStorage['.profile']` on every page that loads it.

## Working here

- Jekyll site with no build step in the repo. Plain JavaScript, no framework.
- Lint: `npm install`, then `npx eslint assets/js`. There are no tests.
- Treat tool input, including the `?q=` parameter, as untrusted.
- Pin exact versions for new CDN scripts.
