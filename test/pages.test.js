// Runs each page's handler against known results, with the library versions the pages pin.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import SparkMD5 from 'spark-md5';
import JSON5 from 'json5';
import jsyaml from 'js-yaml';
import { handlers } from '../assets/js/handlers.js';
import { specs } from '../assets/js/specs/index.js';

Object.assign(globalThis, { SparkMD5, JSON5, jsyaml });

const root = new URL('..', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, root), 'utf8');
const pages = fs.readdirSync(root).filter((file) => /\.(md|html)$/.test(file));
const TEXT = 'héllo <b> & 😀';

// ESLint can't read the front matter Jekyll needs, so the syntax is checked here.
test('the service worker is valid JavaScript once Jekyll tags are removed', () => {
  const source = read('sw.js').replace(/^---\n---\n/, '').replace(/{%.*?%}|{{.*?}}/g, '');

  const parse = () => new Function(source);

  assert.doesNotThrow(parse);
});

test('every handler named by a page exists', () => {
  const names = pages.map((file) => /^handler: (.+)$/m.exec(read(file))?.[1]).filter(Boolean);

  const missing = names.filter((name) => typeof handlers[name] !== 'function');

  assert.ok(names.length > 0);
  assert.deepEqual(missing, []);
});

test('every tool named by a page has a spec', () => {
  const names = pages.map((file) => /^tool: (.+)$/m.exec(read(file))?.[1]).filter(Boolean);

  const missing = names.filter((name) => !specs[name]);

  assert.ok(names.length > 0);
  assert.deepEqual(missing, []);
});

const cdnAssets = pages.flatMap((file) => [...read(file).matchAll(/src: https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/([^/]+)\/([^/]+)\/(.*\n.*)/g)]
  .map(([, library, version, rest]) => ({ file, library, version, rest })));

test('every CDN asset carries an integrity hash', () => {
  const assets = cdnAssets;

  const unhashed = assets.filter(({ rest }) => !/integrity: sha512-/.test(rest));

  assert.ok(assets.length > 0);
  assert.deepEqual(unhashed, []);
});

test('pinned library versions match the ones package.json tests with', () => {
  const { devDependencies } = JSON.parse(read('package.json'));
  const packages = { PapaParse: 'papaparse', jsdiff: 'diff', jsbarcode: 'jsbarcode' };
  const tested = (library) => devDependencies[packages[library] ?? library];

  const mismatched = cdnAssets.filter(({ library, version }) => tested(library) && tested(library) !== version);

  assert.deepEqual(mismatched, []);
});

for (const [handler, algorithm] of [['md5', 'md5'], ['sha-1', 'sha1'], ['sha-256', 'sha256'], ['sha-384', 'sha384'], ['sha-512', 'sha512']]) {
  for (const value of ['', 'abc', TEXT]) {
    test(`${handler} of ${JSON.stringify(value)} matches the reference implementation`, async () => {
      const expected = createHash(algorithm).update(value).digest('hex');

      const actual = await handlers[handler](value);

      assert.equal(actual, expected);
    });
  }
}

test('base64 encoding is UTF-8 safe', () => {
  const expected = Buffer.from(TEXT).toString('base64');

  const encoded = handlers['base64-encode'](TEXT);

  assert.equal(encoded, expected);
});

test('base64 decoding is UTF-8 safe', () => {
  const encoded = Buffer.from(TEXT).toString('base64');

  const decoded = handlers['base64-decode'](encoded);

  assert.equal(decoded, TEXT);
});

test('base64 decoding accepts missing padding', () => {
  const unpadded = 'aGk';

  const decoded = handlers['base64-decode'](unpadded);

  assert.equal(decoded, 'hi');
});

test('base64 decoding rejects other text', () => {
  const invalid = '!!!';

  const decode = () => handlers['base64-decode'](invalid);

  assert.throws(decode, /Base64/);
});

test('JSON5 converts to YAML', () => {
  const input = '{a: 1, "b": [2]}';

  const output = handlers['json-to-yaml'](input);

  assert.equal(output, 'a: 1\nb:\n  - 2\n');
});

test('invalid JSON is rejected', () => {
  const input = '{bad';

  const convert = () => handlers['json-to-yaml'](input);

  assert.throws(convert);
});

test('YAML converts to JSON', () => {
  const input = 'a: 1';

  const output = handlers['yaml-to-json'](input);

  assert.equal(output, '{"a":1}');
});

test('the UUID handler returns a version 4 UUID', () => {
  const version4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  const uuid = handlers.uuid();

  assert.match(uuid, version4);
});
