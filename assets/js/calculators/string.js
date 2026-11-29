// No history: inputs here can be tokens or secrets.
import * as enc from '../tools/encoding.js';
import { digest, digestFile, SHA_ALGORITHMS } from '../tools/digest.js';
import { convertData } from '../tools/data.js';
import { diffText } from '../tools/diff.js';
import { runRegexInWorker } from '../tools/regex.js';
import { countText, toCamelCase, toKebabCase, toSnakeCase } from '../tools/text.js';
import { describeErrors, schemaAddress, schemaDraft, VALIDATORS } from '../tools/schema.js';
import { askWorker } from '../run-worker.js';

const FORMAT_LIBRARIES = { json: 'json5', yaml: 'js-yaml', csv: 'PapaParse' };
const input = (label = 'Text') => ({ id: 'input', label, type: 'textarea', optional: true });
const direction = { id: 'direction', label: 'Direction', type: 'select', options: ['encode', 'decode'] };
const codec = (id, label, encode, decode) => ({
  id,
  label,
  fields: [input('Input'), direction],
  run: (values) => [['Output', (values.direction === 'decode' ? decode : encode)(values.input)]],
});

const libraries = () => ({ jsyaml: globalThis.jsyaml, JSON5: globalThis.JSON5, Papa: globalThis.Papa });

export async function validateDocument({ document: text, schema: pasted }, { confirmed, ask = askWorker } = {}) {
  const data = globalThis.jsyaml.load(text);
  let schemaText = pasted;
  if (!pasted.trim()) {
    const url = schemaAddress(data);
    // Nothing is downloaded until this exact address has been confirmed.
    if (confirmed !== url) {
      return { confirm: { token: url, message: `Download the schema from ${url}? Your document is not sent.`, label: 'Fetch and validate' } };
    }
    schemaText = (await ask(new URL('../schema-fetch.worker.js', import.meta.url), { url })).text;
  }
  const schema = globalThis.jsyaml.load(schemaText);
  if (!schema || (typeof schema !== 'object' && typeof schema !== 'boolean')) throw new Error('The schema is not an object');
  const result = await ask(new URL('../schema.worker.js', import.meta.url), { validator: VALIDATORS[schemaDraft(schema)], schema, document: data });
  return result.valid
    ? [['Result', 'Valid']]
    : [['Result', `Invalid: ${result.errors.length} error${result.errors.length === 1 ? '' : 's'}`], ...describeErrors(result.errors)];
}

export const string = {
  id: 'string',
  history: false,
  functions: [
    codec('base64', 'Base64', enc.base64Encode, enc.base64Decode),
    codec('url', 'URL encoding', enc.urlEncode, enc.urlDecode),
    codec('hex', 'Hex', enc.bytesToHex, (value) => enc.fromBytes(enc.hexToBytes(value))),
    {
      id: 'hash',
      label: 'Hash',
      libraries: ({ algorithm }) => (['all', 'MD5'].includes(algorithm) ? ['spark-md5'] : []),
      fields: [
        input('Text'),
        { id: 'file', label: 'Or a file (used instead of the text)', type: 'file', optional: true },
        { id: 'algorithm', label: 'Algorithm', type: 'select', options: ['all', 'MD5', ...SHA_ALGORITHMS] },
      ],
      // SparkMD5 is the global from its CDN script.
      async run({ input: value, file, algorithm }) {
        const wanted = algorithm === 'all' ? ['MD5', ...SHA_ALGORITHMS] : [algorithm];
        if (file) {
          const all = await digestFile(file, globalThis.SparkMD5);
          return wanted.map((name) => [name, all[name]]);
        }
        return Promise.all(wanted.map(async (name) => [name, name === 'MD5' ? globalThis.SparkMD5.hash(value) : await digest(name, value)]));
      },
    },
    {
      id: 'convert',
      label: 'JSON, YAML, CSV',
      libraries: ({ from, to }) => [...new Set([FORMAT_LIBRARIES[from], FORMAT_LIBRARIES[to]])],
      fields: [
        input('Input'),
        { id: 'from', label: 'From', type: 'select', options: ['json', 'yaml', 'csv'] },
        { id: 'to', label: 'To', type: 'select', options: ['yaml', 'json', 'csv'] },
        { id: 'layout', label: 'JSON layout', type: 'select', options: ['indented', 'compact'] },
      ],
      run: ({ input: value, from, to, layout }) => [['Output', convertData(value, from, to, { ...libraries(), minify: layout === 'compact' })]],
    },
    {
      id: 'validate',
      label: 'Validate against a schema',
      libraries: ['js-yaml'],
      fields: [
        { id: 'document', label: 'Document (YAML or JSON)', type: 'textarea' },
        { id: 'schema', label: 'Schema (empty uses the document\'s "$schema")', type: 'textarea', optional: true },
      ],
      run: validateDocument,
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
