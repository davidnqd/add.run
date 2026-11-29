// The script against a stand-in for the Cloudflare API.
import test from 'node:test';
import assert from 'node:assert/strict';
import { desiredRules, mergeRules, run } from '../scripts/cloudflare.mjs';

function fakeApi({ rules = [] } = {}) {
  const writes = [];
  const request = async (method, path, body) => {
    if (method !== 'GET') writes.push({ method, path, body });
    const result = path.startsWith('/zones?') ? [{ id: 'z1' }] : path.includes('/settings/') ? { value: 14400 } : { rules };
    return { status: 200, data: { success: true, result } };
  };
  return { request, writes };
}
const quiet = () => {};

test('a dry run changes nothing', async () => {
  const api = fakeApi();

  await run({ request: api.request, log: quiet });

  assert.deepEqual(api.writes, []);
});

test('apply sets browser caching to follow the site and purges', async () => {
  const api = fakeApi();

  await run({ request: api.request, apply: true, log: quiet });

  assert.deepEqual(api.writes[0], { method: 'PATCH', path: '/zones/z1/settings/browser_cache_ttl', body: { value: 0 } });
  assert.deepEqual(api.writes.at(-1).body, { purge_everything: true });
});

test('rules made elsewhere are kept', () => {
  const other = { id: 'x', description: 'mine', expression: 'true', action: 'rewrite', enabled: true };
  const old = { description: 'add.run: pages' };

  const merged = mergeRules([other, old], [{ description: 'add.run: new' }]);

  assert.deepEqual(merged.map((rule) => rule.description), ['mine', 'add.run: new']);
});

test('policies only report until enforced', () => {
  const options = { enforce: false };

  const headers = desiredRules(options).http_response_headers_transform.flatMap((r) => Object.keys(r.action_parameters.headers));

  assert.deepEqual([...new Set(headers)], ['Content-Security-Policy-Report-Only']);
});

test('only the script runner and validation worker may use eval', () => {
  const rules = desiredRules({ enforce: true }).http_response_headers_transform;

  const allowing = rules.filter((r) => r.action_parameters.headers['Content-Security-Policy'].value.includes("'unsafe-eval'"));

  assert.deepEqual(allowing.map((r) => r.description), ['add.run: script runner', 'add.run: schema validation worker']);
});

test('an API refusal stops with its reason', async () => {
  const request = async () => ({ status: 403, data: { success: false, errors: [{ message: 'Unauthorized' }] } });

  const result = run({ request, log: quiet });

  await assert.rejects(result, /403 Unauthorized/);
});
