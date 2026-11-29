// No history: inputs here can be tokens or secrets.
import * as enc from '../tools/encoding.js';
import { digest, SHA_ALGORITHMS } from '../tools/digest.js';
import { diffText } from '../tools/diff.js';
import { runRegexInWorker } from '../tools/regex.js';
import { countText, toCamelCase, toKebabCase, toSnakeCase } from '../tools/text.js';

const input = (label = 'Text') => ({ id: 'input', label, type: 'textarea', optional: true });
const hashes = ['MD5', ...SHA_ALGORITHMS];
const hash = async (name, value) => [name, name === 'MD5' ? globalThis.SparkMD5.hash(value) : await digest(name, value)];

const CODECS = {
  'base64-encode': ['Base64', enc.base64Encode],
  'base64-decode': ['Text', enc.base64Decode],
  'url-encode': ['URL encoded', enc.urlEncode],
  'url-decode': ['Text', enc.urlDecode],
  'hex-encode': ['Hex', enc.bytesToHex],
  'hex-decode': ['Text', (value) => enc.fromBytes(enc.hexToBytes(value))],
};
const pair = (name, id) => ({ name, buttons: [[`${id}-encode`, 'Encode'], [`${id}-decode`, 'Decode']] });
// One pill of buttons per group, side by side. A group without a name takes a whole row.
const OPERATIONS = [
  pair('Base64', 'base64'),
  pair('URL', 'url'),
  pair('Hex', 'hex'),
  { name: 'Hash', buttons: [['SHA-256', 'SHA-256'], ['MD5', 'MD5']] },
  { buttons: [['all', 'All'], ['SHA-1', 'SHA-1'], ['SHA-384', 'SHA-384'], ['SHA-512', 'SHA-512']] },
];

export const string = {
  id: 'string',
  history: false,
  functions: [
    {
      id: 'quick',
      label: 'Encode and hash',
      libraries: ({ operation }) => (['all', 'MD5'].includes(operation) ? ['spark-md5'] : []),
      fields: [
        { id: 'input', label: 'Text', type: 'text', optional: true },
        { id: 'operation', type: 'operations', groups: OPERATIONS, options: OPERATIONS.flatMap((group) => group.buttons.map(([value]) => value)) },
      ],
      // SparkMD5 is the global from its CDN script.
      async run({ input: value, operation }) {
        if (CODECS[operation]) {
          const [label, convert] = CODECS[operation];
          return [[label, convert(value)]];
        }
        return Promise.all((operation === 'all' ? hashes : [operation]).map((name) => hash(name, value)));
      },
    },
    {
      id: 'regex',
      label: 'Regular expression',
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
    {
      id: 'count',
      label: 'Count',
      fields: [input()],
      run({ input: value }) {
        const c = countText(value);
        return [['Words', c.words], ['Characters', c.characters], ['Without spaces', c.charactersNoSpaces], ['Lines', c.lines], ['Reading minutes', c.readingMinutes]];
      },
    },
    {
      id: 'case',
      label: 'Change case',
      fields: [input()],
      run: ({ input: value }) => [['camelCase', toCamelCase(value)], ['snake_case', toSnakeCase(value)], ['kebab-case', toKebabCase(value)]],
    },
  ],
};
