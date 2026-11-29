// A calculator's fields as plain data: starting values and what is still missing.
export const SEGMENTS = 4;
export const resolve = (value) => (typeof value === 'function' ? value() : value);

export function startingValues(mode, given = {}) {
  return Object.fromEntries(mode.fields.map((field) => {
    const options = field.options ? resolve(field.options) : null;
    const start = resolve(field.value) ?? options?.[0] ?? '';
    // A field may bring a value saved in an older form up to date.
    const saved = given[field.id];
    const wanted = typeof saved === 'string' && field.upgrade ? field.upgrade(saved) : saved;
    const usable = typeof wanted === 'string' && (!options || options.includes(wanted));
    return [field.id, usable ? wanted : start];
  }));
}

export const missingField = (mode, values) => mode.fields.find((field) => !field.optional && !values[field.id]);

const TYPED = ['textarea', 'autotext', 'text', 'keypad', undefined];
const MULTILINE = ['textarea', 'autotext'];

// Rows an auto-growing box needs for its text.
export const rowsFor = (text, most = 10) => Math.min(most, String(text).split('\n').length);
export const takesQuery = (mode) => (mode.noQuery ? undefined : mode.fields.find((field) => TYPED.includes(field.type)));

// The field a result can be put back into: only when there is one result and one obvious,
// required or main input. A single-line input would silently drop line breaks.
export function reuseTarget(mode, rows) {
  // A mode with several boxes names the one that takes a result.
  const typed = mode.fields.filter((field) => (mode.main ? field.id === mode.main : TYPED.includes(field.type)));
  if (typed.length !== 1 || rows.length !== 1) return null;
  const [field] = typed;
  if (!MULTILINE.includes(field.type) && /[\r\n]/.test(String(rows[0][1]))) return null;
  return field;
}

export const asText = (rows) => (rows.length === 1 ? String(rows[0][1]) : rows.map(([label, value]) => `${label}: ${value}`).join('\n'));
