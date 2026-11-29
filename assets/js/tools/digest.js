import { bytesToHex, toBytes } from './encoding.js';

export const SHA_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
// crypto.subtle reads the whole input into memory.
export const MAX_FILE_BYTES = 200 * 1024 * 1024;

export async function digest(algorithm, value) {
  if (!SHA_ALGORITHMS.includes(algorithm)) throw new Error(`Unsupported algorithm: ${algorithm}`);
  return bytesToHex(await crypto.subtle.digest(algorithm, toBytes(value)));
}
