import test from 'node:test';
import assert from 'node:assert/strict';
import { readShared, shareLink } from '../src/share.js';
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
