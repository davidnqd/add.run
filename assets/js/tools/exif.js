// Reads camera details from the Exif block of a JPEG, PNG or WebP file.
const TAGS = {
  0x010f: 'make', 0x0110: 'model', 0x0112: 'orientation', 0x0132: 'modified',
  0x9003: 'captured', 0x829a: 'exposureTime', 0x829d: 'fNumber', 0x8827: 'iso', 0x920a: 'focalLength',
};
const SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

function findTiff(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = (start, length) => bytes.subarray(start, Math.min(start + length, bytes.length));
  if (view.byteLength > 4 && view.getUint16(0) === 0xffd8) {
    for (let at = 2; at + 4 <= bytes.length && bytes[at] === 0xff;) {
      const marker = bytes[at + 1];
      if (marker === 0xda) break;
      const length = view.getUint16(at + 2);
      if (marker === 0xe1 && ascii(bytes, at + 4, 6) === 'Exif\0\0') return chunk(at + 10, length - 8);
      at += 2 + length;
    }
  } else if (ascii(bytes, 1, 3) === 'PNG') {
    for (let at = 8; at + 8 <= bytes.length;) {
      const length = view.getUint32(at);
      if (ascii(bytes, at + 4, 4) === 'eXIf') return chunk(at + 8, length);
      at += 12 + length;
    }
  } else if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    for (let at = 12; at + 8 <= bytes.length;) {
      const length = view.getUint32(at + 4, true);
      if (ascii(bytes, at, 4) === 'EXIF') {
        const body = chunk(at + 8, length);
        return ascii(body, 0, 6) === 'Exif\0\0' ? body.subarray(6) : body;
      }
      at += 8 + length + (length % 2);
    }
  } else {
    throw new Error('Not a JPEG, PNG or WebP file');
  }
  return null;
}

function readTiff(tiff) {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const order = ascii(tiff, 0, 2);
  if (order !== 'II' && order !== 'MM') throw new Error('The Exif data is damaged');
  const little = order === 'II';
  const u16 = (at) => view.getUint16(at, little);
  const u32 = (at) => view.getUint32(at, little);

  const readValue = (type, count, at) => {
    if (type === 2) return ascii(tiff, at, Math.min(count, 1024)).replace(/\0.*$/s, '').trim();
    const values = Array.from({ length: Math.min(count, 16) }, (_, i) => {
      const p = at + i * SIZES[type];
      if (type === 3) return u16(p);
      if (type === 4) return u32(p);
      if (type === 9) return view.getInt32(p, little);
      if (type === 5) return u32(p) / u32(p + 4);
      if (type === 10) return view.getInt32(p, little) / view.getInt32(p + 4, little);
      return view.getUint8(p);
    });
    return count === 1 ? values[0] : values;
  };

  // Returns tag => value. Entries pointing outside the file are skipped.
  const readDirectory = (offset) => {
    const entries = new Map();
    if (offset + 2 > view.byteLength) return entries;
    const total = u16(offset);
    for (let i = 0; i < total; i++) {
      const at = offset + 2 + i * 12;
      if (at + 12 > view.byteLength) break;
      const type = u16(at + 2);
      const count = u32(at + 4);
      const size = (SIZES[type] ?? 0) * count;
      const valueAt = size > 4 ? u32(at + 8) : at + 8;
      if (!size || valueAt + size > view.byteLength) continue;
      entries.set(u16(at), readValue(type, count, valueAt));
    }
    return entries;
  };

  const main = readDirectory(u32(4));
  const detail = main.has(0x8769) ? readDirectory(main.get(0x8769)) : new Map();
  const result = {};
  for (const [tag, value] of [...main, ...detail]) if (TAGS[tag]) result[TAGS[tag]] = value;

  const gps = main.has(0x8825) ? readDirectory(main.get(0x8825)) : new Map();
  const degrees = (value, ref, negative) => {
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) return undefined;
    const total = value[0] + value[1] / 60 + value[2] / 3600;
    return Number((ref === negative ? -total : total).toFixed(6));
  };
  const latitude = degrees(gps.get(2), gps.get(1), 'S');
  const longitude = degrees(gps.get(4), gps.get(3), 'W');
  if (latitude !== undefined && longitude !== undefined) result.gps = { latitude, longitude };
  return result;
}

// Returns null when the file carries no Exif block.
export function readExif(buffer) {
  const bytes = new Uint8Array(buffer);
  const tiff = findTiff(bytes);
  return tiff && tiff.length >= 8 ? readTiff(tiff) : null;
}
