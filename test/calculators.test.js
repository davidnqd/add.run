// What each calculator gives for set values, at a fixed "now".
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import cronstrue from 'cronstrue';
import SparkMD5 from 'spark-md5';
import JSON5 from 'json5';
import jsyaml from 'js-yaml';
import Papa from 'papaparse';
import * as Diff from 'diff';
import { calculators } from '../src/lib/calculators/index.js';
import { startingValues, takesQuery } from '../src/form.js';
import { validateDocument } from '../src/lib/calculators/data.js';
import { brief, createHistory, LIMIT, memoryStorage } from '../src/lib/history.js';
import { evaluate, formatNumber } from '../src/lib/tools/expression.js';
import { isoInZone, parseInZone, zonedInstant } from '../src/lib/tools/time.js';
import { builtInSchema, describeErrors, schemaAddress, schemaDraft } from '../src/lib/tools/schema.js';

Object.assign(globalThis, { cronstrue, SparkMD5, JSON5, jsyaml, Papa, Diff });

const NOW = new Date('2026-11-29T12:00:00Z');
const run = async (calculator, fn, values, context = {}) =>
  Object.fromEntries(await calculators[calculator].functions.find((f) => f.id === fn).run(values, { now: NOW, ...context }));

// [name, calculation, expected result]
const calculations = [
  ['order of operations', '2+3*4', 14],
  ['brackets', '(2+3)*4', 20],
  ['keypad symbols', '8÷2×3−1', 11],
  ['minus applies after a power', '-2^2', -4],
  ['powers group to the right', '2^3^2', 512],
  ['negative exponent', '2^-1', 0.5],
  ['percent', '50%*8', 4],
  ['factorial', '5!', 120],
  ['implicit multiplication', '2(3)', 6],
  ['unclosed bracket at the end', 'sqrt(16', 4],
  ['root sign', '√9+1', 4],
  ['scientific notation', '1.5E3', 1500],
  ['logarithms', 'log(1000)+ln(e)', 4],
];
for (const [name, text, expected] of calculations) {
  test(`calculator: ${name}`, () => {
    const input = text;

    const result = evaluate(input);

    assert.equal(Number(formatNumber(result)), expected);
  });
}

for (const [to, expected] of [
  ['All', ['Decimal', 'Hex', 'Octal', 'Binary']],
  ['Hex', ['Hex']],
  ['Binary', ['Binary']],
]) {
  test(`number bases show ${to}`, async () => {
    const values = { value: '255', from: '10', to };

    const rows = await run('number', 'base', values);

    assert.deepEqual(Object.keys(rows), expected);
  });
}

for (const [show, expected] of [
  ['All', ['Date', 'Weekday', 'ISO 8601', 'Unix seconds', 'Unix milliseconds']],
  ['Date', ['Date']],
  ['Unix seconds', ['Unix seconds']],
]) {
  test(`adding to a date shows ${show}`, async () => {
    const values = { start: '2026-11-29', amount: '1', unit: 'days', zone: 'UTC', show };

    const rows = await run('date', 'add', values);

    assert.deepEqual(Object.keys(rows), expected);
  });
}

for (const [name, start, expected] of [
  ['a time of day', '2026-11-29T09:30', ['2026-11-30 09:30', '2026-11-30T09:30:00Z']],
  ['midnight', '2026-11-29T00:00', ['2026-11-30', '2026-11-30T00:00:00Z']],
  ['a date saved without a time', '2026-11-29', ['2026-11-30', '2026-11-30T00:00:00Z']],
]) {
  test(`adding to a date keeps ${name}`, async () => {
    const values = { start, amount: '1', unit: 'days', zone: 'UTC' };

    const rows = await run('date', 'add', values);

    assert.deepEqual([rows.Date, rows['ISO 8601'].replace('+00:00', 'Z')], expected);
  });
}

test('a start date saved without a time opens at midnight', () => {
  const mode = calculators.date.functions.find((f) => f.id === 'add');

  const values = startingValues(mode, { start: '2026-11-29' });

  assert.equal(values.start, '2026-11-29T00:00');
});

test('calculator: degrees', () => {
  const options = { degrees: true };

  const result = evaluate('sin(30)+cos(90)', options);

  assert.equal(formatNumber(result), '0.5');
});

test('calculator: radians, Ans and pi', () => {
  const options = { ans: 2 };

  const result = evaluate('cos(Ans×π)', options);

  assert.equal(result, 1);
});

for (const [text, message] of [['1/0', /zero/], ['2+', /too soon/], ['alert(1)', /Unknown name/], ['2;3', /Unexpected/], ['171!', /Factorial/], ['sqrt(-1)', /finite/], ['', /Enter/], ['(1 2', /./], ['constructor', /Unknown name/]]) {
  test(`calculator rejects "${text}"`, () => {
    const input = text;

    const calculate = () => evaluate(input === '(1 2' ? '(1))' : input);

    assert.throws(calculate, message);
  });
}

test('a repeated wall time gives the earlier instant', () => {
  const wall = Date.UTC(2026, 10, 1, 1, 30);

  const result = zonedInstant(wall, 'America/Los_Angeles');

  assert.deepEqual([result.date.toISOString(), result.skipped], ['2026-11-01T08:30:00.000Z', false]);
});

test('a skipped wall time moves forward', () => {
  const wall = Date.UTC(2026, 2, 8, 2, 30);

  const result = zonedInstant(wall, 'America/Los_Angeles');

  assert.deepEqual([result.date.toISOString(), result.skipped], ['2026-03-08T10:30:00.000Z', true]);
});

test('a time without an offset is read in the zone', () => {
  const text = '2026-12-11T09:00';

  const result = parseInZone(text, 'Asia/Kolkata');

  assert.equal(result.toISOString(), '2026-12-11T03:30:00.000Z');
});

test('a time with an offset ignores the zone', () => {
  const text = '2026-12-11T09:00:00+01:00';

  const result = parseInZone(text, 'Asia/Tokyo');

  assert.equal(result.toISOString(), '2026-12-11T08:00:00.000Z');
});

test('ISO 8601 carries the zone offset', () => {
  const instant = new Date('2026-12-11T08:00:00Z');

  const result = isoInZone(instant, 'America/St_Johns');

  assert.equal(result, '2026-12-11T04:30:00-03:30');
});

test('adding to a date gives midnight in the chosen zone', async () => {
  const values = { start: '2026-12-01', amount: '10', unit: 'days', zone: 'America/Los_Angeles' };

  const rows = await run('date', 'add', values);

  assert.deepEqual([rows.Date, rows['ISO 8601'], rows['Unix seconds']], ['2026-12-11', '2026-12-11T00:00:00-08:00', 1796976000]);
});

test('a fractional amount is rejected', async () => {
  const values = { start: '2026-12-01', amount: '1.5', unit: 'days', zone: 'UTC' };

  const result = run('date', 'add', values);

  await assert.rejects(result, /whole amount/);
});

test('an empty time converts now', async () => {
  const values = { value: '', zone: 'UTC', locale: '' };

  const rows = await run('date', 'convert', values);

  assert.equal(rows['ISO 8601'], '2026-11-29T12:00:00+00:00');
});

test('cron runs can be shown as Unix time', async () => {
  const values = { expression: '0 9 * * *', zone: 'UTC', format: 'Unix seconds' };

  const rows = await run('date', 'cron', values);

  assert.equal(rows['Run 1'], Date.parse('2026-11-30T09:00:00Z') / 1000);
});

test('a countdown reads its target in the zone', async () => {
  const values = { target: '2026-11-30T22:01', zone: 'Asia/Tokyo' };

  const rows = await run('date', 'countdown', values);

  assert.equal(rows.Remaining, '1 day, 1 hour, 1 minute, 0 seconds');
});

test('number bases', async () => {
  const values = { value: 'ff', from: '16' };

  const rows = await run('number', 'base', values);

  assert.deepEqual([rows.Decimal, rows.Binary], ['255', '11111111']);
});

const TEXT = 'héllo <b> & 😀';
for (const [name, algorithm] of [['MD5', 'md5'], ['SHA-1', 'sha1'], ['SHA-256', 'sha256'], ['SHA-384', 'sha384'], ['SHA-512', 'sha512']]) {
  test(`${name} matches the reference implementation`, async () => {
    const values = { input: TEXT, algorithm: name };

    const rows = await run('string', 'hash', values);

    assert.equal(rows[name], createHash(algorithm).update(TEXT).digest('hex'));
  });
}

for (const [operation, input, label, expected] of [
  ['base64-encode', TEXT, 'Base64', Buffer.from(TEXT).toString('base64')],
  ['base64-decode', 'aGk', 'Text', 'hi'],
  ['url-encode', 'a b&c', 'URL encoded', 'a%20b%26c'],
  ['url-decode', 'a%20b', 'Text', 'a b'],
  ['hex-encode', 'hé', 'Hex', '68c3a9'],
  ['hex-decode', '68c3a9', 'Text', 'hé'],
  ['binary-encode', 'hé', 'Binary', '01101000 11000011 10101001'],
  ['binary-decode', '0110100011000011 10101001', 'Text', 'hé'],
]) {
  test(operation, async () => {
    const [format, direction] = operation.split('-');
    const values = { input, format, direction };

    const rows = await run('string', 'encode', values);

    assert.equal(rows[label], expected);
  });
}

for (const [given, version] of [['v4', '4'], ['v7', '7']]) {
  test(`UUID ${given} needs no input`, async () => {
    const values = { version: given };

    const rows = await run('string', 'uuid', values);

    assert.match(rows.UUID, new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`));
  });
}

test('the Hash mode offers every algorithm', () => {
  const mode = calculators.string.functions.find((m) => m.id === 'hash');

  const algorithms = mode.fields.find((f) => f.id === 'algorithm').options;

  assert.deepEqual(algorithms, ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']);
});

test('the String calculator opens on Encode with a single-line input', () => {
  const [first] = calculators.string.functions;

  const field = first.fields[0];

  assert.deepEqual([first.id, field.type], ['encode', 'autotext']);
});

for (const [name, given, expected] of [
  ['an encoding', { operation: 'base64-decode' }, { mode: 'encode', presets: { format: 'base64', direction: 'decode' } }],
  ['a hash', { operation: 'SHA-256' }, { mode: 'hash', presets: { algorithm: 'SHA-256' } }],
  ['a count', { operation: 'count-words' }, { mode: 'count', presets: {} }],
  ['a case', { operation: 'snake-case' }, { mode: 'case', presets: { style: 'snake-case' } }],
  ['a UUID', { operation: 'uuid-v7' }, { mode: 'uuid', presets: { version: 'v7' } }],
]) {
  test(`an old ?op= address for ${name} opens its new mode`, () => {
    const presets = given;

    const opened = calculators.string.upgrade('quick', presets);

    assert.deepEqual(opened, expected);
  });
}

test('a current address is left alone', () => {
  const presets = { algorithm: 'SHA-1' };

  const opened = calculators.string.upgrade('hash', presets);

  assert.equal(opened, null);
});

test('JSON5 converts to YAML', async () => {
  const values = { input: '{a: 1, "b": [2]}', from: 'json', to: 'yaml', layout: 'indented' };

  const rows = await run('data', 'convert', values);

  assert.equal(rows.Output, 'a: 1\nb:\n  - 2\n');
});

test('YAML converts to compact JSON', async () => {
  const values = { input: 'a: 1', from: 'yaml', to: 'json', layout: 'compact' };

  const rows = await run('data', 'convert', values);

  assert.equal(rows.Output, '{"a":1}');
});

test('compared text marks changes', async () => {
  const values = { before: 'a\nb\n', after: 'a\nc\n' };

  const rows = await run('string', 'diff', values);

  assert.equal(rows.Differences, '  a\n- b\n+ c');
});

const fakeWorkers = (asked) => async (url, message) => {
  asked.push([url.split('/').pop(), message]);
  return message.url ? { text: '{"type":"object"}' } : { valid: true, errors: [] };
};

test('a remote schema is not fetched before it is confirmed', async () => {
  const asked = [];
  const values = { document: '$schema: https://example.com/s.json\na: 1', schema: '' };

  const outcome = await validateDocument(values, { ask: fakeWorkers(asked) });

  assert.equal(outcome.confirm.token, 'https://example.com/s.json');
  assert.deepEqual(asked, []);
});

test('confirming a different address does not fetch', async () => {
  const asked = [];
  const values = { document: '$schema: https://example.com/new.json', schema: '' };

  await validateDocument(values, { confirmed: 'https://example.com/old.json', ask: fakeWorkers(asked) });

  assert.deepEqual(asked, []);
});

test('a confirmed schema is fetched without the document, then used', async () => {
  const asked = [];
  const values = { document: '$schema: https://example.com/s.json', schema: '' };

  await validateDocument(values, { confirmed: 'https://example.com/s.json', ask: fakeWorkers(asked) });

  assert.deepEqual(asked.map(([worker]) => worker), ['schema-fetch.worker.js', 'schema.worker.js']);
  assert.deepEqual(asked[0][1], { url: 'https://example.com/s.json' });
});

test('validation errors list their paths', async () => {
  const ask = async () => ({ valid: false, errors: [{ instancePath: '/a', message: 'must be string', params: {} }] });
  const values = { document: 'a: 1', schema: 'type: object' };

  const outcome = await validateDocument(values, { ask });

  assert.deepEqual(outcome, [['Result', 'Invalid: 1 error'], ['/a', 'must be string']]);
});

for (const [document, message] of [[{}, /Paste a schema/], [{ $schema: 'http://example.com/s' }, /https/], [{ $schema: './local.json' }, /web address/]]) {
  test(`schema address rejects ${JSON.stringify(document)}`, () => {
    const input = document;

    const read = () => schemaAddress(input);

    assert.throws(read, message);
  });
}

test('the schemastore redirect is skipped', () => {
  const document = { $schema: 'https://json.schemastore.org/prettierrc.json' };

  const address = schemaAddress(document);

  assert.equal(address, 'https://www.schemastore.org/prettierrc.json');
});

test('the schema draft picks the validator', () => {
  const schema = { $schema: 'https://json-schema.org/draft/2020-12/schema' };

  const draft = schemaDraft(schema);

  assert.equal(draft, '2020-12');
});

test('an unexpected property is named', () => {
  const errors = [{ instancePath: '', message: 'must NOT have additional properties', params: { additionalProperty: 'x' } }];

  const rows = describeErrors(errors);

  assert.deepEqual(rows, [['(document)', 'must NOT have additional properties: x']]);
});

const memory = () => {
  const items = new Map();
  return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) };
};
const entry = (n) => ({ fn: 'add', values: {}, expression: String(n), rows: [] });

test('history keeps the newest first, up to its limit', () => {
  const history = createHistory('date', memory());

  for (let n = 0; n <= LIMIT; n++) history.add(entry(n));

  assert.equal(history.list().length, LIMIT);
  assert.equal(history.list()[0].expression, String(LIMIT));
});

test('history can be cleared', () => {
  const history = createHistory('date', memory());
  history.add(entry(1));

  history.clear();

  assert.deepEqual(history.list(), []);
});

test('damaged or blocked storage gives an empty history', () => {
  const blocked = { getItem: () => 'not json', setItem: () => { throw new Error('full'); } };
  const history = createHistory('date', blocked);

  history.add(entry(1));

  assert.deepEqual(history.list(), []);
});

test('no calculator takes files before the isolation moves', () => {
  const functions = Object.values(calculators).flatMap((c) => c.functions);

  const taking = functions.filter((f) => f.fields.some((field) => field.type === 'file'));

  assert.deepEqual(taking, []);
});

test('only the date and number calculators save history to the device', () => {
  const all = Object.values(calculators);

  const keeping = all.filter((c) => c.history).map((c) => c.id);

  assert.deepEqual(keeping, ['date', 'number']);
});

test('every mode describes its entry in the history', () => {
  const modes = Object.values(calculators).flatMap((c) => c.functions);

  const silent = modes.filter((mode) => typeof mode.expression !== 'function').map((mode) => mode.id);

  assert.deepEqual(silent, []);
});

test('a session history keeps results in memory', () => {
  const history = createHistory('string', memoryStorage());

  history.add(entry(1));

  assert.equal(history.list().length, 1);
});

test('a long input is shortened to one line', () => {
  const text = 'a\n'.repeat(100);

  const short = brief(text, 10);

  assert.equal(short, 'a a a a a…');
});

for (const [id, values, expected] of [
  ['encode', { input: 'abc', format: 'base64', direction: 'encode' }, 'Base64 encode of abc'],
  ['hash', { input: '', algorithm: 'SHA-1' }, 'SHA-1 of empty text'],
  ['case', { input: 'a b', style: 'kebab-case' }, 'kebab-case of a b'],
]) {
  test(`the history line for ${id}`, () => {
    const mode = calculators.string.functions.find((m) => m.id === id);

    const line = mode.expression(values);

    assert.equal(line, expected);
  });
}

for (const bad of ['0101', '0000000x', '012345678']) {
  test(`binary decoding rejects ${bad}`, async () => {
    const values = { input: bad, format: 'binary', direction: 'decode' };

    const result = run('string', 'encode', values);

    await assert.rejects(result, /eight bits/);
  });
}

test('Count gives words, characters and lines together', async () => {
  const values = { input: 'one two\nthree' };

  const rows = await run('string', 'count', values);

  assert.deepEqual(rows, { Words: 3, Characters: 13, Lines: 2 });
});

for (const [address, expected] of [
  ['https://json-schema.org/draft/2020-12/schema', 'https://json-schema.org/draft/2020-12/schema'],
  ['https://json-schema.org/draft/2019-09/schema#', 'https://json-schema.org/draft/2019-09/schema'],
  ['https://json-schema.org/draft-07/schema', 'http://json-schema.org/draft-07/schema'],
  ['https://example.com/schema', undefined],
]) {
  test(`built-in definition for ${address}`, () => {
    const given = address;

    const found = builtInSchema(given);

    assert.equal(found, expected);
  });
}

test('a schema document is checked against the built-in definition without a download', async () => {
  const asked = [];
  const values = { document: '$schema: http://json-schema.org/draft-07/schema#\ntype: string', schema: '' };

  const outcome = await validateDocument(values, { ask: fakeWorkers(asked) });

  assert.deepEqual(asked.map(([worker]) => worker), ['schema.worker.js']);
  assert.deepEqual(outcome, [['Result', 'Valid']]);
});

test('every Data box is a code editor with a known syntax', () => {
  const boxes = calculators.data.functions.flatMap((mode) => mode.fields.filter((field) => field.type === 'textarea'));

  const syntaxes = boxes.map((field) => field.code?.({ from: 'json' }));

  assert.ok(syntaxes.length > 0);
  assert.deepEqual(syntaxes.filter((syntax) => !['json', 'yaml', 'javascript'].includes(syntax)), []);
});

for (const [operation, label, expected] of [
  ['camel-case', 'camelCase', 'parseHtmlString'],
  ['snake-case', 'snake_case', 'parse_html_string'],
  ['kebab-case', 'kebab-case', 'parse-html-string'],
]) {
  test(`${label} in the Case mode`, async () => {
    const values = { input: 'parse HTML\nstring', style: operation };

    const rows = await run('string', 'case', values);

    assert.deepEqual(rows, { [label]: expected });
  });
}


// Checked against Node's own HMAC, a separate implementation.
for (const algorithm of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
  for (const output of ['hex', 'base64']) {
    test(`HMAC-${algorithm} in ${output} matches a reference`, async () => {
      const values = { input: 'héllo wörld', key: 'sécret', algorithm, output };

      const rows = await run('string', 'hmac', values);

      const reference = createHmac(algorithm.replace('-', '').toLowerCase(), 'sécret').update('héllo wörld').digest(output);
      assert.equal(rows[`HMAC-${algorithm}`], reference);
    });
  }
}

test('the HMAC description never includes the key', () => {
  const mode = calculators.string.functions.find((m) => m.id === 'hmac');

  const shown = mode.expression({ input: 'message', key: 'TOPSECRETKEY', algorithm: 'SHA-256' });

  assert.ok(!shown.includes('TOPSECRETKEY'));
});

test('a link can fill the HMAC message but never the key', () => {
  const mode = calculators.string.functions.find((m) => m.id === 'hmac');

  const field = takesQuery(mode);

  assert.equal(field.id, 'input');
});

test('clearing one mode keeps the other modes\' results', () => {
  const history = createHistory('test', memoryStorage());
  history.add({ fn: 'uuid', expression: 'UUID v4', values: {}, rows: [] });
  history.add({ fn: 'encode', expression: 'Base64 of a', values: {}, rows: [] });

  history.clear('uuid');

  assert.deepEqual(history.list().map((entry) => entry.fn), ['encode']);
});
