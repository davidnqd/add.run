// Never saved to the device: inputs here can be tokens or secrets.
import * as enc from '../tools/encoding.js';
import { digest, hmac, SHA_ALGORITHMS } from '../tools/digest.js';
import { uuidv4, uuidv7 } from '../tools/generate.js';
import { brief } from '../history.js';
import { diffText } from '../tools/diff.js';
import { replaceInWorker, replaceText } from '../tools/regex.js';
import { countText, toCamelCase, toKebabCase, toSnakeCase } from '../tools/text.js';

const CASES = { 'camel-case': ['camelCase', toCamelCase], 'snake-case': ['snake_case', toSnakeCase], 'kebab-case': ['kebab-case', toKebabCase] };
const hash = async (name, value) => [name, name === 'MD5' ? globalThis.SparkMD5.hash(value) : await digest(name, value)];

const hashes = ['MD5', ...SHA_ALGORITHMS];

const CODECS = {
  'base64-encode': ['Base64', enc.base64Encode],
  'base64-decode': ['Text', enc.base64Decode],
  'url-encode': ['URL encoded', enc.urlEncode],
  'url-decode': ['Text', enc.urlDecode],
  'hex-encode': ['Hex', enc.bytesToHex],
  'hex-decode': ['Text', (value) => enc.fromBytes(enc.hexToBytes(value))],
  'binary-encode': ['Binary', enc.bytesToBinary],
  'binary-decode': ['Text', (value) => enc.fromBytes(enc.binaryToBytes(value))],
};
const FORMATS = { base64: 'Base64', url: 'URL', hex: 'Hex', binary: 'Binary' };
// Groups of one-tap buttons. Each button sets the operation and runs.
const pair = (id) => ({ name: FORMATS[id], buttons: [[`${id}-encode`, 'Encode'], [`${id}-decode`, 'Decode']] });
const ENCODINGS = Object.keys(FORMATS).map(pair);
const HASHES = [{ name: 'Hash', separate: true, buttons: hashes.map((name) => [name, name]) }];
const STYLES = [{ name: 'Change case', separate: true, buttons: Object.entries(CASES).map(([id, [name]]) => [id, name]) }];
const operations = (groups) => ({ id: 'operation', type: 'operations', groups, options: groups.flatMap((group) => group.buttons.map(([value]) => value)) });
const text = (value) => brief(value) || 'empty text';
// The text box most String modes start with: one line that grows with line breaks.
const INPUT = { id: 'input', label: 'Text', hideLabel: true, placeholder: 'Enter your text...', type: 'autotext', optional: true };

// Addresses from before the modes were split, such as ?op=SHA-256, still open the right one.
export function upgrade(mode, presets = {}) {
  const op = presets.operation;
  if (mode !== 'quick' && !op) return null;
  const coded = /^(base64|url|hex|binary)-(encode|decode)$/.exec(op ?? '');
  if (coded) return { mode: 'encode', presets: { operation: op } };
  if (hashes.includes(op)) return { mode: 'hash', presets: { operation: op } };
  if (op?.startsWith('count-')) return { mode: 'count', presets: {} };
  if (CASES[op]) return { mode: 'case', presets: { operation: op } };
  if (op === 'uuid-v4' || op === 'uuid-v7') return { mode: 'uuid', presets: { version: op.slice(5) } };
  return { mode: 'encode', presets: {} };
}

export const string = {
  id: 'string',
  upgrade,
  name: 'String',
  history: false,
  functions: [
    {
      id: 'encode',
      short: 'Encode',
      label: 'Encode and decode',
      fields: [INPUT, operations(ENCODINGS)],
      expression({ input, operation }) {
        const [format, direction] = operation.split('-');
        return `${FORMATS[format]} ${direction} of ${text(input)}`;
      },
      run({ input, operation }) {
        const [label, convert] = CODECS[operation];
        return [[label, convert(input)]];
      },
    },
    {
      id: 'hash',
      short: 'Hash',
      label: 'Hash',
      // SparkMD5 is the global from its CDN script.
      libraries: ({ operation }) => (operation === 'MD5' ? ['spark-md5'] : []),
      fields: [INPUT, operations(HASHES)],
      expression: ({ input, operation }) => `${operation} of ${text(input)}`,
      run: async ({ input, operation }) => [await hash(operation, input)],
    },
    {
      id: 'uuid',
      short: 'UUID',
      label: 'Generate a UUID',
      // Random, so nothing previews: each tap makes a new one.
      manual: true,
      fields: [
        // Shows the newest result, centered, with its own Copy button.
        { id: 'latest', label: 'Latest', type: 'latest', optional: true },
        // A caption given as [name, note] shows the note under the name.
        { id: 'version', label: 'Generate UUID', type: 'actions', heading: true, center: true, options: ['v4', 'v7'], captions: { v4: ['v4', 'random'], v7: ['v7', 'time ordered'] } },
      ],
      expression: ({ version }) => `UUID ${version}`,
      run: ({ version }) => [['UUID', version === 'v7' ? uuidv7() : uuidv4()]],
    },
    {
      id: 'hmac',
      short: 'HMAC',
      label: 'HMAC with a key',
      // A result goes back into the message, never the key.
      main: 'input',
      fields: [
        { id: 'input', label: 'Message', type: 'textarea', optional: true },
        { id: 'key', label: 'Key' },
        { id: 'algorithm', label: 'Hash', type: 'select', options: ['SHA-256', 'SHA-1', 'SHA-384', 'SHA-512'] },
        { id: 'output', label: 'Output', type: 'select', options: ['hex', 'base64'], captions: { hex: 'Hex', base64: 'Base64' } },
      ],
      // The key is never part of the description, so it isn't shared with a result.
      expression: ({ input, algorithm }) => `HMAC-${algorithm} of ${brief(input) || 'empty text'}`,
      run: async ({ input, key, algorithm, output }) => [[`HMAC-${algorithm}`, await hmac(algorithm, key, input, output)]],
    },
    {
      id: 'count',
      short: 'Count',
      label: 'Count words and characters',
      fields: [INPUT],
      expression: ({ input }) => `Count of ${text(input)}`,
      run({ input }) {
        const counts = countText(input);
        return [['Words', counts.words], ['Characters', counts.characters], ['Lines', counts.lines]];
      },
    },
    {
      id: 'case',
      short: 'Case',
      label: 'Change case',
      fields: [INPUT, operations(STYLES)],
      expression: ({ input, operation }) => `${CASES[operation][0]} of ${text(input)}`,
      run: ({ input, operation }) => [[CASES[operation][0], CASES[operation][1](input)]],
    },
    {
      id: 'replace',
      short: 'Replace',
      label: 'Find and replace',
      // The field a result goes back into, since this mode has several.
      main: 'input',
      fields: [
        { id: 'input', label: 'Text', type: 'textarea', optional: true },
        { id: 'find', label: 'Find' },
        { id: 'replacement', label: 'Replace with', optional: true },
        { id: 'match', label: 'Find as', type: 'select', options: ['text', 'regex'], captions: { text: 'Plain text', regex: 'Regular expression' } },
        { id: 'letters', label: 'Capitals', type: 'select', options: ['match', 'ignore'], captions: { match: 'Match case', ignore: 'Ignore case' } },
      ],
      expression: ({ find, replacement }) => `Replace ${brief(find, 25)} with ${brief(replacement, 25) || 'nothing'}`,
      async run({ input: text, find, replacement, match, letters }) {
        const options = { regex: match === 'regex', ignoreCase: letters === 'ignore' };
        // A regular expression can run away, so it runs where it can be stopped.
        const result = options.regex && typeof Worker === 'function'
          ? await replaceInWorker(text, find, replacement, options)
          : replaceText(text, find, replacement, options);
        return [[`${result.count} replaced`, result.text]];
      },
    },
    {
      id: 'diff',
      short: 'Compare',
      label: 'Compare text',
      expression: ({ before, after }) => `${brief(before, 28) || 'empty'} → ${brief(after, 28) || 'empty'}`,
      libraries: ['jsdiff'],
      fields: [{ id: 'before', label: 'Before', type: 'textarea', optional: true }, { id: 'after', label: 'After', type: 'textarea', optional: true }],
      // Diff is the global from the jsdiff CDN script.
      run({ before, after }) {
        const lines = diffText(before, after, globalThis.Diff);
        const mark = { added: '+ ', removed: '- ', same: '  ' };
        return [
          ['Changed lines', lines.filter((line) => line.type !== 'same').length],
          ['Differences', lines.map((line) => mark[line.type] + line.line).join('\n')],
        ];
      },
    },
  ],
};
