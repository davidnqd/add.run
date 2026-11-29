import { base64Decode } from './encoding.js';

// Decodes only. The signature is NOT verified, so the contents can't be trusted.
export function decodeJwt(token) {
  const parts = String(token).trim().replace(/^Bearer\s+/i, '').split('.');
  if (parts.length !== 3) throw new Error('A JWT has three parts separated by dots (encrypted tokens are not supported)');
  const decode = (part, name) => {
    try {
      return JSON.parse(base64Decode(part));
    } catch {
      throw new Error(`The ${name} is not Base64URL-encoded JSON`);
    }
  };
  return { header: decode(parts[0], 'header'), payload: decode(parts[1], 'payload'), signature: parts[2], verified: false };
}
