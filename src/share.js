// A result as a link, for browsers without a system share sheet. It sits after the #,
// which browsers don't send to the server. Anyone holding the link can read the result.
import { base64Decode, base64Encode } from './lib/tools/encoding.js';
import { resolve } from './form.js';

const PREFIX = '#shared=';
const OPEN = '#open=';
export const LINK_LIMIT = 8000;

// null when the result is too long for a link people can pass around.
export function shareLink(base, { expression = '', rows }) {
  const link = `${base}${PREFIX}${base64Encode(JSON.stringify([expression, rows]), { urlSafe: true })}`;
  return link.length <= LINK_LIMIT ? link : null;
}

// Anyone can write such a link, so only plain text and numbers are accepted.
export function readShared(hash) {
  if (!hash.startsWith(PREFIX) || hash.length > LINK_LIMIT) return null;
  try {
    const [expression, rows] = JSON.parse(base64Decode(hash.slice(PREFIX.length)));
    const plain = (value) => typeof value === 'string' || typeof value === 'number';
    const valid = typeof expression === 'string' && Array.isArray(rows) && rows.length > 0
      && rows.every((row) => Array.isArray(row) && row.length === 2 && row.every(plain));
    return valid ? { expression, rows } : null;
  } catch {
    return null;
  }
}

// A mode lists in `shared` the inputs that may travel in a link, so it reopens running.
const FORMATS = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  'datetime-local': /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/,
};

function allowed(mode, values) {
  if (!mode?.shared?.length || !values || typeof values !== 'object') return null;
  const picked = {};
  for (const id of mode.shared) {
    const field = mode.fields.find((item) => item.id === id);
    const value = values[id];
    if (!field || typeof value !== 'string' || value.length > 100) return null;
    if (field.options && !resolve(field.options).includes(value)) return null;
    if (FORMATS[field.type] && !FORMATS[field.type].test(value)) return null;
    picked[id] = value;
  }
  return picked;
}

// null when the mode shares no inputs.
export function openLink(base, mode, values) {
  const picked = allowed(mode, values);
  return picked && `${base}${OPEN}${base64Encode(JSON.stringify([mode.id, picked]), { urlSafe: true })}`;
}

// Anyone can write such a link, so only a known mode's listed inputs, in their own form, are taken.
export function readOpen(hash, calculator) {
  if (!hash.startsWith(OPEN) || hash.length > LINK_LIMIT) return null;
  try {
    const [id, values] = JSON.parse(base64Decode(hash.slice(OPEN.length)));
    const mode = calculator.functions.find((item) => item.id === id);
    const picked = allowed(mode, values);
    return picked && { mode: mode.id, values: picked };
  } catch {
    return null;
  }
}
