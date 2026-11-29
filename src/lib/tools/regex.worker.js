import { replaceText, runRegex } from './regex.js';

self.onmessage = ({ data: { pattern, flags, text, replace } }) => {
  try {
    self.postMessage(replace
      ? { replaced: replaceText(replace.text, replace.find, replace.replacement, replace.options) }
      : { matches: runRegex(pattern, flags, text) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
