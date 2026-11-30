// Text colours keep the WCAG AA contrast of 4.5:1 in both appearances.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { contrast } from '../src/lib/tools/color.js';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const [dark, light] = [...css.matchAll(/:root \{([^}]*)\}/g)]
  .map(([, block]) => Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value])));

const PAIRS = [
  ['text', 'panel'], ['text', 'field'], ['text', 'button'], ['text', 'key'], ['text', 'background'],
  ['muted', 'panel'], ['muted', 'field'], ['muted', 'button'],
  ['link', 'panel'], ['link', 'background'], ['link', 'button'], ['link', 'field'],
  ['error', 'field'], ['selected-text', 'button'], ['selected-text', 'selected'], ['text', 'selected'], ['syntax-key', 'field'], ['syntax-string', 'field'], ['syntax-number', 'field'], ['muted', 'button'], ['primary-text', 'primary'],
];

for (const [name, theme] of [['dark', dark], ['light', light]]) {
  for (const [foreground, background] of PAIRS) {
    test(`${name}: ${foreground} on ${background}`, () => {
      const colors = [theme[foreground], theme[background]];

      const result = contrast(...colors);

      assert.ok(result.aa, `${colors.join(' on ')} is ${result.ratio}:1`);
    });
  }
}
