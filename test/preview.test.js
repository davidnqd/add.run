import test from 'node:test';
import assert from 'node:assert/strict';
import { calculators } from '../src/lib/calculators/index.js';
import { previews } from '../src/preview.js';
import { startingValues } from '../src/form.js';

const modeOf = (calculator, id) => calculators[calculator].functions.find((mode) => mode.id === id);

for (const [name, calculator, id, given, expected] of [
  ['typed text', 'string', 'quick', { input: 'abc' }, true],
  ['an empty text box', 'string', 'quick', { input: '' }, false],
  ['a UUID, which is random', 'string', 'uuid', { version: 'v4' }, false],
  ['a Base64 encoding', 'string', 'quick', { input: 'abc', operation: 'base64-encode' }, true],
  ['a script', 'data', 'script', { script: 'return 1' }, false],
  ['a calculation', 'number', 'keypad', { expression: '1+1' }, true],
  ['a missing second date', 'date', 'difference', { from: '2026-01-01', to: '' }, false],
  ['both dates', 'date', 'difference', { from: '2026-01-01', to: '2026-01-02' }, true],
  ['a time left empty, meaning now', 'date', 'convert', { value: '' }, true],
  ['one of two texts to compare', 'string', 'diff', { before: 'a', after: '' }, true],
]) {
  test(`live result for ${name}: ${expected}`, () => {
    const mode = modeOf(calculator, id);
    const values = startingValues(mode, given);

    const shown = previews(mode, { ...values, ...given });

    assert.equal(shown, expected);
  });
}
