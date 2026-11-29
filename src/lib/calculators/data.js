// Never saved to the device: documents can hold secrets.
import { convertData } from '../tools/data.js';
import { builtInSchema, describeErrors, schemaAddress, schemaDraft, VALIDATORS } from '../tools/schema.js';
import { askWorker } from '../run-worker.js';
import { brief } from '../history.js';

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
  history: false,
  functions: [
    {
      id: 'convert',
      label: 'Convert JSON, YAML, CSV',
      expression: ({ input, from, to }) => `${from.toUpperCase()} to ${to.toUpperCase()}: ${brief(input, 40)}`,
      libraries: ({ from, to }) => [...new Set([FORMAT_LIBRARIES[from], FORMAT_LIBRARIES[to]])],
      fields: [
        // CSV has no highlighting of its own, so it shows as YAML.
        { id: 'input', label: 'Input', type: 'textarea', optional: true, code: ({ from }) => (from === 'json' ? 'json' : 'yaml') },
        { id: 'from', label: 'From', type: 'select', options: ['json', 'yaml', 'csv'] },
        { id: 'to', label: 'To', type: 'select', options: ['yaml', 'json', 'csv'] },
        { id: 'layout', label: 'JSON layout', type: 'select', options: ['indented', 'compact'] },
      ],
      run: ({ input, from, to, layout }) => [['Output', convertData(input, from, to, { ...libraries(), minify: layout === 'compact' })]],
    },
    {
      id: 'validate',
      label: 'Validate against a schema',
      expression: ({ document }) => `Validate ${brief(document, 50)}`,
      libraries: ['js-yaml'],
      fields: [
        { id: 'document', label: 'Document (YAML or JSON)', type: 'textarea', code: () => 'yaml' },
        { id: 'schema', label: 'Schema (empty uses the document\'s "$schema")', type: 'textarea', optional: true, code: () => 'yaml' },
      ],
      run: validateDocument,
    },
  ],
};
