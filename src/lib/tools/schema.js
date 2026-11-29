// JSON Schema helpers that need no validator library.
const AJV = 'https://cdnjs.cloudflare.com/ajax/libs/ajv/8.17.1/';

export const VALIDATORS = {
  'draft-07': { global: 'ajv7', src: `${AJV}ajv7.min.js`, integrity: 'sha512-OIkF2zyWS+sUanhT2i75RexNDQ2EKHayyeOxBx4Z4ct0D+dlPzZPhHTi7xZ5eU7aznNLMX7pCZyZVSi25+EGMQ==' },
  '2019-09': { global: 'ajv2019', src: `${AJV}ajv2019.min.js`, integrity: 'sha512-/0Q/3PXIaMSeZ5efVH5ONKnI0q7/VaRGkd5HFoBTw7lUXgoKgKFJWhCDva7bw1krhay3y7lKx4gegZVTT1X5Lw==' },
  '2020-12': { global: 'ajv2020', src: `${AJV}ajv2020.min.js`, integrity: 'sha512-p5sFpd2pipqqvDr+bipEI4bGzNEE24IPv3NQtNcQeh+FAnFKBD8JaUpmKfoznN3vi2SGBEFusWxWARbfDyYjtg==' },
};

// The official definitions of JSON Schema itself, which Ajv has built in.
const BUILT_IN = ['http://json-schema.org/draft-07/schema', 'https://json-schema.org/draft/2019-09/schema', 'https://json-schema.org/draft/2020-12/schema'];

// The built-in definition an address names, however it is written.
export function builtInSchema(address) {
  const bare = (url) => url.replace(/^https?:/, '').replace(/#$/, '');
  return typeof address === 'string' ? BUILT_IN.find((id) => bare(id) === bare(address)) : undefined;
}

export function schemaDraft(schema) {
  const declared = String(schema?.$schema ?? '');
  if (declared.includes('draft-04')) throw new Error('Draft-04 schemas are not supported');
  if (declared.includes('2020-12')) return '2020-12';
  if (declared.includes('2019-09')) return '2019-09';
  return 'draft-07';
}

// The address a document asks to be validated against, if it is one we will fetch.
export function schemaAddress(document) {
  const declared = document?.$schema;
  if (typeof declared !== 'string') throw new Error('Paste a schema, or give the document a "$schema" address');
  let url;
  try {
    url = new URL(declared);
  } catch {
    throw new Error('"$schema" is not a web address, so paste the schema instead');
  }
  if (url.protocol !== 'https:') throw new Error('Only https schema addresses are fetched');
  // This host redirects without the header browsers need, so go straight to the target.
  if (url.hostname === 'json.schemastore.org') url.hostname = 'www.schemastore.org';
  return url.href;
}

export const describeErrors = (errors) => errors.map((e) => [
  e.instancePath || '(document)',
  e.params?.additionalProperty ? `${e.message}: ${e.params.additionalProperty}` : e.message,
]);
