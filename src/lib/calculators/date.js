import * as time from '../tools/time.js';
import { explainCron, nextRuns } from '../tools/cron.js';

export const localZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;
const zones = () => ['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')];
const zoneField = (label = 'Time zone') => ({ id: 'zone', label, type: 'select', options: zones, value: localZone });
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const today = () => time.dayInZone(new Date(), localZone());
// The browser's language, such as en-US, which formatting would use anyway; shown so it can be seen and changed.
export const browserLocale = () => globalThis.navigator?.language ?? '';

const forms = (date, zone) => [
  ['ISO 8601', time.isoInZone(date, zone)],
  ['Unix seconds', Math.floor(date.getTime() / 1000)],
  ['Unix milliseconds', date.getTime()],
];
const readable = (date, zone, locale) => time.formatDate(date, { locale, timeZone: zone });
const weekday = (day) => new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(time.parseDay(day));

export const date = {
  id: 'date',
  name: 'Date',
  history: true,
  functions: [
    {
      id: 'convert',
      short: 'Convert',
      label: 'Convert a time',
      fields: [
        // Starts at the current Unix time. Empty still means now.
        { id: 'value', label: 'Time', optional: true, value: () => String(Math.floor(Date.now() / 1000)), row: 'time' },
        { ...zoneField(), row: 'time' },
        { id: 'locale', label: 'Locale (optional)', optional: true, placeholder: 'en-GB, fr-FR, ja-JP', value: browserLocale },
      ],
      run({ value, zone, locale }, { now = new Date() } = {}) {
        const instant = value.trim() ? time.parseInZone(value, zone) : now;
        const chosen = locale.trim() || undefined;
        return [
          ...forms(instant, zone),
          [zone, readable(instant, zone, chosen)],
          ['UTC', readable(instant, 'UTC', chosen)],
          ['Relative', time.formatRelative(instant, now, chosen)],
        ];
      },
      expression: ({ value, zone }) => `${value.trim() || 'now'} in ${zone}`,
    },
    {
      id: 'add',
      short: 'Add',
      label: 'Add to a date',
      fields: [
        // Fields with the same `row` sit side by side.
        // Entries saved before there was a time have only the day.
        { id: 'start', label: 'Start date', type: 'datetime-local', value: () => `${today()}T00:00`, upgrade: (saved) => (/^\d{4}-\d{2}-\d{2}$/.test(saved) ? `${saved}T00:00` : saved), row: 'start' },
        { ...zoneField(), row: 'start' },
        { id: 'amount', label: 'Amount (negative subtracts)', type: 'number', value: '1' },
        { id: 'unit', label: 'Unit', type: 'select', options: ['days', 'weeks', 'business days'] },
        { id: 'show', label: 'Display format', type: 'select', segmented: true, options: ['All', 'Date', 'ISO 8601', 'Unix seconds', 'Unix milliseconds'], captions: { 'ISO 8601': 'ISO', 'Unix seconds': 'Unix s', 'Unix milliseconds': 'Unix ms' } },
      ],
      run({ start, amount, unit, zone, show = 'All' }) {
        const count = Number(amount);
        if (!Number.isInteger(count) || Math.abs(count) > 100000) throw new Error('Use a whole amount, at most 100000');
        const add = { days: time.addDays, weeks: time.addWeeks, 'business days': time.addBusinessDays }[unit];
        const [day, clock = '00:00'] = start.split('T');
        const result = add(day, count);
        const note = unit === 'business days' ? [['Note', 'Weekends are skipped, holidays are not']] : [];
        // The time of day stays the same on the new date, in the chosen zone.
        const instant = time.parseInZone(`${result}T${clock}`, zone);
        const shown = clock === '00:00' ? result : `${result} ${clock}`;
        const rows = [['Date', shown], ['Weekday', weekday(result)], ...forms(instant, zone), ...note];
        return show === 'All' ? rows : rows.filter(([label]) => label === show);
      },
      expression: ({ start, amount, unit }) => `${start.replace('T00:00', '').replace('T', ' ')} ${Number(amount) < 0 ? '−' : '+'} ${Math.abs(amount)} ${unit}`,
    },
    {
      id: 'difference',
      short: 'Between',
      label: 'Days between dates',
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
      expression: ({ from, to }) => `${from} → ${to}`,
    },
    {
      id: 'age',
      short: 'Age',
      label: 'Age',
      fields: [{ id: 'birthday', label: 'Birthday', type: 'date' }, zoneField("Time zone for today's date")],
      run: ({ birthday, zone }, { now = new Date() } = {}) => [['Age in years', time.age(birthday, time.dayInZone(now, zone))]],
      expression: ({ birthday }) => `Age of ${birthday}`,
    },
    {
      id: 'countdown',
      short: 'Countdown',
      label: 'Countdown',
      tick: true,
      // A shared countdown opens still running.
      shared: ['target', 'zone'],
      fields: [{ id: 'target', label: 'Until', type: 'datetime-local', row: 'until' }, { ...zoneField(), row: 'until' }],
      run({ target, zone }, { now = new Date() } = {}) {
        const instant = time.parseInZone(target, zone);
        const left = time.countdown(instant.toISOString(), now);
        const remaining = instant <= now ? 'That time has passed'
          : [plural(left.days, 'day'), plural(left.hours, 'hour'), plural(left.minutes, 'minute'), plural(left.seconds, 'second')].join(', ');
        return [['Remaining', remaining], ...forms(instant, zone)];
      },
      expression: ({ target, zone }) => `Until ${target.replace('T', ' ')} ${zone}`,
    },
    {
      id: 'cron',
      short: 'Cron',
      label: 'Cron schedule',
      libraries: ['cronstrue'],
      fields: [
        { id: 'expression', label: 'Cron expression (minute hour day month weekday)', value: '0 9 * * 1-5' },
        zoneField('Schedule runs in'),
        { id: 'format', label: 'Show runs as', type: 'select', options: ['readable', 'ISO 8601', 'Unix seconds'] },
      ],
      // cronstrue is the global from its CDN script.
      run({ expression, zone, format }, { now = new Date() } = {}) {
        const show = {
          readable: (run) => time.formatDate(run, { timeZone: zone, dateStyle: 'full', timeStyle: 'short' }),
          'ISO 8601': (run) => time.isoInZone(run, zone),
          'Unix seconds': (run) => Math.floor(run.getTime() / 1000),
        }[format];
        const runs = nextRuns(expression, { from: now, timeZone: zone });
        return [
          ['Meaning', explainCron(expression, globalThis.cronstrue)],
          ...(runs.length ? runs.map((run, i) => [`Run ${i + 1}`, show(run)]) : [['Next run', 'This date never occurs']]),
        ];
      },
      expression: ({ expression, zone }) => `${expression} in ${zone}`,
    },
  ],
};
