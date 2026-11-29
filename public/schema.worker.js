// Runs Ajv, which builds code from the schema. This file alone is served with 'unsafe-eval'.
// A worker has no page or localStorage access, and its policy only lets it reach cdnjs.
self.onmessage = async ({ data: { validator, schema, document } }) => {
  try {
    const response = await fetch(validator.src, { integrity: validator.integrity, mode: 'cors' });
    // The text was checked against its hash above.
    (0, eval)(await response.text());
    const Ajv = self[validator.global].default ?? self[validator.global];
    // The draft already chose the validator, so the declaration itself is dropped.
    const copy = typeof schema === 'object' ? { ...schema } : schema;
    delete copy.$schema;
    const ajv = new Ajv({ allErrors: true, strict: false, validateSchema: false, logger: false });
    // Ajv refuses a second copy of a definition it already holds, so use its own.
    const validate = (typeof copy.$id === 'string' && ajv.getSchema(copy.$id)) || ajv.compile(copy);
    const valid = validate(document);
    self.postMessage({ valid, errors: (validate.errors ?? []).slice(0, 100).map(({ instancePath, message, params }) => ({ instancePath, message, params })) });
  } catch (error) {
    self.postMessage({ failure: error.message });
  }
};
