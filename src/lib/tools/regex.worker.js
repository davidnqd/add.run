import { replaceText } from './regex.js';

self.onmessage = ({ data: { replace } }) => {
  try {
    self.postMessage({ replaced: replaceText(replace.text, replace.find, replace.replacement, replace.options) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
