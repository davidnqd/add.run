import { Keypad } from './Keypad.jsx';
import { CodeEditor } from './CodeEditor.jsx';
import { resolve, rowsFor, SEGMENTS } from '../form.js';
import { copyText } from './Snackbar.jsx';
import { Icon } from './Icon.jsx';
import { fileSize } from '../lib/tools/files.js';

// Opens the system file picker; the file is only read on this device.
export const FilePicker = ({ label, accept, onFile, children }) => (
  <label class="file-button" title={label}>
    {children}
    <input type="file" class="visually-hidden" aria-label={label} accept={accept} onChange={(event) => { const [chosen] = event.currentTarget.files; event.currentTarget.value = ''; if (chosen) onFile(chosen); }} />
  </label>
);
const Clip = () => <Icon><path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8" /></Icon>;

const caption = (field, option) => field.captions?.[option] ?? option;

// A button that sets its value and runs at once.
function Choice({ value, chosen, onRun, children, label }) {
  return (
    <button type="button" value={value} aria-pressed={String(value === chosen)} aria-label={label} onClick={() => onRun(value)}>
      {children}
    </button>
  );
}

// Whether a field takes a file: its bytes (`file`), or its text loaded into the box (`loadsFile`, every code editor).
export const takesFile = (field) => Boolean(field.file || field.loadsFile || field.code);

// A box with the clip in its corner. `data-drop` tells a drop which field it landed on.
const WithClip = ({ field, onFile, children }) => (
  <div class="with-clip" data-drop={field.id}>
    {children}
    <FilePicker label={`Choose a file for ${field.label}`} onFile={onFile}><Clip /></FilePicker>
  </div>
);

export function Field({ field, value, values, revision, onChange, onRun, latest, file, onFile }) {
  const id = `field-${field.id}`;
  if (field.code) {
    return (
      <>
        <div class="field-label"><span>{field.label}</span></div>
        <WithClip field={field} onFile={onFile}>
          <CodeEditor id={id} label={field.label} value={value} revision={revision} language={field.code(values)} onChange={onChange} />
        </WithClip>
      </>
    );
  }
  // Groups of buttons that each set the value and run at once.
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
  if (field.type === 'latest') {
    return (
      <div class="latest">
        <span id={`${id}-label`} class="latest-label">{latest ? `Latest · ${latest.tag}` : field.label}</span>
        <div class="latest-row">
          {/* Focusing or tapping it selects the whole value, for the system's copy menu. */}
          <output
            id={id}
            class="latest-value"
            tabIndex={0}
            aria-labelledby={`${id}-label`}
            onFocus={(event) => window.getSelection()?.selectAllChildren(event.currentTarget)}
          >
            {latest?.text ?? ''}
          </output>
          <button type="button" class="icon" aria-label="Copy latest" title="Copy" disabled={!latest} onClick={() => copyText(latest.text)}>
            <Icon><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></Icon>
          </button>
        </div>
      </div>
    );
  }
  if (field.type === 'actions') {
    const buttons = (
      <div class={['pill', 'actions', field.options.length > SEGMENTS && 'many', field.center && 'center'].filter(Boolean).join(' ')}>
        {field.options.map((option) => {
          const shown = caption(field, option);
          const [name, note] = Array.isArray(shown) ? shown : [shown];
          return (
            <Choice key={option} value={option} chosen={value} onRun={onRun} label={note ? `${name} (${note})` : undefined}>
              {note ? <span>{name}<small>{note}</small></span> : name}
            </Choice>
          );
        })}
      </div>
    );
    return field.heading ? <div class="actions-group"><span>{field.label}</span>{buttons}</div> : buttons;
  }
  const options = field.type === 'select' ? resolve(field.options) : null;
  if (options && (field.segmented || options.length <= SEGMENTS)) {
    return (
      <>
        <div class="field-label"><span id={`${id}-label`}>{field.label}</span></div>
        <div class={options.length > SEGMENTS ? 'pill segmented many' : 'pill segmented'} id={id} role="radiogroup" aria-labelledby={`${id}-label`}>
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
  // A chosen file stands in for the text until it is removed.
  if (field.file && file) {
    return (
      <div class="file-chip">
        <span aria-hidden="true">📄</span>
        <div><strong>{file.name}</strong><span>{fileSize(file.size)} · read on this device, not uploaded</span></div>
        <button type="button" class="icon" aria-label="Remove file" title="Remove file" onClick={() => onFile(null)}>✕</button>
      </div>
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
      {field.type === 'textarea' && (takesFile(field) ? <WithClip field={field} onFile={onFile}><textarea {...common} /></WithClip> : <textarea {...common} />)}
      {field.type === 'autotext' && (() => {
        const box = (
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
        );
        return takesFile(field) ? <WithClip field={field} onFile={onFile}>{box}</WithClip> : box;
      })()}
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
