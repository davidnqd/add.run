// Reads a chosen or dropped file on this device. Nothing is uploaded.
import { MAX_FILE_BYTES } from './digest.js';

const UNITS = ['bytes', 'KB', 'MB', 'GB'];

export function fileSize(bytes) {
  let size = bytes;
  let unit = 0;
  while (size >= 1000 && unit < UNITS.length - 1) {
    size /= 1000;
    unit++;
  }
  return unit ? `${size.toFixed(size < 10 ? 1 : 0)} ${UNITS[unit]}` : `${bytes} bytes`;
}

// The whole file, as bytes or as UTF-8 text. Files are held in memory, so there is a limit.
export async function readFile(file, as = 'bytes', limit = MAX_FILE_BYTES) {
  if (file.size > limit) throw new Error(`Files up to ${fileSize(limit)} are supported here; this one is ${fileSize(file.size)}`);
  return as === 'text' ? file.text() : file.arrayBuffer();
}

// The Data format a file name suggests, if any.
export function formatOf(name) {
  const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return { json: 'json', yaml: 'yaml', yml: 'yaml', csv: 'csv' }[extension];
}
