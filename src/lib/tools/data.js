// jsyaml, Papa and JSON5 are the globals from their CDN scripts.
export function parseData(text, format, { jsyaml, Papa, JSON5 } = {}) {
  // JSON5, when given, also accepts comments, unquoted keys and trailing commas.
  if (format === 'json') return (JSON5 ?? JSON).parse(text);
  if (format === 'yaml') return jsyaml.load(text);
  if (format === 'csv') {
    const result = Papa.parse(text.replace(/(\r?\n)+$/, ''), { header: true, skipEmptyLines: true });
    // A single column has no delimiter to detect, which is not an error.
    const error = result.errors.find((e) => e.code !== 'UndetectableDelimiter');
    if (error) throw new Error(`CSV row ${(error.row ?? 0) + 2}: ${error.message}`);
    return result.data;
  }
  throw new Error(`Unknown format: ${format}`);
}

export function writeData(value, format, { jsyaml, Papa, minify = false } = {}) {
  if (format === 'json') return JSON.stringify(value, null, minify ? 0 : 2);
  if (format === 'yaml') return jsyaml.dump(value);
  if (format === 'csv') {
    const rows = Array.isArray(value) ? value : [value];
    if (!rows.every((row) => row && typeof row === 'object' && !Array.isArray(row))) throw new Error('CSV needs an object or a list of objects');
    const fields = [...new Set(rows.flatMap(Object.keys))];
    const cell = (v) => (v && typeof v === 'object' ? JSON.stringify(v) : v);
    // escapeFormulae stops spreadsheet programs running cells as formulas.
    return Papa.unparse({ fields, data: rows.map((row) => fields.map((f) => cell(row[f]))) }, { escapeFormulae: true });
  }
  throw new Error(`Unknown format: ${format}`);
}

export function convertData(text, from, to, libraries = {}) {
  return writeData(parseData(text, from, libraries), to, libraries);
}
