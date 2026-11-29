import { Keypad } from './Keypad.jsx';
import { CodeEditor } from './CodeEditor.jsx';
import { resolve, rowsFor, SEGMENTS } from '../form.js';

const caption = (field, option) => field.captions?.[option] ?? option;

// A button that sets its value and runs at once.
function Choice({ value, chosen, onRun, children, label }) {
  return (
    <button type="button" value={value} aria-pressed={String(value === chosen)} aria-label={label} onClick={() => onRun(value)}>
      {children}
    </button>
  );
}

export function Field({ field, value, values, revision, onChange, onRun }) {
  const id = `field-${field.id}`;
  if (field.code) {
    return (
      <>
        <div class="field-label"><span>{field.label}</span></div>
        <CodeEditor id={id} label={field.label} value={value} revision={revision} language={field.code(values)} onChange={onChange} />
      </>
    );
  }
  if (field.type === 'operations') {
    return (
      <div class="operations">
        {field.groups.map(({ name, buttons, separate, wide }) => (
          <div key={name} class={separate || wide ? 'group wide' : 'group'}>
            <span>{name}</span>
            <div class={separate ? 'buttons' : 'pill'}>
              {buttons.map(([option, text]) => (
                <Choice key={option} value={option} chosen={value} onRun={onRun} label={separate ? undefined : `${name} ${text}`}>{text}</Choice>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (field.type === 'actions') {
    return (
      <div class={field.options.length > SEGMENTS ? 'pill actions many' : 'pill actions'}>
        {field.options.map((option) => <Choice key={option} value={option} chosen={value} onRun={onRun}>{caption(field, option)}</Choice>)}
      </div>
    );
  }
  const options = field.type === 'select' ? resolve(field.options) : null;
  if (options && (field.segmented || options.length <= SEGMENTS)) {
    return (
      <>
        <div class="field-label"><span id={`${id}-label`}>{field.label}</span></div>
        <div class="pill segmented" id={id} role="radiogroup" aria-labelledby={`${id}-label`}>
          {options.map((option) => (
            <label key={option}>
              <input type="radio" name={id} value={option} checked={option === value} onChange={() => onChange(option)} />
              <span>{caption(field, option)}</span>
            </label>
          ))}
        </div>
      </>
    );
  }
  const common = { id, value, autocomplete: 'off', spellcheck: false, placeholder: field.placeholder, 'aria-label': field.hideLabel ? field.label : undefined, onInput: (event) => onChange(event.currentTarget.value) };
  return (
    <>
      {!field.hideLabel && <div class="field-label"><label for={id}>{field.label}</label></div>}
      {options && (
        <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      )}
      {field.type === 'textarea' && <textarea {...common} />}
      {field.type === 'autotext' && (
        <textarea
          {...common}
          class="auto"
          rows={rowsFor(value)}
          wrap="off"
          // Enter starts a new line. Shift with Enter runs.
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.metaKey) {
              event.preventDefault();
              event.currentTarget.form.requestSubmit();
            }
          }}
        />
      )}
      {field.type === 'keypad' && (
        <>
          <input {...common} type="text" inputMode="decimal" />
          <Keypad value={value} onChange={onChange} />
        </>
      )}
      {!options && !['textarea', 'autotext', 'keypad'].includes(field.type) && <input {...common} type={field.type ?? 'text'} />}
    </>
  );
}
