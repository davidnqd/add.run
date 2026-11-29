import test from 'node:test';
import assert from 'node:assert/strict';
import { precacheEntries, precacheProblems } from '../build/check-precache.js';

test('offline addresses are read from the service worker', () => {
  const worker = 'precacheAndRoute([{url:"a.js",revision:null},{url:"b.html",revision:"1"}])';

  const entries = precacheEntries(worker);

  assert.deepEqual(entries, ['a.js', 'b.html']);
});

for (const [name, entries, expected] of [
  ['a repeated address', ['a', 'b', 'a'], ['Listed twice for offline use: a']],
  ['an empty list', [], ['The offline file list is empty']],
  ['a good list', ['a', 'b'], []],
]) {
  test(`reports ${name}`, () => {
    const given = entries;

    const problems = precacheProblems(given);

    assert.deepEqual(problems, expected);
  });
}
