// One entry per tool page, named by the page's `handler` front matter.
// SparkMD5, JSON5 and jsyaml are globals from the pinned CDN scripts a page lists.
import { base64Decode, base64Encode } from './tools/encoding.js';
import { digest } from './tools/digest.js';

export const handlers = {
  'base64-encode': (value) => base64Encode(value),
  'base64-decode': (value) => base64Decode(value),
  md5: (value) => globalThis.SparkMD5.hash(value),
  'sha-1': (value) => digest('SHA-1', value),
  'sha-256': (value) => digest('SHA-256', value),
  'sha-384': (value) => digest('SHA-384', value),
  'sha-512': (value) => digest('SHA-512', value),
  'json-to-yaml': (value) => globalThis.jsyaml.dump(globalThis.JSON5.parse(value)),
  'yaml-to-json': (value) => JSON.stringify(globalThis.jsyaml.load(value)),
  uuid: () => crypto.randomUUID(),
};
