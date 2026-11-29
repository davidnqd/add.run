// The pages, their front matter and the pinned libraries agree with the code.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { handlers } from '../assets/js/handlers.js';
import { calculators } from '../assets/js/calculators/index.js';
import { VALIDATORS } from '../assets/js/tools/schema.js';

const root = new URL('..', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const pages = fs.readdirSync(root).filter((file) => /\.(md|html)$/.test(file));
const frontMatter = pages.map((file) => ({ file, ...yaml.load(/^---\n([\s\S]*?)\n---/.exec(read(file))?.[1] ?? '{}') }));

// ESLint can't read the front matter Jekyll needs, so the syntax is checked here.
test('the service worker is valid JavaScript once Jekyll tags are removed', () => {
  const source = read('sw.js').replace(/^---\n---\n/, '').replace(/{%.*?%}|{{.*?}}/g, '');

  const parse = () => new Function(source);

  assert.doesNotThrow(parse);
});

test('every handler named by a page exists', () => {
  const named = frontMatter.filter((page) => page.handler);

  const missing = named.filter((page) => !handlers[page.handler]);

  assert.ok(named.length > 0);
  assert.deepEqual(missing, []);
});

test('every calculator page names a real function and real preset values', () => {
  const named = frontMatter.filter((page) => page.calculator);

  const wrong = named.filter((page) => {
    const calculator = calculators[page.calculator];
    const fn = page.function ? calculator?.functions.find((f) => f.id === page.function) : calculator?.functions[0];
    return !fn || Object.entries(page.presets ?? {}).some(([id, value]) => {
      const field = fn.fields.find((f) => f.id === id);
      return !field || !(typeof field.options === 'function' ? field.options() : field.options).includes(value);
    });
  });

  assert.ok(named.length > 0);
  assert.deepEqual(wrong, []);
});

const libraries = yaml.load(read('_data/libraries.yml'));

test('every library a calculator asks for is listed', () => {
  const names = new Set(libraries.map((library) => library.name));
  const values = [{ algorithm: 'all', from: 'json', to: 'yaml' }, { algorithm: 'MD5', from: 'csv', to: 'csv' }];

  const asked = Object.values(calculators).flatMap((c) => c.functions)
    .flatMap((f) => (typeof f.libraries === 'function' ? values.flatMap(f.libraries) : f.libraries ?? []));

  assert.deepEqual(asked.filter((name) => !names.has(name)), []);
});

const fromPages = pages.flatMap((file) => [...read(file).matchAll(/src: (https:\/\/cdnjs\.cloudflare\.com\/\S+)\n(.*)/g)]
  .map(([, src, next]) => ({ src, integrity: /integrity: (\S+)/.exec(next)?.[1] })));
const assets = [...fromPages, ...libraries, ...Object.values(VALIDATORS)];

test('every CDN asset carries an integrity hash', () => {
  const all = assets;

  const unhashed = all.filter((asset) => !asset.integrity?.startsWith('sha512-'));

  assert.ok(all.length > 0);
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
