import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calculators } from '../src/lib/calculators/index.js';
import { runUserScript } from '../src/lib/calculators/data.js';
import { rank } from '../src/search.js';
import { takesQuery } from '../src/form.js';
import { tidy } from '../src/lib/tools/tidy.js';
import JSON5 from 'json5';
import jsyaml from 'js-yaml';

globalThis.jsyaml = jsyaml;

const modes = Object.values(calculators).flatMap((calculator) => calculator.functions);
const script = calculators.data.functions.find((mode) => mode.id === 'script');

test('every calculator and mode has a name short enough for the bar', () => {
  const names = [...Object.values(calculators).map((c) => c.name), ...modes.map((m) => m.short)];

  const bad = names.filter((name) => !name || name.length > 9);

  assert.deepEqual(bad, []);
});

test('Data opens on Convert, not on the script runner', () => {
  const calculator = calculators.data;

  const first = calculator.functions[0];

  assert.equal(first.id, 'convert');
});

test('a link can never supply a script', () => {
  const mode = script;

  const field = takesQuery(mode);

  assert.equal(field, undefined);
});

test('the frame that runs scripts is never given our origin', () => {
  const source = fs.readFileSync(new URL('../src/lib/sandbox.js', import.meta.url), 'utf8');

  const allowed = /setAttribute\('sandbox', '([^']*)'\)/.exec(source)?.[1];

  assert.equal(allowed, 'allow-scripts');
});

test('a script gets the parsed input and returns its result', async () => {
  const asked = [];
  const execute = async (...given) => { asked.push(given); return { result: '1', logs: '' }; };

  const rows = await runUserScript({ script: 'return input.a;', input: 'a: 1' }, { execute });

  assert.deepEqual(asked, [['return input.a;', { a: 1 }]]);
  assert.deepEqual(rows, [['Result', '1']]);
});

test('console output is listed after the result', async () => {
  const execute = async () => ({ result: 'undefined', logs: 'hi' });

  const rows = await runUserScript({ script: 'console.log("hi")', input: '' }, { execute });

  assert.deepEqual(rows, [['Result', 'undefined'], ['Console', 'hi']]);
});

test('a script that throws is an error', async () => {
  const execute = async () => ({ failure: 'Error: no', logs: '' });

  const run = runUserScript({ script: 'throw 1', input: '' }, { execute });

  await assert.rejects(run, /Error: no/);
});

const TOOLS = [
  { title: 'Contrast', section: 'Number', text: 'Check WCAG values', href: 'a' },
  { title: 'Validate', section: 'Data', text: 'Schema', href: 'b' },
  { title: 'Days between', section: 'Date', text: 'Count', href: 'c' },
];
const titles = (found) => found.map((item) => item.title);

for (const [name, query, recent, expected] of [
  ['a title that starts with the words comes first', 'val', [], ['Validate', 'Contrast']],
  ['a later word of a title matches', 'betw', [], ['Days between']],
  ['the section matches', 'number', [], ['Contrast']],
  ['nothing typed leads with recent tools', '', ['c', 'b'], ['Days between', 'Validate', 'Contrast']],
  ['nothing matches', 'zzz', [], []],
]) {
  test(`search: ${name}`, () => {
    const items = TOOLS;

    const found = rank(items, query, recent);

    assert.deepEqual(titles(found), expected);
  });
}

for (const [language, text, expected] of [
  ['json', '{a:1,}', '{\n  "a": 1\n}'],
  ['yaml', '{a: 1, b: [2]}', 'a: 1\nb:\n  - 2\n'],
  ['yaml', '  ', '  '],
]) {
  test(`format ${language}: ${JSON.stringify(text)}`, () => {
    const libraries = { JSON5, jsyaml };

    const result = tidy(text, language, libraries);

    assert.equal(result, expected);
  });
}
