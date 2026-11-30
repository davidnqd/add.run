import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import SparkMD5 from 'spark-md5';
import { calculators } from '../src/lib/calculators/index.js';
import { fileSize, formatOf, readFile } from '../src/lib/tools/files.js';

globalThis.SparkMD5 = SparkMD5;

// Files are read on the device, from a File like the one the browser hands over.
const BYTES = Uint8Array.from([0, 1, 2, 250, 255, 104, 105]);
const fileOf = (contents, name = 'download.bin') => new File([contents], name);
const modeOf = (id) => calculators.string.functions.find((mode) => mode.id === id);
const runWith = async (id, values, file) => Object.fromEntries(await modeOf(id).run(values, { file }));

for (const [name, algorithm] of [['MD5', 'md5'], ['SHA-256', 'sha256'], ['SHA-512', 'sha512']]) {
  test(`${name} of a file hashes its bytes`, async () => {
    const file = fileOf(BYTES);

    const rows = await runWith('hash', { input: '', operation: name, expected: '' }, file);

    assert.equal(rows[name], createHash(algorithm).update(BYTES).digest('hex'));
  });
}

for (const [name, expected, verdict] of [
  ['matches, whatever the letter case', createHash('sha256').update(BYTES).digest('hex').toUpperCase(), '✓ Matches the expected checksum'],
  ['does not match', 'deadbeef', '✗ Does not match the expected checksum'],
]) {
  test(`a file's checksum that ${name}`, async () => {
    const file = fileOf(BYTES);

    const rows = await runWith('hash', { input: '', operation: 'SHA-256', expected: ` ${expected} ` }, file);

    assert.equal(rows.Check, verdict);
  });
}

test('with no expected checksum there is no check', async () => {
  const file = fileOf(BYTES);

  const rows = await runWith('hash', { input: '', operation: 'SHA-256', expected: '' }, file);

  assert.deepEqual(Object.keys(rows), ['SHA-256']);
});

test('Base64 of a file encodes its bytes, not text', async () => {
  const file = fileOf(BYTES);

  const rows = await runWith('encode', { input: '', operation: 'base64-encode' }, file);

  assert.equal(rows.Base64, Buffer.from(BYTES).toString('base64'));
});

test('Count reads a file as text', async () => {
  const file = fileOf('one two\nthree', 'notes.txt');

  const rows = await runWith('count', { input: '' }, file);

  assert.deepEqual(rows, { Words: 3, Characters: 13, Lines: 2 });
});

test('the history line names the file, not its contents', () => {
  const file = fileOf(BYTES, 'ubuntu.iso');

  const line = modeOf('hash').expression({ input: '', operation: 'SHA-256' }, { file });

  assert.equal(line, 'SHA-256 of ubuntu.iso');
});

test('a file over the limit is refused with both sizes', async () => {
  const file = new File(['x'.repeat(2000)], 'big.txt');

  const reading = readFile(file, 'text', 1000);

  await assert.rejects(reading, /up to 1\.0 KB.*2\.0 KB/);
});

test('a file within the limit is read as text', async () => {
  const file = new File(['héllo'], 'a.txt');

  const contents = await readFile(file, 'text');

  assert.equal(contents, 'héllo');
});

for (const [bytes, expected] of [[512, '512 bytes'], [1500, '1.5 KB'], [6.1e9, '6.1 GB'], [250e6, '250 MB']]) {
  test(`${bytes} bytes reads as ${expected}`, () => {
    const given = bytes;

    const shown = fileSize(given);

    assert.equal(shown, expected);
  });
}

for (const [name, expected] of [['config.yml', 'yaml'], ['DATA.JSON', 'json'], ['list.csv', 'csv'], ['notes.txt', undefined], ['noextension', undefined]]) {
  test(`${name} is read as ${expected ?? 'no known format'}`, () => {
    const given = name;

    const format = formatOf(given);

    assert.equal(format, expected);
  });
}
