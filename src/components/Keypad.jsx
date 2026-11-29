import { useState } from 'preact/hooks';

const KEYS = [
  '(', ')', '%', 'AC', '⌫',
  'Inv', '7', '8', '9', '÷',
  'sin(', '4', '5', '6', '×',
  'cos(', '1', '2', '3', '−',
  'tan(', '0', '.', 'Ans', '+',
  'ln(', 'log(', '√(', '^', '!',
  'π', 'e', 'E',
];
const INVERSE = { 'sin(': 'asin(', 'cos(': 'acos(', 'tan(': 'atan(', 'ln(': 'exp(', 'log(': '10^(', '√(': '^2' };

export function Keypad({ value, onChange }) {
  const [inverse, setInverse] = useState(false);
  const press = (key, label) => {
    if (key === 'Inv') setInverse(!inverse);
    else if (key === 'AC') onChange('');
    else if (key === '⌫') onChange(value.slice(0, -1));
    else onChange(value + label);
  };
  return (
    <div class="keypad">
      {KEYS.map((key) => {
        const label = inverse && INVERSE[key] ? INVERSE[key] : key;
        return (
          <button
            key={key}
            type="button"
            class={/^[\d.]$/.test(key) ? 'digit' : undefined}
            aria-pressed={key === 'Inv' ? String(inverse) : undefined}
            onClick={() => press(key, label)}
          >
            {label.replace(/\($/, '') || '('}
          </button>
        );
      })}
      <button type="submit" class="run">Run ▶</button>
    </div>
  );
}
