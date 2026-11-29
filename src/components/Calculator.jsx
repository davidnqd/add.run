import { useEffect, useRef, useState } from 'preact/hooks';
import { brief, createHistory, memoryStorage } from '../lib/history.js';
import { loadLibrary } from '../lib/libraries.js';
import { asText, missingField, resolve, reuseTarget, startingValues, takesQuery } from '../form.js';
import { Field } from './Field.jsx';
import { CopyButton, ResultActions, ReuseButton } from './ResultActions.jsx';

// What was typed in each calculator, kept in memory only while the app is open.
const remembered = new Map();
const EMPTY = { rows: [], expression: '' };
// Results of calculators that don't save: gone on reload or close.
const session = memoryStorage();

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function initialState(calculator, page, query) {
  const before = remembered.get(calculator.id);
  const modeId = page.mode ?? before?.modeId ?? calculator.functions[0].id;
  const mode = calculator.functions.find((m) => m.id === modeId) ?? calculator.functions[0];
  const values = startingValues(mode, { ...before?.values[mode.id], ...page.presets });
  if (query && takesQuery(mode)) values[takesQuery(mode).id] = query;
  const keepOutput = !query && !page.mode && before?.modeId === mode.id;
  return { modeId: mode.id, values: { ...before?.values, [mode.id]: values }, output: keepOutput ? before.output : EMPTY };
}

export function Calculator({ calculator, page, query }) {
  const [state, setState] = useState(() => initialState(calculator, page, query));
  const history = useRef(createHistory(calculator.id, calculator.history ? browserStorage() : session)).current;
  const [entries, setEntries] = useState(() => history.list());
  const latest = useRef(0);
  const shown = useRef(null);
  // The result sits below the controls, so a run the user asked for brings it into view.
  const reveal = useRef(false);
  useEffect(() => {
    if (!reveal.current || !(state.output.rows.length || state.output.error || state.output.confirm)) return;
    reveal.current = false;
    shown.current.scrollIntoView({ block: 'nearest' });
  }, [state.output]);
  const timer = useRef(null);
  const mode = calculator.functions.find((m) => m.id === state.modeId);
  const values = state.values[mode.id];
  const { output } = state;

  const stop = () => {
    latest.current++;
    clearInterval(timer.current);
  };
  const setOutput = (next) => setState((current) => ({ ...current, output: next }));

  // The newest keypad result is what Ans stands for.
  const answer = () => Number(history.list().find((entry) => entry.fn === 'keypad')?.rows?.[0]?.[1] ?? 0);

  async function run(current, { save = false, confirmed, tick = false } = {}) {
    const id = ++latest.current;
    if (save) reveal.current = true;
    if (!tick) clearInterval(timer.current);
    try {
      const missing = missingField(mode, current);
      if (missing) throw new Error(`Fill in "${missing.label}"`);
      const needed = typeof mode.libraries === 'function' ? mode.libraries(current) : mode.libraries ?? [];
      await Promise.all(needed.map(loadLibrary));
      const outcome = await mode.run(current, { confirmed, ans: answer() });
      if (id !== latest.current) return;
      const expression = mode.expression?.(current) ?? '';
      if (outcome.confirm) {
        setOutput({ rows: [], expression, confirm: outcome.confirm });
        return;
      }
      setOutput({ rows: outcome, expression });
      if (save) {
        history.add({ fn: mode.id, values: current, expression, rows: outcome });
        setEntries(history.list());
      }
      if (mode.tick && !tick) timer.current = setInterval(() => run(current, { tick: true }), 1000);
    } catch (error) {
      if (id !== latest.current) return;
      clearInterval(timer.current);
      setOutput({ rows: [], expression: '', error: `Error: ${error.message || error}` });
    }
  }

  useEffect(() => {
    remembered.set(calculator.id, state);
  }, [state]);
  useEffect(() => {
    // A ?q= link or an autorun page runs on arrival, without saving to history.
    if (page.autorun || (query && takesQuery(mode))) run(values);
    return stop;
  }, []);

  const choose = (modeId, given) => {
    stop();
    const next = calculator.functions.find((m) => m.id === modeId) ?? calculator.functions[0];
    setState((current) => ({
      modeId: next.id,
      values: { ...current.values, [next.id]: startingValues(next, given ?? current.values[next.id]) },
      output: EMPTY,
    }));
  };
  const withValue = (fieldId, value) => ({ ...values, [fieldId]: value });
  const change = (fieldId, value) => setState((current) => ({
    ...current,
    values: { ...current.values, [mode.id]: { ...current.values[mode.id], [fieldId]: value } },
  }));
  const submit = (event) => {
    event.preventDefault();
    run(values, { save: true });
  };
  // Enter adds a line in a text box, so Ctrl or Command with Enter runs.
  const keys = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit(event);
  };
  const restore = (entry) => {
    choose(entry.fn, entry.values);
    setOutput({ rows: Array.isArray(entry.rows) ? entry.rows : [], expression: entry.expression });
  };
  // Puts a result into this mode's input, when there is one obvious place for it.
  const reuse = (rows) => {
    const field = reuseTarget(mode, rows ?? []);
    return field && (() => change(field.id, String(rows[0][1])));
  };
  // The keypad carries its own Run key, and action buttons replace it.
  const ownRun = mode.fields.some((field) => ['keypad', 'actions', 'operations'].includes(field.type));

  return (
    <>
      <div class="field-label"><label for="function">Mode</label></div>
      <select id="function" value={mode.id} onChange={(event) => choose(event.currentTarget.value)}>
        {calculator.functions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <form key={mode.id} onSubmit={submit} onKeyDown={keys}>
        {mode.fields.map((field) => (
          <Field
            key={field.id}
            field={field}
            value={values[field.id] ?? resolve(field.value) ?? ''}
            onChange={(value) => change(field.id, value)}
            onRun={(value) => {
              change(field.id, value);
              run(withValue(field.id, value), { save: true });
            }}
          />
        ))}
        <button type="submit" class="run" hidden={ownRun}>Run ▶</button>
      </form>
      <div class="display" ref={shown}>
        <div class="expression">{output.expression}</div>
        <div class="answer">
          <div class={output.error ? 'results error' : 'results'} aria-live="polite">
            {output.error}
            {output.confirm && (
              <>
                <p>{output.confirm.message}</p>
                <button type="button" onClick={() => run(values, { save: true, confirmed: output.confirm.token })}>{output.confirm.label}</button>
              </>
            )}
            {output.rows.length > 0 && (
              <dl>
                {output.rows.map(([label, value]) => (
                  <>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </>
                ))}
              </dl>
            )}
          </div>
          {output.rows.length > 0 && <ResultActions text={asText(output.rows)} onReuse={reuse(output.rows)} />}
        </div>
      </div>
      {entries.length > 0 && (
        <div class="field-label history-actions">
          <button type="button" onClick={() => { history.clear(); setEntries([]); }}>Clear history</button>
        </div>
      )}
      {!calculator.history && <p class="note">Kept until you close or reload the app. Not saved to this device.</p>}
      <ol class="history" aria-label="History">
        {entries.map((entry, i) => (
          <li key={i}>
            <button type="button" class="entry" onClick={() => restore(entry)}>
              <span>{entry.expression}</span>
              <strong>{brief(entry.rows?.[0]?.[1] ?? '', 80)}</strong>
            </button>
            {reuse(entry.rows) && <ReuseButton onClick={reuse(entry.rows)} />}
            <CopyButton text={asText(entry.rows ?? [])} />
          </li>
        ))}
        {!entries.length && <li class="empty">Your results appear here so you can reuse them.</li>}
      </ol>
    </>
  );
}
