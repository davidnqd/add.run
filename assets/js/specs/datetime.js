import * as time from '../tools/time.js';
import { explainCron, nextRuns } from '../tools/cron.js';

const localZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = () => {
  const now = new Date();
  return time.formatDay(new Date(now.getTime() - now.getTimezoneOffset() * 60000));
};
const dateOrNow = (value, now) => (value.trim() ? time.parseTimestamp(value) : now);
const weekday = (day) => new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(time.parseDay(day));
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

export const timestamp = {
  modes: [{
    id: 'convert',
    fields: [{ id: 'value', label: 'Timestamp or date (empty means now)', optional: true, placeholder: '1700000000 or 2026-11-29T12:00:00Z' }],
    run({ value }, now = new Date()) {
      const date = dateOrNow(value, now);
      const forms = time.describeTimestamp(date);
      return [
        ['Seconds', forms.seconds], ['Milliseconds', forms.milliseconds], ['ISO 8601', forms.iso],
        ['UTC', forms.utc], [`Local (${localZone()})`, forms.local], ['Relative', time.formatRelative(date, now)],
      ];
    },
  }],
};

export const dateMath = {
  modes: [
    {
      id: 'add',
      label: 'Add',
      fields: [
        { id: 'start', label: 'Start date', type: 'date', value: today },
        { id: 'amount', label: 'Amount (negative subtracts)', type: 'number', value: '1' },
        { id: 'unit', label: 'Unit', type: 'select', options: ['days', 'weeks', 'business days'] },
      ],
      run({ start, amount, unit }) {
        const count = Number(amount);
        if (!Number.isInteger(count) || Math.abs(count) > 100000) throw new Error('Use a whole amount, at most 100000');
        const add = { days: time.addDays, weeks: time.addWeeks, 'business days': time.addBusinessDays }[unit];
        const result = add(start, count);
        const rows = [['Date', result], ['Weekday', weekday(result)]];
        return unit === 'business days' ? [...rows, ['Note', 'Weekends are skipped, holidays are not']] : rows;
      },
    },
    {
      id: 'difference',
      label: 'Difference',
      fields: [
        { id: 'from', label: 'From', type: 'date', value: today },
        { id: 'to', label: 'To', type: 'date' },
      ],
      run({ from, to }) {
        const d = time.difference(from, to);
        return [
          ['Days', d.days], ['Full weeks', d.weeks], ['Business days', d.businessDays],
          ['Calendar span', [plural(d.years, 'year'), plural(d.months, 'month'), plural(d.remainingDays, 'day')].join(', ')],
        ];
      },
    },
    {
      id: 'age',
      label: 'Age',
      fields: [{ id: 'birthday', label: 'Birthday', type: 'date' }],
      run: ({ birthday }) => [['Age in years', time.age(birthday, today())]],
    },
    {
      id: 'countdown',
      label: 'Countdown',
      tick: true,
      fields: [{ id: 'target', label: 'Until (your local time)', type: 'datetime-local' }],
      run({ target }, now = new Date()) {
        if (time.parseTimestamp(target) <= now) return [['Remaining', 'That time has passed']];
        const left = time.countdown(target, now);
        return [['Remaining', [plural(left.days, 'day'), plural(left.hours, 'hour'), plural(left.minutes, 'minute'), plural(left.seconds, 'second')].join(', ')]];
      },
    },
  ],
};

export const timeZones = {
  modes: [{
    id: 'format',
    fields: [
      { id: 'value', label: 'Time (empty means now; without an offset it is your local time)', optional: true, placeholder: '2026-11-29T12:00' },
      { id: 'zone', label: 'Show in time zone', type: 'select', options: () => ['UTC', ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'UTC')], value: localZone },
      { id: 'locale', label: 'Locale (optional)', optional: true, placeholder: 'en-GB, fr-FR, ja-JP' },
    ],
    run({ value, zone, locale }, now = new Date()) {
      const date = dateOrNow(value, now);
      const chosen = locale.trim() || undefined;
      return [
        [zone, time.formatDate(date, { locale: chosen, timeZone: zone })],
        [`Local (${localZone()})`, time.formatDate(date, { locale: chosen })],
        ['UTC', time.formatDate(date, { locale: chosen, timeZone: 'UTC' })],
        ['Relative', time.formatRelative(date, now, chosen)],
      ];
    },
  }],
};

// cronstrue is the global from the page's CDN script.
export const cron = {
  modes: [{
    id: 'explain',
    fields: [
      { id: 'expression', label: 'Cron expression (minute hour day month weekday)', value: '0 9 * * 1-5' },
      { id: 'zone', label: 'Schedule runs in', type: 'select', options: ['local time', 'UTC'] },
    ],
    run({ expression, zone }, now = new Date()) {
      const utc = zone === 'UTC';
      const timeZone = utc ? 'UTC' : localZone();
      const runs = nextRuns(expression, { from: now, utc });
      return [
        ['Meaning', explainCron(expression, globalThis.cronstrue)],
        ['Times shown in', timeZone],
        ...(runs.length
          ? runs.map((run, i) => [`Run ${i + 1}`, time.formatDate(run, { timeZone, dateStyle: 'full', timeStyle: 'short' })])
          : [['Next run', 'This date never occurs']]),
      ];
    },
  }],
};
