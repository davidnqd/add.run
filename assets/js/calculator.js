// Builds a calculator: a display, the chosen function's fields, a Run button and, where allowed, history.
// Everything is written as text. Nothing is ever put in the URL.
import { createHistory } from './history.js';
import { loadLibrary } from './libraries.js';

const KEYS = [
  ['(', ')', '%', 'AC', '⌫'],
  ['Inv', '7', '8', '9', '÷'],
  ['sin(', '4', '5', '6', '×'],
  ['cos(', '1', '2', '3', '−'],
  ['tan(', '0', '.', 'Ans', '+'],
  ['ln(', 'log(', '√(', '^', '!'],
  ['π', 'e', 'E', 'Run'],
];
const INVERSE = { 'sin(': 'asin(', 'cos(': 'acos(', 'tan(': 'atan(', 'ln(': 'exp(', 'log(': '10^(', '√(': '^2' };

const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};
const resolve = (value) => (typeof value === 'function' ? value() : value);
const caption = (field, option) => field.captions?.[option] ?? option;

function keypad(input) {
  let inverse = false;
  const pad = element('div', { className: 'keypad' });
  const draw = () => pad.replaceChildren(...KEYS.flat().map((key) => {
    const label = inverse && INVERSE[key] ? INVERSE[key] : key;
    const button = element('button', { type: key === 'Run' ? 'submit' : 'button', textContent: key === 'Run' ? 'Run ▶' : label.replace(/\($/, '') || '(' });
    if (key === 'Run') button.className = 'run';
    if (/^[\d.]$/.test(key)) button.className = 'digit';
    if (key === 'Inv') button.setAttribute('aria-pressed', String(inverse));
    button.addEventListener('click', () => {
      if (key === 'Run') return;
      if (key === 'Inv') {
        inverse = !inverse;
        draw();
        return;
      }
      if (key === 'AC') input.value = '';
      else if (key === '⌫') input.value = input.value.slice(0, -1);
      else input.value += label;
    });
    return button;
  }));
  draw();
  return pad;
}

export const SEGMENTS = 4;

function actions(field) {
  let chosen = field.options[0];
  const buttons = field.options.map((option) => {
    const button = element('button', { type: 'button', textContent: caption(field, option), value: option });
    button.addEventListener('click', () => {
      set(option);
      button.form.requestSubmit();
    });
    return button;
  });
  const set = (value) => {
    if (!field.options.includes(value)) return;
    chosen = value;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.value === value)));
  };
  set(resolve(field.value) ?? chosen);
  const className = buttons.length > SEGMENTS ? 'pill actions many' : 'pill actions';
  return { nodes: [element('div', { className }, ...buttons)], unlabelled: true, set, read: () => chosen };
}

// Named pills of action buttons, side by side, all acting on the same input.
function operations(field) {
  let chosen = field.options[0];
  const buttons = [];
  const set = (value) => {
    if (!field.options.includes(value)) return;
    chosen = value;
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.value === value)));
  };
  const groups = field.groups.map(({ name, buttons: choices }) => {
    const pill = element('div', { className: 'pill' }, ...choices.map(([value, text]) => {
      const button = element('button', { type: 'button', textContent: text, value });
      if (name && text !== name) button.setAttribute('aria-label', `${name} ${text}`);
      button.addEventListener('click', () => {
        set(value);
        button.form.requestSubmit();
      });
      buttons.push(button);
      return button;
    }));
    return element('div', { className: name ? 'group' : 'group wide' }, ...(name ? [element('span', { textContent: name })] : []), pill);
  });
  set(resolve(field.value) ?? chosen);
  return { nodes: [element('div', { className: 'operations' }, ...groups)], unlabelled: true, set, read: () => chosen };
}

function segmented(field, id, options) {
  const inputs = options.map((option) => element('input', { type: 'radio', name: id, value: option }));
  const set = (value) => inputs.forEach((input) => { if (input.value === value) input.checked = true; });
  set(options[0]);
  set(resolve(field.value));
  const group = element('div', { className: 'pill segmented', id }, ...inputs.map((input) => element('label', {}, input, element('span', { textContent: caption(field, input.value) }))));
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-labelledby', `${id}-label`);
  return { nodes: [group], group: true, set, read: () => inputs.find((input) => input.checked).value };
}

function control(field, id) {
  if (field.type === 'actions') return actions(field);
  if (field.type === 'operations') return operations(field);
  if (field.type === 'select') {
    const options = resolve(field.options);
    if (options.length <= SEGMENTS) return segmented(field, id, options);
    const select = element('select', { id });
    select.append(...options.map((option) => element('option', { value: option, textContent: option })));
    select.value = resolve(field.value) ?? options[0];
    return { nodes: [select], input: select, set: (value) => { select.value = value; }, read: () => select.value };
  }
  if (field.type === 'file') {
    let file = null;
    const input = element('input', { id, type: 'file' });
    const drop = element('div', { className: 'drop' }, element('p', { textContent: 'Drop a file here or choose one' }), input);
    input.addEventListener('change', () => { file = input.files[0] ?? null; });
    drop.addEventListener('dragover', (event) => {
      event.preventDefault();
      drop.classList.add('over');
    });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (event) => {
      event.preventDefault();
      drop.classList.remove('over');
      file = event.dataTransfer.files[0] ?? null;
      drop.querySelector('p').textContent = file ? file.name : 'Drop a file here or choose one';
    });
    return { nodes: [drop], input, set: () => {}, read: () => file };
  }
  const tag = field.type === 'textarea' ? 'textarea' : 'input';
  const input = element(tag, { id, placeholder: field.placeholder ?? '', autocomplete: 'off', spellcheck: false });
  if (tag === 'input') input.type = field.type === 'keypad' ? 'text' : field.type ?? 'text';
  if (field.type === 'keypad') input.inputMode = 'decimal';
  input.value = resolve(field.value) ?? '';
  return { nodes: field.type === 'keypad' ? [input, keypad(input)] : [input], input, set: (value) => { input.value = value; }, read: () => input.value };
}

export function mountCalculator(root, calculator, { functionId, presets, query, storage } = {}) {
  const history = calculator.history ? createHistory(calculator.id, storage) : null;
  const picker = element('select', { id: 'function' });
  picker.append(...calculator.functions.map((f) => element('option', { value: f.id, textContent: f.label })));
  const expression = element('div', { className: 'expression' });
  const results = element('div', { className: 'results' });
  results.setAttribute('aria-live', 'polite');
  const copy = element('button', { type: 'button', textContent: 'Copy' });
  const fields = element('div', { className: 'fields' });
  const run = element('button', { type: 'submit', className: 'run', textContent: 'Run ▶' });
  const form = element('form', {}, fields, run);
  const entries = element('ol', { className: 'history' });
  let current;
  let controls = [];
  let rows = [];
  let latest = 0;
  let timer;

  const asText = (list) => (list.length === 1 ? String(list[0][1]) : list.map(([label, value]) => `${label}: ${value}`).join('\n'));
  const copyText = async (text) => {
    await navigator.clipboard.writeText(text);
    window.showSnackbar('Output copied to clipboard!');
  };
  const show = (list) => {
    rows = list;
    results.classList.remove('error');
    results.replaceChildren(element('dl', {}, ...list.flatMap(([label, value]) => [element('dt', { textContent: label }), element('dd', { textContent: value })])));
  };
  const reset = () => {
    latest++;
    clearInterval(timer);
    rows = [];
    results.classList.remove('error');
    results.replaceChildren();
    expression.textContent = '';
  };

  // The newest keypad result is what Ans stands for.
  const answer = () => Number(history?.list().find((entry) => entry.fn === 'keypad')?.rows?.[0]?.[1] ?? 0);

  async function calculate({ save = false, confirmed, tick = false } = {}) {
    const id = ++latest;
    if (!tick) clearInterval(timer);
    const chosen = current;
    const values = Object.fromEntries(controls.map(([field, c]) => [field.id, c.read()]));
    try {
      const missing = controls.find(([field]) => !field.optional && !values[field.id]);
      if (missing) throw new Error(`Fill in "${missing[0].label}"`);
      const needed = typeof chosen.libraries === 'function' ? chosen.libraries(values) : chosen.libraries ?? [];
      await Promise.all(needed.map(loadLibrary));
      const outcome = await chosen.run(values, { confirmed, ans: answer() });
      if (id !== latest) return;
      expression.textContent = chosen.expression?.(values) ?? '';
      if (outcome.confirm) {
        rows = [];
        const agree = element('button', { type: 'button', textContent: outcome.confirm.label });
        agree.addEventListener('click', () => calculate({ save, confirmed: outcome.confirm.token }));
        results.classList.remove('error');
        results.replaceChildren(element('p', { textContent: outcome.confirm.message }), agree);
        return;
      }
      show(outcome);
      if (save && history) {
        const kept = Object.fromEntries(controls.filter(([field]) => field.type !== 'file').map(([field]) => [field.id, values[field.id]]));
        history.add({ fn: chosen.id, values: kept, expression: expression.textContent, rows: outcome });
        list();
      }
      if (chosen.tick && !tick) timer = setInterval(() => calculate({ tick: true }), 1000);
    } catch (error) {
      if (id !== latest) return;
      clearInterval(timer);
      rows = [];
      results.classList.add('error');
      results.textContent = `Error: ${error.message || error}`;
    }
  }

  function select(id, values = {}) {
    current = calculator.functions.find((f) => f.id === id) ?? calculator.functions[0];
    picker.value = current.id;
    reset();
    controls = current.fields.map((field) => [field, control(field, `field-${field.id}`)]);
    for (const [field, c] of controls) {
      if (typeof values[field.id] === 'string') c.set(values[field.id]);
    }
    const label = (field, c) => {
      if (c.unlabelled) return [];
      const text = c.group
        ? element('span', { id: `field-${field.id}-label`, textContent: field.label })
        : element('label', { htmlFor: c.input.id, textContent: field.label });
      return [element('div', { className: 'field-label' }, text)];
    };
    fields.replaceChildren(...controls.flatMap(([field, c]) => [...label(field, c), ...c.nodes]));
    // The keypad carries its own Run key, and action buttons replace it.
    run.hidden = current.fields.some((field) => ['keypad', 'actions', 'operations'].includes(field.type));
  }

  function list() {
    const saved = history.list();
    entries.replaceChildren(...saved.map((entry) => {
      const restore = element('button', { type: 'button', className: 'entry' },
        element('span', { textContent: entry.expression }), element('strong', { textContent: String(entry.rows?.[0]?.[1] ?? '') }));
      restore.addEventListener('click', () => {
        select(entry.fn, entry.values);
        expression.textContent = entry.expression;
        if (Array.isArray(entry.rows)) show(entry.rows);
      });
      const take = element('button', { type: 'button', textContent: 'Copy' });
      take.addEventListener('click', () => copyText(asText(entry.rows ?? [])));
      return element('li', {}, restore, take);
    }));
    if (!saved.length) entries.append(element('li', { className: 'empty', textContent: 'Your calculations appear here so you can reuse them.' }));
  }

  picker.addEventListener('change', () => select(picker.value));
  copy.addEventListener('click', () => copyText(asText(rows)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    calculate({ save: true });
  });
  // Enter adds a line in a text box, so Ctrl or Command with Enter runs.
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  root.append(
    element('div', { className: 'field-label' }, element('label', { htmlFor: 'function', textContent: 'Mode' })),
    picker,
    element('div', { className: 'field-label' }, element('span', { textContent: 'Result' }), copy),
    element('div', { className: 'display' }, expression, results),
    form,
  );
  if (history) {
    const clear = element('button', { type: 'button', textContent: 'Clear history' });
    clear.addEventListener('click', () => {
      history.clear();
      list();
    });
    root.append(element('div', { className: 'field-label' }, element('h2', { textContent: 'History' }), clear), entries);
    list();
  }

  select(functionId, presets ?? {});
  const target = controls.find(([field]) => ['textarea', 'text', undefined, 'keypad'].includes(field.type));
  if (query && target) {
    target[1].set(query);
    calculate();
  }
}
