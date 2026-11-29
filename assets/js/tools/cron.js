// Five-field cron: minute, hour, day of month, month, day of week.
const FIELDS = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'] },
  { name: 'day of week', min: 0, max: 7, names: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
];

function parseField(text, { name, min, max, names }) {
  const fail = () => { throw new Error(`Invalid ${name}: ${text}`); };
  const number = (token) => {
    const index = names?.indexOf(token.toLowerCase()) ?? -1;
    const value = index >= 0 ? index + min : /^\d+$/.test(token) ? Number(token) : NaN;
    return value >= min && value <= max ? value : fail();
  };
  const values = new Set();
  for (const part of text.split(',')) {
    const [range, step, extra] = part.split('/');
    if (extra !== undefined || (step !== undefined && !/^[1-9]\d*$/.test(step))) fail();
    let from = min;
    let to = max;
    if (range !== '*') {
      const [a, b, more] = range.split('-');
      if (more !== undefined) fail();
      from = number(a);
      to = b !== undefined ? number(b) : step !== undefined ? max : from;
    }
    if (from > to) fail();
    for (let v = from; v <= to; v += Number(step ?? 1)) values.add(v);
  }
  return values;
}

export function parseCron(expression) {
  const parts = String(expression).trim().split(/\s+/);
  if (parts.length !== 5) throw new Error('A cron expression has five fields: minute hour day month weekday');
  const [minute, hour, day, month, weekday] = parts.map((part, i) => parseField(part, FIELDS[i]));
  if (weekday.has(7)) weekday.add(0);
  // As in cron: if both day fields are restricted, either one may match.
  return { minute, hour, day, month, weekday, anyDay: parts[2].startsWith('*'), anyWeekday: parts[4].startsWith('*') };
}

// utc: true reads the schedule as UTC, otherwise as the browser's local time.
export function nextRuns(expression, { from = new Date(), count = 5, utc = false } = {}) {
  const cron = parseCron(expression);
  // Walk wall-clock time using UTC arithmetic, then convert each match.
  const wall = new Date(utc ? from.getTime() : from.getTime() - from.getTimezoneOffset() * 60000);
  wall.setUTCSeconds(0, 0);
  wall.setUTCMinutes(wall.getUTCMinutes() + 1);
  const limit = wall.getUTCFullYear() + 9;
  const runs = [];
  while (runs.length < count && wall.getUTCFullYear() < limit) {
    const dayMatches = cron.day.has(wall.getUTCDate());
    const weekdayMatches = cron.weekday.has(wall.getUTCDay());
    const dateMatches = cron.anyDay || cron.anyWeekday ? dayMatches && weekdayMatches : dayMatches || weekdayMatches;
    if (!cron.month.has(wall.getUTCMonth() + 1)) {
      wall.setUTCMonth(wall.getUTCMonth() + 1, 1);
      wall.setUTCHours(0, 0);
    } else if (!dateMatches) {
      wall.setUTCDate(wall.getUTCDate() + 1);
      wall.setUTCHours(0, 0);
    } else if (!cron.hour.has(wall.getUTCHours())) {
      wall.setUTCHours(wall.getUTCHours() + 1, 0);
    } else {
      if (cron.minute.has(wall.getUTCMinutes())) {
        if (utc) {
          runs.push(new Date(wall));
        } else {
          const local = new Date(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), wall.getUTCHours(), wall.getUTCMinutes());
          // Skip times that daylight saving jumps over.
          if (local.getHours() === wall.getUTCHours() && local > from) runs.push(local);
        }
      }
      wall.setUTCMinutes(wall.getUTCMinutes() + 1);
    }
  }
  return runs;
}

// cronstrue is the global from its CDN script.
export function explainCron(expression, cronstrue) {
  parseCron(expression);
  return cronstrue.toString(expression.trim(), { use24HourTimeFormat: true });
}
