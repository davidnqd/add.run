const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const toBytes = (value) => (typeof value === 'string' ? encoder.encode(value) : new Uint8Array(value));
export const fromBytes = (bytes) => decoder.decode(bytes);

export function bytesToHex(bytes) {
  return Array.from(toBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex) {
  const clean = hex.replace(/\s+/g, '').replace(/^0x/i, '');
  if (clean.length % 2 || /[^0-9a-f]/i.test(clean)) throw new Error('Not a hexadecimal string with an even number of digits');
  return Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

// Eight bits for each UTF-8 byte, separated by spaces.
export function bytesToBinary(bytes) {
  return Array.from(toBytes(bytes), (b) => b.toString(2).padStart(8, '0')).join(' ');
}

export function binaryToBytes(binary) {
  const clean = binary.replace(/\s+/g, '');
  if (clean.length % 8 || /[^01]/.test(clean)) throw new Error('Not binary in whole groups of eight bits');
  return Uint8Array.from(clean.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

export function base64Encode(value, { urlSafe = false } = {}) {
  const bytes = toBytes(value);
  let binary = '';
  // Chunked so large files don't overflow the argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const result = btoa(binary);
  return urlSafe ? result.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : result;
}

export function base64ToBytes(value) {
  const clean = value.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  let binary;
  try {
    binary = atob(clean);
  } catch {
    throw new Error('Not a valid Base64 string');
  }
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export const base64Decode = (value) => fromBytes(base64ToBytes(value));
export const urlEncode = (value) => encodeURIComponent(value);
export const urlDecode = (value) => decodeURIComponent(value);
