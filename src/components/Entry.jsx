import { brief } from '../lib/history.js';
import { asText } from '../form.js';
import { ResultActions } from './ResultActions.jsx';

// One line of the tape: what was run and what came out, then the buttons.
export function Entry({ item, live, onRestore, onReuse, onConfirm, link }) {
  const rows = item.rows ?? [];
  const body = (
    <>
      {item.expression && <span class="expression">{item.expression}</span>}
      {item.error}
      {rows.length > 0 && (
        <dl>
          {rows.map(([label, value]) => (
            <>
              <dt>{label}</dt>
              <dd>{live ? value : brief(value, 200)}</dd>
            </>
          ))}
        </dl>
      )}
    </>
  );
  return (
    <li class={item.preview ? 'answer live preview' : live ? 'answer live' : 'answer'}>
      {item.confirm ? (
        <div class="results">
          <p>{item.confirm.message}</p>
          <button type="button" onClick={() => onConfirm(item.confirm.token)}>{item.confirm.label}</button>
        </div>
      ) : (
        // Tapping an earlier entry puts its inputs back.
        <div
          class={item.error ? 'results error' : 'results'}
          aria-live={live ? 'polite' : undefined}
          role={onRestore ? 'button' : undefined}
          tabIndex={onRestore ? 0 : undefined}
          onClick={onRestore}
          onKeyDown={onRestore && ((event) => { if (event.key === 'Enter') onRestore(); })}
        >
          {body}
        </div>
      )}
      <ResultActions text={asText(rows)} entry={item} onReuse={onReuse} link={link} />
    </li>
  );
}
