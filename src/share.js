// A result as a link, for browsers without a system share sheet. It sits after the #,
// which browsers don't send to the server. Anyone holding the link can read the result.
import { base64Decode, base64Encode } from './lib/tools/encoding.js';

const PREFIX = '#shared=';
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
