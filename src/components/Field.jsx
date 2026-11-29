import { Keypad } from './Keypad.jsx';
import { resolve, SEGMENTS } from '../form.js';

const caption = (field, option) => field.captions?.[option] ?? option;

// A button that sets its value and runs at once.
function Choice({ value, chosen, onRun, children, label }) {
  return (
    <button type="button" value={value} aria-pressed={String(value === chosen)} aria-label={label} onClick={() => onRun(value)}>
      {children}
    </button>
  );
}

export function Field({ field, value, onChange, onRun }) {
  const id = `field-${field.id}`;
  if (field.type === 'operations') {
    return (
      <div class="operations">
        {field.groups.map(({ name, buttons, separate }) => (
          <div key={name} class={separate ? 'group wide' : 'group'}>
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
  if (options && options.length <= SEGMENTS) {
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
  const common = { id, value, autocomplete: 'off', spellcheck: false, placeholder: field.placeholder, onInput: (event) => onChange(event.currentTarget.value) };
  return (
    <>
      <div class="field-label"><label for={id}>{field.label}</label></div>
      {options && (
        <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      )}
      {field.type === 'textarea' && <textarea {...common} />}
      {field.type === 'keypad' && (
        <>
          <input {...common} type="text" inputMode="decimal" />
          <Keypad value={value} onChange={onChange} />
        </>
      )}
      {!options && field.type !== 'textarea' && field.type !== 'keypad' && <input {...common} type={field.type ?? 'text'} />}
    </>
  );
}
