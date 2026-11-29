import { evaluate, formatNumber } from '../tools/expression.js';
import { convertBase, convertUnit, UNITS } from '../tools/units.js';
import * as color from '../tools/color.js';

const units = [...Object.keys(UNITS.length), ...Object.keys(UNITS.bytes), 'px', 'rem', 'C', 'F', 'K'];

export const number = {
  id: 'number',
  name: 'Number',
  history: true,
  functions: [
    {
      id: 'keypad',
      short: 'Keypad',
      label: 'Calculator',
      fields: [
        { id: 'angle', label: 'Angles in', menu: true, type: 'select', options: ['degrees', 'radians'], captions: { degrees: 'Deg', radians: 'Rad' } },
        { id: 'expression', label: 'Calculation', type: 'keypad' },
      ],
      run: ({ expression, angle }, { ans = 0 } = {}) => [['Result', formatNumber(evaluate(expression, { degrees: angle === 'degrees', ans }))]],
      expression: ({ expression }) => expression,
    },
    {
      id: 'base',
      short: 'Bases',
      label: 'Number bases',
      fields: [
        { id: 'value', label: 'Whole number' },
        { id: 'from', label: 'Written in base', type: 'select', options: ['10', '16', '8', '2'] },
        { id: 'to', label: 'Output', type: 'select', segmented: true, options: ['All', 'Decimal', 'Hex', 'Octal', 'Binary'], captions: { Decimal: 'Dec', Octal: 'Oct', Binary: 'Bin' } },
      ],
      run: ({ value, from, to = 'All' }) => [['Decimal', 10], ['Hex', 16], ['Octal', 8], ['Binary', 2]]
        .filter(([label]) => to === 'All' || label === to)
        .map(([label, base]) => [label, convertBase(value, Number(from), base)]),
      expression: ({ value, from }) => `${value} (base ${from})`,
    },
    {
      id: 'units',
      short: 'Units',
      label: 'Units',
      fields: [
        { id: 'value', label: 'Amount', value: '1' },
        { id: 'from', label: 'From', type: 'select', options: units, value: 'in' },
        { id: 'to', label: 'To', type: 'select', options: units, value: 'cm' },
      ],
      run: ({ value, from, to }) => [[to, formatNumber(convertUnit(value, from, to))]],
      expression: ({ value, from, to }) => `${value} ${from} → ${to}`,
    },
    {
      id: 'color',
      short: 'Color',
      label: 'Color',
      fields: [{ id: 'value', label: 'Color', value: '#5a965a', placeholder: '#rrggbb, rgb(), hsl() or oklch()' }],
      run({ value }) {
        const parsed = color.parseColor(value);
        return [['HEX', color.toHex(parsed)], ['RGB', color.toRgb(parsed)], ['HSL', color.toHsl(parsed)], ['OKLCH', color.toOklch(parsed)]];
      },
      expression: ({ value }) => value,
    },
    {
      id: 'contrast',
      short: 'Contrast',
      label: 'Contrast (WCAG)',
      fields: [{ id: 'text', label: 'Text color', value: '#e8e8e8' }, { id: 'background', label: 'Background color', value: '#111111' }],
      run({ text, background }) {
        const result = color.contrast(text, background);
        const verdict = (passes) => (passes ? 'passes' : 'fails');
        return [
          ['Ratio', `${result.ratio}:1`], ['AA normal text', verdict(result.aa)], ['AA large text', verdict(result.aaLarge)],
          ['AAA normal text', verdict(result.aaa)], ['AAA large text', verdict(result.aaaLarge)],
        ];
      },
      expression: ({ text, background }) => `${text} on ${background}`,
    },
  ],
};
