const PREFIXES = { 2: '0b', 8: '0o', 16: '0x', 10: '' };

// Whole numbers of any size, in base 2, 8, 10 or 16.
export function convertBase(value, from, to) {
  if (!(from in PREFIXES) || !(to in PREFIXES)) throw new Error('Bases are 2, 8, 10 or 16');
  let text = String(value).trim().replace(/[_\s]/g, '').toLowerCase();
  const negative = text.startsWith('-');
  if (negative) text = text.slice(1);
  if (PREFIXES[from] && text.startsWith(PREFIXES[from])) text = text.slice(2);
  const digits = '0123456789abcdef'.slice(0, from);
  if (!text || [...text].some((c) => !digits.includes(c))) throw new Error(`Not a base ${from} whole number`);
  const number = [...text].reduce((total, c) => total * BigInt(from) + BigInt(digits.indexOf(c)), 0n);
  return (negative && number ? '-' : '') + number.toString(to);
}

// Each factor is the size of one unit in the group's base unit.
export const UNITS = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  bytes: { B: 1, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 },
};
const TEMPERATURE = {
  C: [(c) => c, (c) => c],
  F: [(f) => (f - 32) * 5 / 9, (c) => c * 9 / 5 + 32],
  K: [(k) => k - 273.15, (c) => c + 273.15],
};

export function convertUnit(value, from, to, { rootPx = 16 } = {}) {
  const number = Number(value);
  if (String(value).trim() === '' || !Number.isFinite(number)) throw new Error('Not a number');
  if (TEMPERATURE[from] && TEMPERATURE[to]) return TEMPERATURE[to][1](TEMPERATURE[from][0](number));
  const css = { px: 1, rem: rootPx };
  const group = [...Object.values(UNITS), css].find((units) => from in units && to in units);
  if (!group) throw new Error(`Can't convert ${from} to ${to}`);
  return number * group[from] / group[to];
}
