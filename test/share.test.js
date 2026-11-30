import test from 'node:test';
import assert from 'node:assert/strict';
import { openLink, readOpen, readShared, shareLink } from '../src/share.js';
import { calculators } from '../src/lib/calculators/index.js';
import { base64Encode } from '../src/lib/tools/encoding.js';

const BASE = 'https://add.run/string';
const RESULT = { expression: 'Base64 encode of é <b>', rows: [['Base64', 'w6k='], ['Count', 2]] };
const forged = (data) => `#shared=${base64Encode(JSON.stringify(data), { urlSafe: true })}`;

test('a link carries the result after the #', () => {
  const result = RESULT;

  const link = new URL(shareLink(BASE, result));

  assert.deepEqual([link.origin + link.pathname, link.search], [BASE, '']);
  assert.deepEqual(readShared(link.hash), RESULT);
});

test('a result too long for a link is refused', () => {
  const result = { rows: [['Output', 'x'.repeat(9000)]] };

  const link = shareLink(BASE, result);

  assert.equal(link, null);
});

for (const [name, hash] of [
  ['no shared result', '#top'],
  ['damaged text', '#shared=%%%'],
  ['an object value', forged(['x', [['a', { b: 1 }]]])],
  ['no rows', forged(['x', []])],
  ['a row of the wrong shape', forged(['x', [['a']]])],
  ['something else entirely', forged({ a: 1 })],
]) {
  test(`nothing is shown for ${name}`, () => {
    const given = hash;

    const shared = readShared(given);

    assert.equal(shared, null);
  });
}

const date = calculators.date;
const countdown = date.functions.find((mode) => mode.id === 'countdown');
const hashOf = (link) => new URL(link).hash;
const opening = (data) => `#open=${base64Encode(JSON.stringify(data), { urlSafe: true })}`;

test('a countdown link reopens the countdown with its inputs', () => {
  const values = { target: '2026-12-25T00:00', zone: 'UTC' };

  const link = openLink('https://add.run/countdown', countdown, values);

  assert.ok(link.startsWith('https://add.run/countdown#open='));
  assert.deepEqual(readOpen(hashOf(link), date), { mode: 'countdown', values });
});

test('a mode that shares no inputs gives no link', () => {
  const mode = date.functions.find((item) => item.id === 'age');

  const link = openLink('https://add.run/age-calculator', mode, { birthday: '2000-01-01', zone: 'UTC' });

  assert.equal(link, null);
});

for (const [name, data] of [
  ['an unknown time zone', ['countdown', { target: '2026-12-25T00:00', zone: 'Mars/Base' }]],
  ['a target that is not a date and time', ['countdown', { target: '<img src=x onerror=alert(1)>', zone: 'UTC' }]],
  ['a missing input', ['countdown', { target: '2026-12-25T00:00' }]],
  ['a mode that shares nothing', ['age', { birthday: '2000-01-01', zone: 'UTC' }]],
  ['a mode that does not exist', ['nope', { target: '2026-12-25T00:00', zone: 'UTC' }]],
]) {
  test(`a link with ${name} opens nothing`, () => {
    const given = opening(data);

    const opened = readOpen(given, date);

    assert.equal(opened, null);
  });
}

test('a script cannot be opened from a link', () => {
  const given = opening(['script', { script: 'return 1', input: '' }]);

  const opened = readOpen(given, calculators.data);

  assert.equal(opened, null);
});
