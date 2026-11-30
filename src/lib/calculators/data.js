// Never saved to the device: documents can hold secrets.
import { convertData } from '../tools/data.js';
import { builtInSchema, describeErrors, schemaAddress, schemaDraft, VALIDATORS } from '../tools/schema.js';
import { askWorker } from '../run-worker.js';
import { runScript } from '../sandbox.js';
import { brief } from '../history.js';

// The old DevTools page saved its editor here. It stays readable as the starting script.
const savedScript = () => {
  try {
    return localStorage.getItem('.buffer') || 'return input;';
  } catch {
    return 'return input;';
  }
};

export async function runUserScript({ script, input }, { execute = runScript } = {}) {
  const parsed = input.trim() ? globalThis.jsyaml.load(input) : undefined;
  const { result, failure, logs } = await execute(script, parsed);
  if (failure) throw new Error(logs ? `${failure}\n${logs}` : failure);
  return logs ? [['Result', result], ['Console', logs]] : [['Result', result]];
}

const FORMAT_LIBRARIES = { json: 'json5', yaml: 'js-yaml', csv: 'PapaParse' };
const libraries = () => ({ jsyaml: globalThis.jsyaml, JSON5: globalThis.JSON5, Papa: globalThis.Papa });

export async function validateDocument({ document: text, schema: pasted }, { confirmed, ask = askWorker } = {}) {
  const data = globalThis.jsyaml.load(text);
  let schemaText = pasted;
  // A document that is itself a schema names a built-in definition: nothing to download.
  const builtIn = !pasted.trim() && builtInSchema(data?.$schema);
  if (builtIn) {
    schemaText = JSON.stringify({ $schema: builtIn, $id: builtIn });
  } else if (!pasted.trim()) {
    const url = schemaAddress(data);
    // Nothing is downloaded until this exact address has been confirmed.
    if (confirmed !== url) {
      return { confirm: { token: url, message: `Download the schema from ${url}? Your document is not sent.`, label: 'Fetch and validate' } };
    }
    schemaText = (await ask('/schema-fetch.worker.js', { url })).text;
  }
  const schema = globalThis.jsyaml.load(schemaText);
  if (!schema || (typeof schema !== 'object' && typeof schema !== 'boolean')) throw new Error('The schema is not an object');
  const result = await ask('/schema.worker.js', { validator: VALIDATORS[schemaDraft(schema)], schema, document: data });
  return result.valid
    ? [['Result', 'Valid']]
    : [['Result', `Invalid: ${result.errors.length} error${result.errors.length === 1 ? '' : 's'}`], ...describeErrors(result.errors)];
}

export const data = {
  id: 'data',
  name: 'Data',
  history: false,
  functions: [
    {
      id: 'convert',
      short: 'Convert',
      label: 'Convert JSON, YAML, CSV',
      expression: ({ input, from, to }) => `${from.toUpperCase()} to ${to.toUpperCase()}: ${brief(input, 40)}`,
      libraries: ({ from, to }) => [...new Set([FORMAT_LIBRARIES[from], FORMAT_LIBRARIES[to]])],
      fields: [
        // YAML highlighting covers JSON too, and CSV has none of its own.
        // Format tidies as the chosen input format; there is no CSV tidier.
        { id: 'input', label: 'Input', type: 'textarea', optional: true, code: () => 'yaml', format: ({ from }) => (from === 'csv' ? null : from) },
        { id: 'from', label: 'From', row: 'formats', type: 'select', options: ['json', 'yaml', 'csv'] },
        { id: 'to', label: 'To', row: 'formats', type: 'select', options: ['yaml', 'json', 'csv'] },
        { id: 'layout', label: 'JSON layout', type: 'select', options: ['indented', 'compact'] },
      ],
      run: ({ input, from, to, layout }) => [['Output', convertData(input, from, to, { ...libraries(), minify: layout === 'compact' })]],
    },
    {
      id: 'validate',
      short: 'Validate',
      label: 'Validate against a schema',
      expression: ({ document }) => `Validate ${brief(document, 50)}`,
      libraries: ['js-yaml'],
      fields: [
        { id: 'document', label: 'Document (YAML or JSON)', type: 'textarea', code: () => 'yaml' },
        { id: 'schema', label: 'Schema (empty uses the document\'s "$schema")', type: 'textarea', optional: true, code: () => 'yaml' },
      ],
      run: validateDocument,
    },
    {
      id: 'script',
      short: 'Script',
      label: 'Run a script',
      // A link must never be able to supply code that then runs.
      noQuery: true,
      // Half-typed code must not run: it could loop or make requests.
      manual: true,
      main: 'input',
      libraries: ['js-yaml'],
      fields: [
        { id: 'script', label: 'Script (JavaScript, return a value)', type: 'textarea', code: () => 'javascript', value: savedScript },
        { id: 'input', label: 'Input (JSON or YAML, read it as input)', type: 'textarea', optional: true, code: () => 'yaml' },
      ],
      expression: ({ script }) => brief(script.split('\n').find((line) => line.trim()) ?? 'Script', 50),
      run: runUserScript,
    },
  ],
};
