// One spec per tool page, named by the page's `tool` front matter.
import { cron, dateMath, timestamp, timeZones } from './datetime.js';

export const specs = { timestamp, 'date-math': dateMath, 'time-zones': timeZones, cron };
