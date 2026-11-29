// The page list, the plain pages and the pinned libraries agree with the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { calculators } from '../src/lib/calculators/index.js';
import { VALIDATORS } from '../src/lib/tools/schema.js';
import { findPage, opened } from '../src/router.js';
import { reuseTarget, rowsFor, startingValues, takesQuery } from '../src/form.js';
import { pageHtml } from '../build/pages.js';

const root = new URL('..', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const { pages, sections } = yaml.load(read('src/routes.yml'));
const libraries = yaml.load(read('src/libraries.yml'));
const plain = fs.readdirSync(new URL('public', root)).filter((file) => file.endsWith('.html'));

test('every calculator page names a real mode and real preset values', () => {
  const named = pages.filter((page) => page.calculator);

  const wrong = named.filter((page) => {
    const calculator = calculators[page.calculator];
    const mode = page.mode ? calculator?.functions.find((m) => m.id === page.mode) : calculator?.functions[0];
    if (!mode) return true;
    const values = startingValues(mode, page.presets);
    return Object.entries(page.presets ?? {}).some(([id, value]) => values[id] !== value);
  });

  assert.ok(named.length > 0);
  assert.deepEqual(wrong, []);
});

const tiles = sections.flatMap((section) => section.tiles);
const address = (href) => new URL(href, 'https://add.run');

test('every tile leads to an app page or a plain page', () => {
  const links = [...tiles.map((tile) => tile.href), ...sections.map((section) => section.href).filter(Boolean)];

  const inside = links.filter((href) => !href.startsWith('https://'));
  const broken = inside.filter((href) => !findPage(pages, address(href).pathname) && !plain.includes(`${address(href).pathname.slice(1)}.html`));

  assert.deepEqual(broken, []);
});

test('the regular expression tile and link leave for regex101', () => {
  const elsewhere = [...tiles.map((tile) => tile.href), ...calculators.string.links.map((link) => link.href)];

  const outside = elsewhere.filter((href) => href.startsWith('https://'));

  assert.deepEqual(outside, ['https://regex101.com/', 'https://regex101.com/']);
});

test('every tile names a real mode and button', () => {
  const withMode = tiles.filter((tile) => address(tile.href).search);

  const wrong = withMode.filter((tile) => {
    const page = opened(findPage(pages, address(tile.href).pathname), address(tile.href).search);
    const mode = calculators[page.calculator].functions.find((m) => m.id === page.mode);
    return !mode || (page.presets?.operation && startingValues(mode, page.presets).operation !== page.presets.operation);
  });

  assert.ok(withMode.length > 0);
  assert.deepEqual(wrong, []);
});

test('every calculator mode has a tile or a button group on one', () => {
  const linked = new Set(tiles.map((tile) => `${address(tile.href).pathname.slice(1)}/${address(tile.href).searchParams.get('mode')}`));

  const missing = Object.values(calculators).flatMap((c) => c.functions.map((mode) => `${c.id}/${mode.id}`)).filter((id) => !linked.has(id));

  assert.deepEqual(missing, []);
});

test('every tile has a mark and a description', () => {
  const all = tiles;

  const bare = all.filter((tile) => !tile.mark || !tile.text);

  assert.deepEqual(bare, []);
});

test('no address is both an app page and a plain page', () => {
  const files = plain.map((file) => `/${file.slice(0, -5)}`);

  const clashing = files.filter((address) => findPage(pages, address));

  assert.deepEqual(clashing, []);
});

for (const [pathname, expected] of [['/', '/'], ['/index.html', '/'], ['/number', '/number'], ['/number.html', '/number'], ['/number/', '/number'], ['/stock-macro', undefined]]) {
  test(`${pathname} shows ${expected ?? 'a plain page'}`, () => {
    const address = pathname;

    const page = findPage(pages, address);

    assert.equal(page?.path, expected);
  });
}

test('a preset that is not an option is ignored', () => {
  const [mode] = calculators.string.functions;

  const values = startingValues(mode, { operation: 'rot13' });

  assert.equal(values.operation, 'base64-encode');
});

test('a ?q= link fills the first text field', () => {
  const [mode] = calculators.string.functions;

  const field = takesQuery(mode);

  assert.equal(field.id, 'input');
});

test('each address gets its own title and escaped description', () => {
  const template = '<title>add.run</title><meta name="description" content="x">';

  const html = pageHtml(template, { path: '/a', title: 'A', description: 'say "<hi>"' });

  assert.equal(html, '<title>A - add.run</title><meta name="description" content="say &quot;&lt;hi>&quot;">');
});

test('every library a calculator asks for is listed', () => {
  const names = new Set(libraries.map((library) => library.name));
  const values = [{ operation: 'SHA-1', from: 'json', to: 'yaml' }, { operation: 'MD5', from: 'csv', to: 'csv' }];

  const asked = Object.values(calculators).flatMap((c) => c.functions)
    .flatMap((f) => (typeof f.libraries === 'function' ? values.flatMap(f.libraries) : f.libraries ?? []));

  assert.deepEqual(asked.filter((name) => !names.has(name)), []);
});

const fromPlain = plain.flatMap((file) => [...read(`public/${file}`).matchAll(/(?:src|href)="(https:\/\/cdnjs\.cloudflare\.com\/[^"]+)"( integrity="([^"]+)")?/g)]
  .map(([, src, , integrity]) => ({ src, integrity })));
const assets = [...fromPlain, ...libraries, ...Object.values(VALIDATORS)];

test('every CDN asset carries an integrity hash', () => {
  const all = assets;

  const unhashed = all.filter((asset) => !asset.integrity?.startsWith('sha512-'));

  assert.ok(fromPlain.length > 0);
  assert.deepEqual(unhashed, []);
});

test('pinned library versions match the ones package.json tests with', () => {
  const { devDependencies } = JSON.parse(read('package.json'));
  const packages = { PapaParse: 'papaparse', jsdiff: 'diff', jsbarcode: 'jsbarcode' };

  const mismatched = assets.filter(({ src }) => {
    const [, library, version] = /\/libs\/([^/]+)\/([^/]+)\//.exec(src);
    const tested = devDependencies[packages[library] ?? library];
    return tested && tested !== version;
  });

  assert.deepEqual(mismatched, []);
});

test('plain pages have no inline scripts except the vendor widget settings', () => {
  const inline = (html) => [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)];

  const offending = plain.filter((file) => inline(read(`public/${file}`)).length > 0);

  assert.deepEqual(offending, []);
});

const modeOf = (calculator, id) => calculators[calculator].functions.find((mode) => mode.id === id);

for (const [name, calculator, id, rows, expected] of [
  ['an encoded string', 'string', 'quick', [['Base64', 'YWJj']], 'input'],
  ['a keypad result', 'number', 'keypad', [['Result', '42']], 'expression'],
  ['converted data with line breaks', 'data', 'convert', [['Output', 'a: 1\n']], 'input'],
  ['line breaks in the growing box', 'string', 'quick', [['Text', 'a\nb']], 'input'],
  ['line breaks and a single-line field', 'number', 'units', [['cm', 'a\nb']], undefined],
  ['several results', 'string', 'quick', [['MD5', 'a'], ['SHA-1', 'b']], undefined],
  ['no result yet', 'string', 'quick', [], undefined],
  ['a mode with two inputs', 'string', 'diff', [['Differences', 'x']], undefined],
  ['a mode that names its main input', 'string', 'replace', [['1 replaced', 'x']], 'input'],
]) {
  test(`use as input for ${name}`, () => {
    const mode = modeOf(calculator, id);

    const field = reuseTarget(mode, rows);

    assert.equal(field?.id, expected);
  });
}

for (const [name, text, expected] of [['one line', 'abc', 1], ['three lines', 'a\nb\nc', 3], ['a long paste', 'x\n'.repeat(40), 10]]) {
  test(`the box has the rows for ${name}`, () => {
    const given = text;

    const rows = rowsFor(given);

    assert.equal(rows, expected);
  });
}
