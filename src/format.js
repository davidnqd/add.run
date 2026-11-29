import { loadLibrary } from './lib/libraries.js';
import { tidy } from './lib/tools/tidy.js';

export async function formatCode(text, language) {
  await loadLibrary(language === 'json' ? 'json5' : 'js-yaml');
  return tidy(text, language, { JSON5: globalThis.JSON5, jsyaml: globalThis.jsyaml });
}
