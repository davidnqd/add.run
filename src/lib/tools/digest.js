import { bytesToHex, toBytes } from './encoding.js';

export const SHA_ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
// Files are read into memory whole.
export const MAX_FILE_BYTES = 200 * 1024 * 1024;

export async function digest(algorithm, value) {
  if (!SHA_ALGORITHMS.includes(algorithm)) throw new Error(`Unsupported algorithm: ${algorithm}`);
  return bytesToHex(await crypto.subtle.digest(algorithm, toBytes(value)));
}

// MD5 is included when SparkMD5, the global from the spark-md5 CDN script, is given.
export async function digestFile(file, SparkMD5) {
  if (file.size > MAX_FILE_BYTES) throw new Error('Files up to 200 MB are supported');
  const buffer = await file.arrayBuffer();
  const result = SparkMD5 ? { MD5: SparkMD5.ArrayBuffer.hash(buffer) } : {};
  for (const algorithm of SHA_ALGORITHMS) result[algorithm] = await digest(algorithm, buffer);
  return result;
}
