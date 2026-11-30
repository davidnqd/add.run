// The page list and the pinned libraries agree with the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { calculators } from '../src/lib/calculators/index.js';
import { VALIDATORS } from '../src/lib/tools/schema.js';
import { canonicalUrl, findPage, headTitle, modePath, opened } from '../src/router.js';
import { reuseTarget, rowsFor, startingValues, takesQuery } from '../src/form.js';
import { pageHtml, sitemap, structuredData } from '../build/pages.js';

const root = new URL('..', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const { pages, sections } = yaml.load(read('src/routes.yml'));
const libraries = yaml.load(read('src/libraries.yml'));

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

test('every tile leads to an app page', () => {
  const links = [...tiles.map((tile) => tile.href), ...sections.map((section) => section.href).filter(Boolean)];

  const inside = links.filter((href) => !href.startsWith('https://'));
  const broken = inside.filter((href) => !findPage(pages, address(href).pathname));

  assert.deepEqual(broken, []);
});

test('the regular expression tile leaves for regex101', () => {
  const addresses = tiles.map((tile) => tile.href);

  const outside = addresses.filter((href) => href.startsWith('https://'));

  assert.deepEqual(outside, ['https://regex101.com/']);
});

test('every tile names a real mode and button', () => {
  const inside = tiles.filter((tile) => !tile.href.startsWith('https://'));

  const wrong = inside.filter((tile) => {
    const page = opened(findPage(pages, address(tile.href).pathname), address(tile.href).search);
    const mode = calculators[page.calculator]?.functions.find((m) => m.id === page.mode);
    return !mode || (page.presets?.operation && startingValues(mode, page.presets).operation !== page.presets.operation);
  });

  assert.ok(inside.length > 0);
  assert.deepEqual(wrong, []);
});

test('every calculator mode has a tile or a button group on one', () => {
  const linked = new Set(tiles.map((tile) => findPage(pages, address(tile.href).pathname)).filter(Boolean).map((page) => `${page.calculator}/${page.mode}`));

  const missing = Object.values(calculators).flatMap((c) => c.functions.map((mode) => `${c.id}/${mode.id}`)).filter((id) => !linked.has(id));

  assert.deepEqual(missing, []);
});

test('every tile has a mark and a description', () => {
  const all = tiles;

  const bare = all.filter((tile) => !tile.mark || !tile.text);

  assert.deepEqual(bare, []);
});

for (const [pathname, expected] of [['/', '/'], ['/index.html', '/'], ['/number', '/number'], ['/number.html', '/number'], ['/number/', '/number'], ['/no-such-page', undefined]]) {
  test(`${pathname} shows ${expected ?? 'no app page'}`, () => {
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
  const template = '<title>add.run</title><meta name="description" content="x"><link rel="canonical" href="x"><body></body>';
  const page = { path: '/a', title: 'A', description: 'say "<hi>"', calculator: 'string', about: ['1 < 2'] };

  const html = pageHtml(template, page, [page]);

  assert.ok(html.startsWith('<title>A - add.run</title><meta name="description" content="say &quot;&lt;hi>&quot;"><link rel="canonical" href="https://add.run/a">'));
  assert.ok(html.includes('<h1>A</h1><p>1 &lt; 2</p>'));
});

const shown = pages.filter((page) => !page.canonical);

// Ranges common SEO audit tools ask for; search engines may still shorten what they show.
const dataOf = (page) => [...structuredData(page).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map(([, json]) => JSON.parse(json));

test('every tool page is marked up as a free web application', () => {
  const tools = shown.filter((page) => !page.home);

  const missing = tools.filter((page) => {
    const app = dataOf(page).find((item) => item['@type'] === 'WebApplication');
    return !app || app.url !== canonicalUrl(page) || app.offers.price !== '0';
  });

  assert.deepEqual(missing.map((page) => page.path), []);
});

test('a page with an FAQ carries matching FAQ markup', () => {
  const uuid = shown.find((page) => page.path === '/generate-uuid');

  const faq = dataOf(uuid).find((item) => item['@type'] === 'FAQPage');

  assert.deepEqual(faq.mainEntity.map((q) => q.name), uuid.faq.map((q) => q.question));
});

test('structured data cannot close its own script tag', () => {
  const page = { path: '/x', title: 'X', description: '</script><script>alert(1)</script>', calculator: 'string', about: ['a'] };

  const html = structuredData(page);

  assert.equal(html.match(/<\/script>/g).length, 1);
});

test('every search title is 50 to 60 characters', () => {
  const all = shown;

  const outside = all.map((page) => [page.path, headTitle(page).length]).filter(([, length]) => length < 50 || length > 60);

  assert.deepEqual(outside, []);
});

test('every description is 140 to 160 characters', () => {
  const all = shown;

  const outside = all.map((page) => [page.path, page.description.length]).filter(([, length]) => length < 140 || length > 160);

  assert.deepEqual(outside, []);
});

test('every search title is unique', () => {
  const all = shown;

  const titles = new Set(all.map(headTitle));

  assert.equal(titles.size, all.length);
});

test('every page has its own title and description', () => {
  const all = shown;

  const titles = new Set(all.map((page) => page.title));
  const descriptions = new Set(all.map((page) => page.description));

  assert.deepEqual([titles.size, descriptions.size], [all.length, all.length]);
});

test('every tool page has text of its own', () => {
  const tools = shown.filter((page) => !page.home);

  const bare = tools.filter((page) => !page.about?.length);

  assert.deepEqual(bare, []);
});

test('every other address names a page that exists', () => {
  const others = pages.filter((page) => page.canonical);

  const lost = others.filter((page) => !shown.some((target) => target.path === page.canonical));

  assert.deepEqual(lost, []);
});

test('the sitemap lists each page once, and no other address', () => {
  const all = pages;

  const listed = [...sitemap(all).matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);

  assert.deepEqual(listed, shown.map(canonicalUrl));
});

for (const [calculator, mode, expected] of [['date', 'age', '/age-calculator'], ['data', 'convert', '/data-converter'], ['string', 'encode', '/encode-decode'], ['string', 'hash', '/hash-generator'], ['number', 'units', '/unit-converter']]) {
  test(`the address for ${calculator} ${mode} is ${expected}`, () => {
    const given = [calculator, mode];

    const path = modePath(pages, ...given);

    assert.equal(path, expected);
  });
}

for (const page of shown.filter((p) => p.example)) {
  test(`the example on ${page.path} is what the tool gives`, async () => {
    const mode = calculators[page.calculator].functions.find((m) => m.id === page.mode);
    const values = { ...startingValues(mode, page.presets), ...page.example.values };

    const rows = await mode.run(values, {});

    const [label, value] = page.example.gives;
    assert.deepEqual(rows.find((row) => row[0] === label), [label, value]);
  });
}

test('every library a calculator asks for is listed', () => {
  const names = new Set(libraries.map((library) => library.name));
  const values = [{ operation: 'SHA-1', from: 'json', to: 'yaml' }, { operation: 'MD5', from: 'csv', to: 'csv' }];

  const asked = Object.values(calculators).flatMap((c) => c.functions)
    .flatMap((f) => (typeof f.libraries === 'function' ? values.flatMap(f.libraries) : f.libraries ?? []));

  assert.deepEqual(asked.filter((name) => !names.has(name)), []);
});

const assets = [...libraries, ...Object.values(VALIDATORS)];

test('every CDN asset carries an integrity hash', () => {
  const all = assets;

  const unhashed = all.filter((asset) => !asset.integrity?.startsWith('sha512-'));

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

const modeOf = (calculator, id) => calculators[calculator].functions.find((mode) => mode.id === id);

for (const [name, calculator, id, rows, expected] of [
  ['an encoded string', 'string', 'encode', [['Base64', 'YWJj']], 'input'],
  ['a keypad result', 'number', 'keypad', [['Result', '42']], 'expression'],
  ['converted data with line breaks', 'data', 'convert', [['Output', 'a: 1\n']], 'input'],
  ['line breaks in the growing box', 'string', 'encode', [['Text', 'a\nb']], 'input'],
  ['line breaks and a single-line field', 'number', 'units', [['cm', 'a\nb']], undefined],
  ['several results', 'string', 'count', [['Words', 1], ['Characters', 1]], undefined],
  ['no result yet', 'string', 'encode', [], undefined],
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
