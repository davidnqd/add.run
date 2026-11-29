// When a mode can show its result without Run.
import { missingField } from './form.js';

const TEXT = ['autotext', 'textarea', 'keypad'];

export function previews(mode, values) {
  // Modes mark what must wait for Run: a user's own script, and random values.
  const manual = typeof mode.manual === 'function' ? mode.manual(values) : mode.manual;
  if (manual || missingField(mode, values)) return false;
  // With every text box empty there is nothing to show yet.
  const boxes = mode.fields.filter((field) => TEXT.includes(field.type));
  return !boxes.length || boxes.some((field) => String(values[field.id] ?? '') !== '');
}
