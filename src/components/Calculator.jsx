import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createHistory, memoryStorage } from '../lib/history.js';
import { loadLibrary } from '../lib/libraries.js';
import { missingField, resolve, reuseTarget, startingValues, takesQuery } from '../form.js';
import { previews } from '../preview.js';
import routes from '../routes.yml';
import { findPage, modePath } from '../router.js';
import { openLink, readOpen } from '../share.js';
import { About } from '../lib/about.js';
import { Bar } from './Bar.jsx';
import { Entry } from './Entry.jsx';
import { Field, takesFile } from './Field.jsx';
import { ChalkHint } from './ChalkHint.jsx';
import { formatOf, readFile } from '../lib/tools/files.js';
import { setActions, setOptions } from './Spotlight.jsx';

// How long typing has to pause before a result shows, and before a complaint does.
const SETTLE = 200;
const COMPLAIN = 1000;

// What was typed in each calculator, kept in memory only while the app is open.
const remembered = new Map();
// Results of calculators that don't save: gone on reload or close.
const session = memoryStorage();

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function initialState(calculator, given, query) {
  // An address from an older layout of the calculator opens its new mode.
  const page = { ...given, ...calculator.upgrade?.(given.mode, given.presets) };
  const before = remembered.get(calculator.id);
  // A link that opens a mode with its inputs, such as a shared countdown.
  const opened = readOpen(location.hash, calculator);
  const modeId = opened?.mode ?? page.mode ?? before?.modeId ?? calculator.functions[0].id;
  const mode = calculator.functions.find((m) => m.id === modeId) ?? calculator.functions[0];
  const values = startingValues(mode, { ...before?.values[mode.id], ...page.presets, ...opened?.values });
  if (query && takesQuery(mode)) values[takesQuery(mode).id] = query;
  // `revision` counts the times the app itself changed a value, for boxes that own their text.
  return { modeId: mode.id, values: { ...before?.values, [mode.id]: values }, revision: 0, live: null, opened: Boolean(opened) };
}

export function Calculator({ calculator, page, query, onMode }) {
  const [state, setState] = useState(() => initialState(calculator, page, query));
  const history = useRef(createHistory(calculator.id, calculator.history ? browserStorage() : session)).current;
  const [entries, setEntries] = useState(() => history.list());
  const latest = useRef(0);
  const timer = useRef(null);
  // The next preview, or its complaint. Any run cancels it.
  const pending = useRef(null);
  const previewing = useRef(false);
  const tape = useRef(null);
  // A file chosen in place of typed text. It is never saved or shared.
  const [file, setFile] = useState(null);
  const fileRef = useRef(null);
  fileRef.current = file;
  const [dragging, setDragging] = useState(false);
  const dragTimer = useRef(null);
  const mode = calculator.functions.find((m) => m.id === state.modeId);
  const values = state.values[mode.id];
  const { live } = state;
  const formId = `${calculator.id}-form`;
  // The text shown is for the address now, which follows the mode.
  const about = findPage(routes.pages, location.pathname) ?? page;
  const shownMode = useRef(mode.id);
  useEffect(() => {
    if (shownMode.current === mode.id) return;
    shownMode.current = mode.id;
    onMode(mode.id);
  }, [mode.id]);

  const stop = () => {
    latest.current++;
    clearInterval(timer.current);
    clearTimeout(pending.current);
  };
  const setLive = (next) => setState((current) => ({ ...current, live: next }));

  // The newest keypad result is what Ans stands for.
  const answer = () => Number(history.list().find((entry) => entry.fn === 'keypad')?.rows?.[0]?.[1] ?? 0);

  async function run(current, { save = false, confirmed, tick, preview = false, file: given = fileRef.current } = {}) {
    const id = ++latest.current;
    if (!tick) {
      previewing.current = preview;
      clearInterval(timer.current);
      clearTimeout(pending.current);
    }
    // A tick updates the entry it belongs to. A preview is one entry that keeps changing.
    const at = tick ?? (preview ? 'preview' : Date.now());
    try {
      const missing = missingField(mode, current);
      if (missing) throw new Error(`Fill in "${missing.label}"`);
      const needed = typeof mode.libraries === 'function' ? mode.libraries(current) : mode.libraries ?? [];
      await Promise.all(needed.map(loadLibrary));
      const outcome = await mode.run(current, { confirmed, ans: answer(), file: given });
      if (id !== latest.current) return;
      const expression = mode.expression?.(current, { file: given }) ?? '';
      if (outcome.confirm) {
        setLive({ at, rows: [], expression, confirm: outcome.confirm, preview });
        return;
      }
      setLive({ at, rows: outcome, expression, preview: at === 'preview' });
      if (save) {
        history.add({ at, fn: mode.id, values: current, expression, rows: outcome });
        setEntries(history.list());
      }
      if (mode.tick && !tick) timer.current = setInterval(() => run(current, { tick: at }), 1000);
    } catch (error) {
      if (id !== latest.current) return;
      clearInterval(timer.current);
      const failed = { at, rows: [], expression: '', error: `Error: ${error.message || error}`, preview };
      if (!preview) {
        setLive(failed);
        return;
      }
      // Half-typed input is often wrong for a moment: drop the old result, and speak up only if it stays.
      setLive(null);
      pending.current = setTimeout(() => setLive(failed), COMPLAIN);
    }
  }

  useEffect(() => {
    remembered.set(calculator.id, state);
  }, [state]);
  useEffect(() => {
    // A ?q= link fills the first field and runs, without saving to history. So does a shared mode.
    // A page can also run once as it opens, such as the UUID generator.
    if ((query && takesQuery(mode)) || state.opened || page.autorun) run(values);
    // \`history\` here is the results history, so the browser's is named in full.
    if (state.opened) window.history.replaceState(null, '', location.pathname + location.search);
    return stop;
  }, []);
  // `typed` counts changes made by the user, so this never fires for the app's own.
  useEffect(() => {
    if (!state.typed) return undefined;
    clearTimeout(pending.current);
    pending.current = setTimeout(() => {
      // With a file chosen, a change to the other fields shows a new result too.
      if (fileRef.current || previews(mode, values)) {
        run(values, { preview: true });
        return;
      }
      // A preview of what is gone is removed. A result that was run stays, finished or not.
      if (previewing.current) stop();
      setState((current) => (current.live?.preview ? { ...current, live: null } : current));
    }, SETTLE);
    return () => clearTimeout(pending.current);
  }, [state.typed]);

  const choose = (modeId, given) => {
    stop();
    setFile(null);
    const next = calculator.functions.find((m) => m.id === modeId) ?? calculator.functions[0];
    setState((current) => ({
      modeId: next.id,
      typed: current.typed,
      values: { ...current.values, [next.id]: startingValues(next, given ?? current.values[next.id]) },
      revision: current.revision + 1,
      live: null,
    }));
  };
  // `ran` is a button that sets a value and runs at once, so there is nothing to preview.
  const change = (fieldId, value, byApp = false, ran = false) => setState((current) => ({
    ...current,
    revision: current.revision + (byApp ? 1 : 0),
    typed: byApp || ran ? current.typed : (current.typed ?? 0) + 1,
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
    stop();
    setFile(null);
    const next = calculator.functions.find((m) => m.id === entry.fn);
    if (!next) return;
    setState((current) => ({
      modeId: next.id,
      typed: current.typed,
      values: { ...current.values, [next.id]: startingValues(next, entry.values) },
      revision: current.revision + 1,
      live: null,
    }));
  };
  // A file for the text box: it runs at once.
  const useFile = (chosen) => {
    setFile(chosen);
    if (chosen) run(values, { save: true, file: chosen });
    else setLive(null);
  };
  // A file for the code editor: its text goes in, and Data's From follows its type.
  // A file's text into a box, such as a Data editor or the texts to compare.
  const loadInto = async (target, chosen) => {
    try {
      const contents = await readFile(chosen, 'text', 10e6);
      const format = formatOf(chosen.name);
      const next = { ...values, [target.id]: contents };
      // Data's From follows the type of a file opened into its converter.
      if (format && target.id === 'input' && mode.fields.some((item) => item.id === 'from')) {
        next.from = format;
        // Converting to the same format would change nothing, so To moves to the other one.
        if (next.to === format) next.to = format === 'json' ? 'yaml' : 'json';
      }
      setState((current) => ({ ...current, revision: current.revision + 1, values: { ...current.values, [mode.id]: next } }));
      run(next, { preview: true });
    } catch (error) {
      setLive({ at: Date.now(), rows: [], expression: chosen.name, error: `Error: ${error.message}` });
    }
  };
  // Every box that takes a file, and where a file dropped elsewhere on the calculator goes.
  const fileTargets = mode.fields.filter(takesFile);
  const takesFiles = () => fileTargets.length > 0;
  const fileFor = (target) => (chosen) => (target.file ? useFile(chosen) : loadInto(target, chosen));
  // A file dropped on a box goes into it; one dropped anywhere else goes into the first box.
  const dropped = (event, chosen) => {
    const onto = event.composedPath?.().find((node) => node.dataset?.drop)?.dataset.drop;
    const target = fileTargets.find((item) => item.id === onto) ?? fileTargets[0];
    fileFor(target)(chosen);
  };
  // The whole calculator is a drop target while a file is dragged over it.
  const drag = {
    onDragOver: (event) => {
      if (!takesFiles() || !event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      setDragging(true);
      clearTimeout(dragTimer.current);
      dragTimer.current = setTimeout(() => setDragging(false), 200);
    },
    onDrop: (event) => {
      if (!takesFiles()) return;
      event.preventDefault();
      setDragging(false);
      const [chosen] = event.dataTransfer?.files ?? [];
      if (chosen) dropped(event, chosen);
    },
  };

  // Puts a result into this mode's input, when there is one obvious place for it.
  const reuse = (rows) => {
    const field = reuseTarget(mode, rows ?? []);
    return field && (() => change(field.id, String(rows[0][1]), true));
  };
  // The link that reopens an entry running, for modes that share their inputs.
  const linkFor = (item) => {
    const itemMode = calculator.functions.find((m) => m.id === (item.fn ?? mode.id));
    return openLink(location.origin + modePath(routes.pages, calculator.id, itemMode.id), itemMode, item.values ?? values);
  };
  const clearHistory = () => {
    history.clear(mode.id);
    setEntries(history.list());
    setLive(null);
  };

  // The tape reads oldest to newest, so the latest result sits next to the inputs.
  // Each mode lists only its own results, oldest first.
  const ownEntries = entries.filter((entry) => entry.fn === mode.id);
  const items = [...ownEntries].reverse();
  const saved = live && items.at(-1)?.at === live.at;
  if (saved) items[items.length - 1] = { ...items.at(-1), ...live };
  else if (live) items.push(live);
  // The newest result, for a field that shows it, such as the UUID mode's.
  const last = items.at(-1);
  const newest = last && !last.error && last.rows?.length ? { text: String(last.rows[0][1]), tag: last.expression.replace(/^UUID /, '') } : null;

  // The newest result is kept in view. With none yet, the page's heading is.
  useLayoutEffect(() => {
    tape.current.scrollTop = items.length ? tape.current.scrollHeight : 0;
  }, [about.path, items.length, live?.at, live?.rows?.length, live?.error, live?.confirm, live?.preview && String(live.rows[0]?.[1] ?? '').length]);

  const code = mode.fields.filter((field) => field.code);
  const editor = () => document.querySelector(`[data-field="field-${code.at(-1)?.id}"]`)?.controls;

  // Search lists this calculator's modes, the current one marked, before anything is typed.
  useEffect(() => {
    setActions(calculator.functions.map((m) => ({
      key: `mode-${m.id}`,
      mode: m.id,
      title: m.label,
      section: m.id === mode.id ? `${calculator.name}: current mode` : `${calculator.name} mode`,
      mark: m.id === mode.id ? '✓' : '›',
      run: () => choose(m.id),
    })));
    return () => setActions([]);
  }, [mode.id]);

  const field = (item) => (
    <Field
      key={item.id}
      field={item}
      values={values}
      revision={state.revision}
      value={values[item.id] ?? resolve(item.value) ?? ''}
      latest={newest}
      file={file}
      onFile={fileFor(item)}
      onChange={(value) => change(item.id, value)}
      onRun={(value) => {
        change(item.id, value, false, true);
        run({ ...values, [item.id]: value }, { save: true });
      }}
    />
  );
  // Consecutive fields naming the same row share it.
  const inRows = (fields) => fields.reduce((rows, item) => {
    const last = rows.at(-1);
    if (item.row && last?.[0].row === item.row) last.push(item);
    else rows.push([item]);
    return rows;
  }, []);

  // Options kept off the screen, such as Deg and Rad, show in search under the modes.
  const kept = mode.fields.filter((f) => f.menu);
  // Only when those options change: every update redraws search.
  const keptValues = JSON.stringify(kept.map((f) => values[f.id]));
  useEffect(() => {
    setOptions(kept.length ? <div class="options">{kept.map(field)}</div> : null);
  }, [mode.id, keptValues]);
  useEffect(() => () => setOptions(null), []);

  return (
    <main data-calculator={calculator.id} {...drag}>
      {/* Points at what a dropped file goes into, until there is a file or one is being dragged. */}
      {!file && !dragging && fileTargets.length > 0 && (
        <ChalkHint key={mode.id} target={`[data-drop="${fileTargets[0].id}"]`} />
      )}
      {dragging && <div class="drop-target" aria-hidden="true"><strong>Drop to open</strong><span>Read on this device, never uploaded</span></div>}
      <ol class="tape" ref={tape} aria-label="Results">
        {/* What this page is, above the oldest result. */}
        <li class="intro"><About pages={routes.pages} page={about} /></li>
        {items.map((item, i) => {
          const isLive = Boolean(live) && i === items.length - 1;
          return (
            <Entry
              key={item.at ?? i}
              item={item}
              live={isLive}
              onRestore={item.values ? () => restore(item) : undefined}
              onReuse={reuse(item.rows)}
              link={item.error || item.confirm ? null : linkFor(item)}
              onConfirm={(token) => run(values, { save: true, confirmed: token })}
            />
          );
        })}
      </ol>
      <form id={formId} key={mode.id} class="inputs" onSubmit={submit} onKeyDown={keys}>
        {inRows(mode.fields.filter((item) => !item.menu)).map((row) => [
          row.length === 1 ? field(row[0]) : (
            <div key={row[0].row} class="side-by-side">
              {row.map((item) => <div key={item.id}>{field(item)}</div>)}
            </div>
          ),
          // The editor's own actions sit under it.
          row.includes(code.at(-1)) && (
            <div key="editor-actions" class="editor-actions">
              <button type="button" onClick={() => editor()?.search()}>Find &amp; replace</button>
              <button type="button" onClick={() => change(code.at(-1).id, '', true)}>Clear input</button>
            </div>
          ),
        ])}
      </form>
      <Bar
        title={calculator.name}
        mode={mode.short}
        form={formId}
        onClear={ownEntries.length ? clearHistory : null}
      />
    </main>
  );
}
