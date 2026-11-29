import { bytesToHex } from './encoding.js';

const format = (bytes) => bytesToHex(bytes).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');

function stamp(bytes, version) {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  return format(bytes);
}

export const uuidv4 = () => stamp(crypto.getRandomValues(new Uint8Array(16)), 4);

// Version 7: 48-bit millisecond timestamp, then random bits.
export function uuidv7(now = Date.now()) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i++) bytes[i] = Math.floor(now / 2 ** (8 * (5 - i))) % 256;
  return stamp(bytes, 7);
}

// Uniform integer in [0, bound) by rejecting values that would bias the result.
export function randomBelow(bound) {
  const limit = Math.floor(2 ** 32 / bound) * bound;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer); while (buffer[0] >= limit);
  return buffer[0] % bound;
}

export const CHARACTER_SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
};

export function password(length = 20, sets = Object.keys(CHARACTER_SETS)) {
  const chosen = sets.map((name) => CHARACTER_SETS[name]);
  if (!chosen.length || chosen.includes(undefined)) throw new Error('Choose at least one known character set');
  if (!Number.isInteger(length) || length < chosen.length || length > 1024) throw new Error(`Length must be between ${chosen.length} and 1024`);
  const alphabet = chosen.join('');
  // Redraw the whole password until every chosen set appears, which keeps it uniform.
  for (;;) {
    const result = Array.from({ length }, () => alphabet[randomBelow(alphabet.length)]).join('');
    if (chosen.every((set) => [...result].some((c) => set.includes(c)))) return result;
  }
}
