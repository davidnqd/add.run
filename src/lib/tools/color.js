// Colours are held as sRGB channels from 0 to 255.
const clamp = (v, max) => Math.min(max, Math.max(0, v));
const round = (v, places = 0) => Number(v.toFixed(places));
const toLinear = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const fromLinear = (c) => clamp(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055), 255);

function hslToRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return { r: f(0), g: f(8), b: f(4) };
}

function oklchToRgb(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180);
  const b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

// Reads #rgb, #rrggbb, rgb(), hsl() and oklch(). Alpha is not supported.
export function parseColor(input) {
  const text = String(input).trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const full = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    const [r, g, b] = full.match(/../g).map((pair) => parseInt(pair, 16));
    return { r, g, b };
  }
  const fn = /^(rgb|hsl|oklch)\(\s*([\d.]+)(%?)[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?\s*\)$/.exec(text);
  if (fn) {
    const [, kind, first, percent, second, third] = fn;
    const [x, y, z] = [first, second, third].map(Number);
    if ([x, y, z].every(Number.isFinite)) {
      if (kind === 'rgb' && !percent) return { r: clamp(x, 255), g: clamp(y, 255), b: clamp(z, 255) };
      if (kind === 'hsl') return hslToRgb(x % 360, clamp(y, 100) / 100, clamp(z, 100) / 100);
      if (kind === 'oklch') return oklchToRgb(percent ? x / 100 : x, y, z);
    }
  }
  throw new Error('Use #rrggbb, rgb(), hsl() or oklch()');
}

export function toHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export function toRgb({ r, g, b }) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

export function toHsl({ r, g, b }) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const delta = max - min;
  const l = (max + min) / 2;
  const s = delta ? delta / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !delta ? 0 : max === R ? ((G - B) / delta + 6) % 6 : max === G ? (B - R) / delta + 2 : (R - G) / delta + 4;
  return `hsl(${round(h * 60)}, ${round(s * 100)}%, ${round(l * 100)}%)`;
}

export function toOklch({ r, g, b }) {
  const [R, G, B] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bb);
  const h = C < 0.0002 ? 0 : (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360;
  return `oklch(${round(L, 4)} ${round(C, 4)} ${round(h, 2)})`;
}

// WCAG 2 contrast ratio and the levels it passes.
export function contrast(first, second) {
  const luminance = (color) => {
    const { r, g, b } = parseColor(color);
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  };
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  const ratio = (high + 0.05) / (low + 0.05);
  return { ratio: Math.floor(ratio * 100) / 100, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7, aaaLarge: ratio >= 4.5 };
}
