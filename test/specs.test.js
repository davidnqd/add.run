// What each tool page shows for given field values, at a fixed "now".
import test from 'node:test';
import assert from 'node:assert/strict';
import cronstrue from 'cronstrue';
import { specs } from '../assets/js/specs/index.js';

globalThis.cronstrue = cronstrue;

const NOW = new Date('2026-11-29T12:00:00Z');
const run = (tool, mode, values) => Object.fromEntries(specs[tool].modes.find((m) => m.id === mode).run(values, NOW));

test('an empty timestamp means now', () => {
  const values = { value: '' };

  const rows = run('timestamp', 'convert', values);

  assert.equal(rows['ISO 8601'], '2026-11-29T12:00:00.000Z');
});

test('adding business days reports the weekend rule', () => {
  const values = { start: '2026-11-27', amount: '1', unit: 'business days' };

  const rows = run('date-math', 'add', values);

  assert.equal(rows.Date, '2026-11-30');
  assert.match(rows.Note, /holidays/);
});

test('a fractional amount is rejected', () => {
  const values = { start: '2026-11-27', amount: '1.5', unit: 'days' };

  const add = () => run('date-math', 'add', values);

  assert.throws(add, /whole amount/);
});

test('a difference is described in calendar terms', () => {
  const values = { from: '2026-01-01', to: '2027-02-02' };

  const rows = run('date-math', 'difference', values);

  assert.equal(rows['Calendar span'], '1 year, 1 month, 1 day');
});

test('a countdown lists what is left', () => {
  const values = { target: '2026-11-30T13:01:01Z' };

  const rows = run('date-math', 'countdown', values);

  assert.equal(rows.Remaining, '1 day, 1 hour, 1 minute, 1 second');
});

test('a past countdown says so', () => {
  const values = { target: '2020-01-01T00:00:00Z' };

  const rows = run('date-math', 'countdown', values);

  assert.equal(rows.Remaining, 'That time has passed');
});

test('a time is shown in the chosen zone', () => {
  const values = { value: '', zone: 'Asia/Tokyo', locale: 'en-US' };

  const rows = run('time-zones', 'format', values);

  assert.match(rows['Asia/Tokyo'], /9:00/);
});

test('cron lists a meaning and five runs', () => {
  const values = { expression: '0 9 * * 1-5', zone: 'UTC' };

  const rows = run('cron', 'explain', values);

  assert.match(rows.Meaning, /Monday through Friday/);
  assert.match(rows['Run 5'], /9:00/);
});

test('cron says when a date never occurs', () => {
  const values = { expression: '0 0 31 2 *', zone: 'UTC' };

  const rows = run('cron', 'explain', values);

  assert.equal(rows['Next run'], 'This date never occurs');
});
