import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import jsyaml from 'js-yaml';
import Papa from 'papaparse';
import * as Diff from 'diff';
import qrcode from 'qrcode-generator';
import cronstrue from 'cronstrue';
import SparkMD5 from 'spark-md5';
import * as time from '../src/lib/tools/time.js';
import { explainCron, nextRuns, parseCron } from '../src/lib/tools/cron.js';
import { decodeJwt } from '../src/lib/tools/jwt.js';
import { password, randomBelow, uuidv4, uuidv7 } from '../src/lib/tools/generate.js';
import * as enc from '../src/lib/tools/encoding.js';
import { digestFile } from '../src/lib/tools/digest.js';
import { readExif } from '../src/lib/tools/exif.js';
import { clampCrop, targetSize } from '../src/lib/tools/image.js';
import * as color from '../src/lib/tools/color.js';
import { convertData } from '../src/lib/tools/data.js';
import { replaceText, runRegex } from '../src/lib/tools/regex.js';
import { diffText } from '../src/lib/tools/diff.js';
import * as words from '../src/lib/tools/text.js';
import { convertBase, convertUnit } from '../src/lib/tools/units.js';
import { qrSvg } from '../src/lib/tools/codes.js';

// One test per row: [name, act, expected]. The row is the arrangement.
const returns = (rows) => {
  for (const [name, act, expected] of rows) {
    test(name, async () => {
      const actual = await act();

      assert.deepEqual(actual, expected);
    });
  }
};
const throws = (rows) => {
  for (const [name, act, error] of rows) {
    test(name, () => {
      const call = () => act();

      assert.throws(call, error);
    });
  }
};
const matches = (rows) => {
  for (const [name, act, pattern] of rows) {
    test(name, () => {
      const actual = act();

      assert.match(actual, pattern);
    });
  }
};

returns([
  ['epoch seconds', () => time.parseTimestamp('1700000000').toISOString(), '2023-11-14T22:13:20.000Z'],
  ['epoch milliseconds', () => time.parseTimestamp('1700000000000').getTime(), 1700000000000],
  ['ISO form of a timestamp', () => time.describeTimestamp(new Date(0)).iso, '1970-01-01T00:00:00.000Z'],
  ['relative time', () => time.formatRelative(new Date(0), new Date(3 * 3600000), 'en'), '3 hours ago'],
  ['adding a day across a leap day', () => time.addDays('2024-02-28', 1), '2024-02-29'],
  ['adding a week across a year', () => time.addWeeks('2024-12-30', 1), '2025-01-06'],
  ['a business day after Friday', () => time.addBusinessDays('2026-11-27', 1), '2026-11-30'],
  ['a business day before Monday', () => time.addBusinessDays('2026-11-30', -1), '2026-11-27'],
  ['business days in a week', () => time.difference('2026-11-27', '2026-12-04').businessDays, 5],
  ['business days backwards', () => time.difference('2026-12-04', '2026-11-27').businessDays, -5],
  ['a weekend has no business days', () => time.difference('2026-11-28', '2026-11-29').businessDays, 0],
  ['a month from the 31st', () => { const d = time.difference('2024-01-31', '2024-03-01'); return [d.days, d.months, d.remainingDays]; }, [30, 1, 1]],
  ['age of a leap-day birthday', () => time.age('2000-02-29', '2025-02-28'), 25],
  ['age the day before a birthday', () => time.age('2000-06-15', '2025-06-14'), 24],
  ['countdown parts', () => time.countdown('1970-01-02T01:01:01Z', new Date(0)), { days: 1, hours: 1, minutes: 1, seconds: 1 }],
]);
matches([
  ['formatting in a time zone', () => time.formatDate(new Date(0), { locale: 'en-US', timeZone: 'Asia/Tokyo' }), /9:00/],
]);
throws([
  ['an empty timestamp', () => time.parseTimestamp(''), /recognised/],
  ['a wordy timestamp', () => time.parseTimestamp('soon'), /recognised/],
  ['a date that does not exist', () => time.parseDay('2025-02-29'), /real date/],
]);

const SUNDAY = new Date('2026-11-29T00:00:00Z');
const runs = (expression, count = 2) => nextRuns(expression, { from: SUNDAY, count, timeZone: 'UTC' }).map((d) => d.toISOString().slice(0, 16));
returns([
  ['cron steps', () => runs('*/15 * * * *'), ['2026-11-29T00:15', '2026-11-29T00:30']],
  ['cron weekday names', () => runs('0 9 * * mon-fri'), ['2026-11-30T09:00', '2026-12-01T09:00']],
  ['cron matches either day field', () => runs('0 0 13 * 5'), ['2026-12-04T00:00', '2026-12-11T00:00']],
  ['cron waits for a leap day', () => runs('0 0 29 2 *', 1), ['2028-02-29T00:00']],
  ['cron date that never occurs', () => runs('0 0 31 2 *'), []],
  ['cron in a named zone', () => nextRuns('30 8 * * *', { from: SUNDAY, count: 1, timeZone: 'Asia/Tokyo' })[0].toISOString(), '2026-11-29T23:30:00.000Z'],
]);
matches([['cron in words', () => explainCron('0 9 * * 1-5', cronstrue), /09:00.*Monday through Friday/]]);
throws(['* * * *', '60 * * * *', '*/0 * * * *', '5-1 * * * *'].map((bad) => [`cron rejects ${bad}`, () => parseCron(bad), Error]));

const part = (value) => enc.base64Encode(JSON.stringify(value), { urlSafe: true });
returns([
  ['JWT decoding never claims verification', () => decodeJwt(`Bearer ${part({ alg: 'HS256' })}.${part({ sub: 'é' })}.sig`),
    { header: { alg: 'HS256' }, payload: { sub: 'é' }, signature: 'sig', verified: false }],
]);
throws([
  ['JWT with two parts', () => decodeJwt('a.b'), /three parts/],
  ['JWT that is not JSON', () => decodeJwt('a.b.c'), /header/],
]);

matches([
  ['UUID version 4', () => uuidv4(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/],
  ['UUID version 7 starts with its timestamp', () => uuidv7(0x0123456789ab), /^01234567-89ab-7[0-9a-f]{3}-[89ab]/],
  ['digit-only password', () => password(8, ['digits']), /^\d{8}$/],
  ['password uses every set', () => password(24), /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{24}$/],
]);
returns([
  ['UUID version 7 sorts by time', () => uuidv7(1000) < uuidv7(2000), true],
  ['random values stay below the bound', () => Array.from({ length: 200 }, () => randomBelow(3)).every((n) => n < 3), true],
]);
throws([
  ['password shorter than its sets', () => password(2), /Length/],
  ['password with no sets', () => password(10, []), /character set/],
]);

returns([
  ['text to hex', () => enc.bytesToHex('hé'), '68c3a9'],
  ['hex to text', () => enc.fromBytes(enc.hexToBytes('68 c3 a9')), 'hé'],
  ['URL round trip', () => enc.urlDecode(enc.urlEncode('a b&c')), 'a b&c'],
]);
throws([['odd-length hex', () => enc.hexToBytes('abc'), /hexadecimal/]]);

const DATA = Buffer.from([0, 255, 128, 10]);
for (const [name, algorithm] of [['MD5', 'md5'], ['SHA-256', 'sha256']]) {
  test(`${name} of a binary file`, async () => {
    const file = new Blob([DATA]);

    const result = await digestFile(file, SparkMD5);

    assert.equal(result[name], createHash(algorithm).update(DATA).digest('hex'));
  });
}

// A little-endian TIFF block with one text tag and a GPS directory.
function sampleTiff() {
  const b = Buffer.alloc(140);
  b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4);
  const entry = (at, tag, type, count, value) => {
    b.writeUInt16LE(tag, at); b.writeUInt16LE(type, at + 2); b.writeUInt32LE(count, at + 4);
    if (typeof value === 'string') b.write(value, at + 8); else b.writeUInt32LE(value, at + 8);
  };
  b.writeUInt16LE(2, 8);
  entry(10, 0x010f, 2, 4, 'Cam\0');
  entry(22, 0x8825, 4, 1, 38);
  b.writeUInt16LE(4, 38);
  entry(40, 1, 2, 2, 'S\0');
  entry(52, 2, 5, 3, 92);
  entry(64, 3, 2, 2, 'E\0');
  entry(76, 4, 5, 3, 116);
  [[33, 52, 0], [151, 12, 0]].forEach((parts, row) => parts.forEach((v, i) => {
    b.writeUInt32LE(v, 92 + row * 24 + i * 8); b.writeUInt32LE(1, 96 + row * 24 + i * 8);
  }));
  return b;
}
const TIFF = sampleTiff();
const buffer = (...parts) => new Uint8Array(Buffer.concat(parts.map((p) => Buffer.from(p, 'binary')))).buffer;
const sized = (write) => { const b = Buffer.alloc(write === 'writeUInt16BE' ? 2 : 4); b[write](write === 'writeUInt16BE' ? TIFF.length + 8 : TIFF.length); return b; };
const jpeg = () => buffer([0xff, 0xd8, 0xff, 0xe1], sized('writeUInt16BE'), 'Exif\0\0', TIFF, [0xff, 0xd9]);
const png = () => buffer('\x89PNG\r\n\x1a\n', sized('writeUInt32BE'), 'eXIf', TIFF, [0, 0, 0, 0]);
const webp = () => buffer('RIFF\0\0\0\0WEBPEXIF', sized('writeUInt32LE'), TIFF);
const CAMERA = { make: 'Cam', gps: { latitude: -33.866667, longitude: 151.2 } };
returns([
  ['EXIF from JPEG', () => readExif(jpeg()), CAMERA],
  ['EXIF from PNG', () => readExif(png()), CAMERA],
  ['EXIF from WebP', () => readExif(webp()), CAMERA],
  ['JPEG without EXIF', () => readExif(buffer([0xff, 0xd8, 0xff, 0xd9, 0, 0])), null],
]);
throws([['EXIF from another file type', () => readExif(new ArrayBuffer(16)), /JPEG/]]);

test('truncated files never crash with a range error', () => {
  const whole = jpeg();

  const unexpected = [];
  for (let end = 12; end < whole.byteLength; end++) {
    try { readExif(whole.slice(0, end)); } catch (error) { if (!/Exif|JPEG/.test(error.message)) unexpected.push([end, error.message]); }
  }

  assert.deepEqual(unexpected, []);
});

returns([
  ['image width keeps the aspect ratio', () => targetSize({ width: 400, height: 200 }, { width: 100 }), { width: 100, height: 50 }],
  ['crop stays inside the image', () => clampCrop({ width: 10, height: 10 }, { x: 8, y: -2, width: 5, height: 5 }), { x: 8, y: 0, width: 2, height: 5 }],
]);
throws([['oversized image', () => targetSize({ width: 10, height: 10 }, { width: 99999 }), /16384/]]);

const RED = { r: 255, g: 0, b: 0 };
const roundTrip = (hex, format) => color.toHex(color.parseColor(format(color.parseColor(hex))));
returns([
  ['short hex', () => color.parseColor('#f00'), RED],
  ['to RGB', () => color.toRgb(RED), 'rgb(255, 0, 0)'],
  ['to HSL', () => color.toHsl(RED), 'hsl(0, 100%, 50%)'],
  ['to OKLCH', () => color.toOklch(RED), 'oklch(0.628 0.2577 29.23)'],
  ['from HSL', () => color.toHex(color.parseColor('hsl(120, 100%, 25%)')), '#008000'],
  ...['#5a965a', '#000000', '#ffffff', '#123456'].flatMap((hex) => [
    [`RGB round trip of ${hex}`, () => roundTrip(hex, color.toRgb), hex],
    [`OKLCH round trip of ${hex}`, () => roundTrip(hex, color.toOklch), hex],
  ]),
  ['black on white contrast', () => color.contrast('#000', '#fff'), { ratio: 21, aa: true, aaLarge: true, aaa: true, aaaLarge: true }],
  ['grey on white fails AA', () => color.contrast('#777', '#fff').aa, false],
]);
throws([['unknown color', () => color.parseColor('red-ish'), Error]]);

const libraries = { jsyaml, Papa };
returns([
  ['CSV to JSON', () => convertData('a,b\n1,"x,y"\n', 'csv', 'json', { ...libraries, minify: true }), '[{"a":"1","b":"x,y"}]'],
  ['JSON to CSV with uneven rows', () => convertData('[{"a":1},{"b":{"c":2}}]', 'json', 'csv', libraries), 'a,b\r\n1,\r\n,"{""c"":2}"'],
  ['one-column CSV to YAML', () => convertData('name\nx\n', 'csv', 'yaml', libraries), '- name: x\n'],
]);
matches([['CSV formulae are escaped', () => convertData('[{"a":"=1+1"}]', 'json', 'csv', libraries), /'=1\+1/]]);
throws([
  ['short CSV row', () => convertData('a,b\n1\n', 'csv', 'json', libraries), /row 2/],
  ['numbers as CSV', () => convertData('[1]', 'json', 'csv', libraries), /CSV needs/],
]);

returns([
  ['regex named groups', () => runRegex('(?<n>\\d)', 'g', 'a1b2').map((m) => [m.index, m.named.n]), [[1, '1'], [3, '2']]],
  ['regex without g stops at one', () => runRegex('\\d', '', '12').length, 1],
  ['empty regex terminates', () => runRegex('', 'g', 'ab').length, 3],
  ['line diff', () => diffText('a\nb\n', 'a\nc\n', Diff), [{ type: 'same', line: 'a' }, { type: 'removed', line: 'b' }, { type: 'added', line: 'c' }]],
  ['text counts', () => words.countText("It's a test.\nTwo 😀"), { words: 4, characters: 18, charactersNoSpaces: 14, lines: 2, readingMinutes: 1 }],
  ['empty text has no lines', () => words.countText('').lines, 0],
  ['camel case', () => words.toCamelCase('parse HTML string_now'), 'parseHtmlStringNow'],
  ['snake case', () => words.toSnakeCase('parseHTMLString'), 'parse_html_string'],
  ['kebab case', () => words.toKebabCase('Éclair Tart 2'), 'éclair-tart-2'],
]);
throws([['broken regex', () => runRegex('(', '', ''), SyntaxError]]);

returns([
  ['decimal to hex', () => convertBase('255', 10, 16), 'ff'],
  ['negative binary', () => convertBase('-0b1010', 2, 10), '-10'],
  ['large numbers', () => convertBase('ffffffffffffffffff', 16, 10), '4722366482869645213695'],
  ['px to rem', () => convertUnit(32, 'px', 'rem'), 2],
  ['KiB to bytes', () => convertUnit(1, 'KiB', 'B'), 1024],
  ['inches to cm', () => convertUnit(1, 'in', 'cm'), 2.54],
  ['Celsius to Fahrenheit', () => convertUnit(100, 'C', 'F'), 212],
]);
throws([
  ['digit outside the base', () => convertBase('12', 2, 10), /base 2/],
  ['length to bytes', () => convertUnit(1, 'm', 'B'), /convert/],
  ['empty unit value', () => convertUnit('', 'm', 'cm'), /number/],
  ['empty QR text', () => qrSvg('', qrcode), /Enter/],
  ['oversized QR text', () => qrSvg('x'.repeat(5000), qrcode), /Too much/],
]);
matches([['QR code SVG', () => qrSvg('héllo', qrcode), /^<svg[^]*<\/svg>$/]]);

returns([
  ['replaces every match as plain text', () => replaceText('a.b a.b axb', 'a.b', 'c'), { text: 'c c axb', count: 2 }],
  ['keeps $ in a plain replacement', () => replaceText('x', 'x', '$1$&').text, '$1$&'],
  ['ignores case when asked', () => replaceText('Cat cat', 'cat', 'dog', { ignoreCase: true }), { text: 'dog dog', count: 2 }],
  ['uses groups in a regular expression', () => replaceText('2026-11', '(\\d+)-(\\d+)', '$2/$1', { regex: true }).text, '11/2026'],
  ['reports no matches', () => replaceText('abc', 'z', 'y'), { text: 'abc', count: 0 }],
  ['replaces with nothing', () => replaceText('a b c', ' ', '').text, 'abc'],
]);
throws([
  ['nothing to find', () => replaceText('a', '', 'b'), /find/],
  ['a broken pattern', () => replaceText('a', '(', 'b', { regex: true }), SyntaxError],
]);
