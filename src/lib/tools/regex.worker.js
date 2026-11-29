import { runRegex } from './regex.js';

self.onmessage = ({ data: { pattern, flags, text } }) => {
  try {
    self.postMessage({ matches: runRegex(pattern, flags, text) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
