const DAY = 86400000;

// Accepts epoch seconds, epoch milliseconds or a date string.
export function parseTimestamp(value) {
  const text = String(value).trim();
  let date;
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const number = Number(text);
    // Seconds stay below 1e11 until the year 5138; larger values are milliseconds.
    date = new Date(Math.abs(number) < 1e11 ? number * 1000 : number);
  } else {
    date = new Date(text);
  }
  if (!text || Number.isNaN(date.getTime())) throw new Error('Not a recognised date or timestamp');
  return date;
}

export function describeTimestamp(date, { locale, timeZone } = {}) {
  return {
    seconds: Math.floor(date.getTime() / 1000),
    milliseconds: date.getTime(),
    iso: date.toISOString(),
    utc: date.toUTCString(),
    local: formatDate(date, { locale, timeZone }),
  };
}

export function formatDate(date, { locale, timeZone, dateStyle = 'full', timeStyle = 'long' } = {}) {
  return new Intl.DateTimeFormat(locale, { timeZone, dateStyle, timeStyle }).format(date);
}

export function formatRelative(date, now = new Date(), locale) {
  const seconds = (date - now) / 1000;
  const units = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
  const [unit, size] = units.find(([, s]) => Math.abs(seconds) >= s) ?? units.at(-1);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.trunc(seconds / size), unit);
}

// Calendar dates (YYYY-MM-DD) are handled in UTC so daylight saving can't shift them.
export function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  const date = match && new Date(Date.UTC(+match[1], match[2] - 1, +match[3]));
  if (!date || date.toISOString().slice(0, 10) !== match[0]) throw new Error('Use a real date written as YYYY-MM-DD');
  return date;
}

export const formatDay = (date) => date.toISOString().slice(0, 10);
const isWeekend = (date) => date.getUTCDay() % 6 === 0;

export function addDays(day, count) {
  return formatDay(new Date(parseDay(day).getTime() + count * DAY));
}

export const addWeeks = (day, count) => addDays(day, count * 7);

// Skips Saturdays and Sundays. Holidays are not considered.
export function addBusinessDays(day, count) {
  if (!Number.isInteger(count) || Math.abs(count) > 100000) throw new Error('Use a whole number of days, at most 100000');
  const date = parseDay(day);
  const step = Math.sign(count);
  for (let left = Math.abs(count); left > 0;) {
    date.setUTCDate(date.getUTCDate() + step);
    if (!isWeekend(date)) left--;
  }
  return formatDay(date);
}

// Business days counts the weekdays after the earlier date, up to and including the later one.
export function difference(from, to) {
  const start = parseDay(from);
  const end = parseDay(to);
  const days = Math.round((end - start) / DAY);
  const [low, high] = days < 0 ? [end, start] : [start, end];
  const span = Math.abs(days);
  let business = Math.floor(span / 7) * 5;
  for (let i = 1; i <= span % 7; i++) {
    if (!isWeekend(new Date(low.getTime() + (Math.floor(span / 7) * 7 + i) * DAY))) business++;
  }
  return { days, weeks: Math.trunc(days / 7), businessDays: business * Math.sign(days) || 0, ...calendarSpan(low, high) };
}

function calendarSpan(low, high) {
  let months = (high.getUTCFullYear() - low.getUTCFullYear()) * 12 + high.getUTCMonth() - low.getUTCMonth();
  // The 31st plus one month lands on the last day of a shorter month.
  const shifted = (count) => {
    const date = new Date(Date.UTC(low.getUTCFullYear(), low.getUTCMonth() + count, 1));
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(low.getUTCDate(), last));
    return date;
  };
  if (shifted(months) > high) months--;
  return { years: Math.floor(months / 12), months: months % 12, remainingDays: Math.round((high - shifted(months)) / DAY) };
}

export function age(birthday, today) {
  if (parseDay(birthday) > parseDay(today)) throw new Error('The birthday is in the future');
  return difference(birthday, today).years;
}

export function countdown(target, now = new Date()) {
  const total = Math.max(0, parseTimestamp(target) - now);
  return {
    days: Math.floor(total / DAY),
    hours: Math.floor(total / 3600000) % 24,
    minutes: Math.floor(total / 60000) % 60,
    seconds: Math.floor(total / 1000) % 60,
  };
}

// Wall-clock fields of an instant in a zone, expressed as if they were UTC milliseconds.
function wallClock(instant, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(instant).map((part) => [part.type, part.value]));
  const date = new Date(0);
  date.setUTCFullYear(parts.era === 'BC' ? 1 - parts.year : Number(parts.year), parts.month - 1, Number(parts.day));
  date.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second), new Date(instant).getUTCMilliseconds());
  return date.getTime();
}

export const offsetAt = (instant, timeZone) => wallClock(instant, timeZone) - new Date(instant).getTime();

// The instant at which a zone's clocks show this time. A repeated time gives the earlier
// instant; a time that daylight saving jumps over moves forward and is marked skipped.
export function zonedInstant(wallMilliseconds, timeZone) {
  const offsets = [-DAY, DAY].map((shift) => offsetAt(wallMilliseconds + shift, timeZone));
  const matches = offsets.map((offset) => wallMilliseconds - offset)
    .filter((instant) => wallClock(instant, timeZone) === wallMilliseconds);
  return matches.length
    ? { date: new Date(Math.min(...matches)), skipped: false }
    : { date: new Date(wallMilliseconds - offsets[0]), skipped: true };
}

// Epoch numbers and times with an offset are absolute. Other ISO 8601 times are read in the zone.
export function parseInZone(value, timeZone) {
  const text = String(value).trim();
  if (/^-?\d+(\.\d+)?$/.test(text) || /T.*(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return parseTimestamp(text);
  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (!match) throw new Error('Use Unix time or ISO 8601, such as 2026-11-29T12:00');
  const [, day, hour = 0, minute = 0, second = 0] = match;
  if (hour > 23 || minute > 59 || second > 59) throw new Error('That time of day does not exist');
  const wall = parseDay(day).getTime() + ((hour * 60 + Number(minute)) * 60 + Number(second)) * 1000;
  return zonedInstant(wall, timeZone).date;
}

export function isoInZone(date, timeZone) {
  const offset = Math.round(offsetAt(date, timeZone) / 60000);
  const local = new Date(date.getTime() + offset * 60000).toISOString().slice(0, -1).replace(/\.000$/, '');
  const pad = (number) => String(Math.floor(number)).padStart(2, '0');
  return `${local}${offset < 0 ? '-' : '+'}${pad(Math.abs(offset) / 60)}:${pad(Math.abs(offset) % 60)}`;
}

export const dayInZone = (date, timeZone) => formatDay(new Date(wallClock(date, timeZone)));
