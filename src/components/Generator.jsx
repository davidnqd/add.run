import { useState } from 'preact/hooks';
import { ResultActions } from './ResultActions.jsx';

const GENERATORS = { uuid: () => crypto.randomUUID() };

export function Generator({ name }) {
  const [value, setValue] = useState(() => GENERATORS[name]());
  return (
    <>
      <button type="button" class="generate" onClick={() => setValue(GENERATORS[name]())}>Generate 🔄</button>
      <div class="field-label">
        <span>Output</span>
        <ResultActions text={value} />
      </div>
      <pre id="output" aria-live="polite">{value}</pre>
    </>
  );
}
