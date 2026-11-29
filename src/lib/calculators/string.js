// Never saved to the device: inputs here can be tokens or secrets.
import * as enc from '../tools/encoding.js';
import { digest, SHA_ALGORITHMS } from '../tools/digest.js';
import { uuidv4, uuidv7 } from '../tools/generate.js';
import { brief } from '../history.js';
import { diffText } from '../tools/diff.js';
import { replaceInWorker, replaceText, runRegexInWorker } from '../tools/regex.js';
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
const pair = (name, id) => ({ name, buttons: [[`${id}-encode`, 'Encode'], [`${id}-decode`, 'Decode']] });
const COUNTS = { 'count-characters': ['Characters', 'characters'], 'count-words': ['Words', 'words'], 'count-lines': ['Lines', 'lines'] };
// One group of buttons per heading, side by side.
const OPERATIONS = [
  pair('Base64', 'base64'),
  pair('URL', 'url'),
  pair('Hex', 'hex'),
  pair('Binary', 'binary'),
  // This one needs no input.
  { name: 'Generate UUID', wide: true, buttons: [['uuid-v4', 'v4'], ['uuid-v7', 'v7']] },
  { name: 'Count', wide: true, buttons: [['count-characters', 'Characters'], ['count-words', 'Words'], ['count-lines', 'Lines']] },
  // One-way functions get a button each rather than a shared pill.
  { name: 'Hash', separate: true, buttons: hashes.map((name) => [name, name]) },
  { name: 'Change case', separate: true, buttons: Object.entries(CASES).map(([id, [label]]) => [id, label]) },
];

export const string = {
  id: 'string',
  history: false,
  functions: [
    {
      id: 'quick',
      label: 'Encode, hash and count',
      // Looks like one line, and grows when the text has line breaks.
      libraries: ({ operation }) => (operation === 'MD5' ? ['spark-md5'] : []),
      fields: [
        { id: 'input', label: 'Text', type: 'autotext', optional: true },
        { id: 'operation', type: 'operations', groups: OPERATIONS, options: OPERATIONS.flatMap((group) => group.buttons.map(([value]) => value)) },
      ],
      expression({ input: value, operation }) {
        if (operation.startsWith('uuid-')) return `UUID ${operation.slice(5)}`;
        if (COUNTS[operation]) return `${COUNTS[operation][0]} in ${brief(value) || 'empty text'}`;
        if (CASES[operation]) return `${CASES[operation][0]} of ${brief(value) || 'empty text'}`;
        const name = operation.replace(/^(base64|url|hex|binary)-/, (match, kind) => `${{ base64: 'Base64', url: 'URL', hex: 'Hex', binary: 'Binary' }[kind]} `);
        return `${name} of ${brief(value) || 'empty text'}`;
      },
      // SparkMD5 is the global from its CDN script.
      async run({ input: value, operation }) {
        if (operation === 'uuid-v4') return [['UUID', uuidv4()]];
        if (operation === 'uuid-v7') return [['UUID', uuidv7()]];
        if (COUNTS[operation]) {
          const [label, key] = COUNTS[operation];
          return [[label, countText(value)[key]]];
        }
        const converter = CODECS[operation] ?? CASES[operation];
        if (converter) {
          const [label, convert] = converter;
          return [[label, convert(value)]];
        }
        return [await hash(operation, value)];
      },
    },
    {
      id: 'replace',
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
      id: 'regex',
      label: 'Regular expression',
      expression: ({ pattern, flags, text }) => `/${brief(pattern, 30)}/${flags} on ${brief(text, 30)}`,
      fields: [
        { id: 'pattern', label: 'Pattern' },
        { id: 'flags', label: 'Flags', value: 'g', optional: true },
        { id: 'text', label: 'Text', type: 'textarea', optional: true },
      ],
      async run({ pattern, flags, text }) {
        const matches = await runRegexInWorker(pattern, flags, text);
        return [
          ['Matches', matches.length],
          ...matches.slice(0, 100).map((m) => [`At ${m.index}`, [m.match, ...m.groups.map((g, i) => `group ${i + 1}: ${g ?? ''}`)].join('\n')]),
        ];
      },
    },
    {
      id: 'diff',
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
