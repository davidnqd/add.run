import { asText } from '../form.js';
import { copyText } from './Snackbar.jsx';

// A result opened from a link. Everything in it is written as text.
export function SharedResult({ result, onClose }) {
  return (
    <section class="shared" aria-label="Shared result">
      <p><strong>Shared with you.</strong> add.run didn't calculate or check this.</p>
      <div class="results">
        {result.expression && <div class="expression">{result.expression}</div>}
        <dl>
          {result.rows.map(([label, value]) => (
            <>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </>
          ))}
        </dl>
      </div>
      <div class="share-actions">
        <button type="button" onClick={() => copyText(asText(result.rows))}>Copy</button>
        <button type="button" onClick={onClose}>Dismiss</button>
      </div>
    </section>
  );
}
