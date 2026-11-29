// A calculator's fields as plain data: starting values and what is still missing.
export const SEGMENTS = 4;
export const resolve = (value) => (typeof value === 'function' ? value() : value);

export function startingValues(mode, given = {}) {
  return Object.fromEntries(mode.fields.map((field) => {
    const options = field.options ? resolve(field.options) : null;
    const start = resolve(field.value) ?? options?.[0] ?? '';
    const wanted = given[field.id];
    const usable = typeof wanted === 'string' && (!options || options.includes(wanted));
    return [field.id, usable ? wanted : start];
  }));
}

export const missingField = (mode, values) => mode.fields.find((field) => !field.optional && !values[field.id]);

export const takesQuery = (mode) => mode.fields.find((field) => ['textarea', 'text', 'keypad', undefined].includes(field.type));

export const asText = (rows) => (rows.length === 1 ? String(rows[0][1]) : rows.map(([label, value]) => `${label}: ${value}`).join('\n'));
