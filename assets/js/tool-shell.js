// Builds a tool's controls from a spec:
// { modes: [{ id, label, tick, fields: [{ id, label, type, value, options, optional }], run(values) }] }
// run returns [label, value] rows. Everything is written as text and nothing is stored or put in the URL.
const ERROR_DELAY = 700;

const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};

const resolve = (value) => (typeof value === 'function' ? value() : value);

function control(field, id) {
  if (field.type === 'select') {
    const select = element('select', { id });
    select.append(...resolve(field.options).map((option) => element('option', { value: option, textContent: option })));
    select.value = resolve(field.value) ?? select.options[0].value;
    return { node: select, input: select, read: () => select.value };
  }
  if (field.type === 'file') {
    let file = null;
    const input = element('input', { id, type: 'file', accept: field.accept ?? '' });
    const node = element('div', { className: 'drop' }, element('p', { textContent: 'Drop a file here or choose one' }), input);
    const choose = (chosen) => {
      file = chosen ?? null;
      node.dispatchEvent(new Event('input', { bubbles: true }));
    };
    input.addEventListener('change', () => choose(input.files[0]));
    node.addEventListener('dragover', (event) => {
      event.preventDefault();
      node.classList.add('over');
    });
    node.addEventListener('dragleave', () => node.classList.remove('over'));
    node.addEventListener('drop', (event) => {
      event.preventDefault();
      node.classList.remove('over');
      choose(event.dataTransfer.files[0]);
    });
    return { node, input, read: () => file };
  }
  const input = element(field.type === 'textarea' ? 'textarea' : 'input', { id, placeholder: field.placeholder ?? '' });
  if (field.type !== 'textarea') input.type = field.type ?? 'text';
  input.value = resolve(field.value) ?? '';
  return { node: input, input, read: () => input.value };
}

export function mountTool(root, spec) {
  const form = element('div', { className: 'fields' });
  const results = element('div', { className: 'results' });
  results.setAttribute('aria-live', 'polite');
  const copy = element('button', { type: 'button', textContent: 'Copy' });
  let mode = spec.modes[0];
  let controls = [];
  let latest = 0;
  let timer;
  let rows = [];

  async function update() {
    const run = ++latest;
    rows = [];
    const values = Object.fromEntries(controls.map(([field, c]) => [field.id, c.read()]));
    const missing = controls.some(([field]) => !field.optional && !values[field.id]);
    try {
      const next = missing ? [] : await mode.run(values);
      if (run !== latest) return;
      rows = next;
      results.classList.remove('error');
      results.replaceChildren(element('dl', {}, ...rows.flatMap(([label, value]) => [element('dt', { textContent: label }), element('dd', { textContent: value })])));
    } catch (error) {
      if (run !== latest) return;
      results.replaceChildren();
      results.classList.remove('error');
      // Wait, so a half-typed value isn't reported as a mistake.
      await new Promise((done) => setTimeout(done, ERROR_DELAY));
      if (run !== latest) return;
      results.classList.add('error');
      results.textContent = `Error: ${error.message || error}`;
    }
  }

  function select(next) {
    mode = next;
    clearInterval(timer);
    controls = mode.fields.map((field) => [field, control(field, `field-${mode.id}-${field.id}`)]);
    form.replaceChildren(...controls.flatMap(([field, c]) => [
      element('div', { className: 'field-label' }, element('label', { htmlFor: c.input.id, textContent: field.label })),
      c.node,
    ]));
    for (const button of tabs?.children ?? []) button.setAttribute('aria-pressed', String(button.dataset.mode === mode.id));
    if (mode.tick) timer = setInterval(update, 1000);
    update();
  }

  const tabs = spec.modes.length > 1 && element('div', { className: 'modes' }, ...spec.modes.map((m) => {
    const button = element('button', { type: 'button', textContent: m.label });
    button.dataset.mode = m.id;
    button.addEventListener('click', () => select(m));
    return button;
  }));

  copy.addEventListener('click', async () => {
    const text = rows.length === 1 ? String(rows[0][1]) : rows.map(([label, value]) => `${label}: ${value}`).join('\n');
    await navigator.clipboard.writeText(text);
    window.showSnackbar('Output copied to clipboard!');
  });
  form.addEventListener('input', update);
  form.addEventListener('change', update);

  root.append(...(tabs ? [tabs] : []), form, element('div', { className: 'field-label' }, element('span', { textContent: 'Result' }), copy), results);
  select(mode);
}
