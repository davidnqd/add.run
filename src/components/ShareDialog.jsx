import { useEffect, useState } from 'preact/hooks';
import { copyText } from './Snackbar.jsx';

let open = () => {};
export const showLink = (link, note = 'Anyone with this link can read the result.') => open({ link, note });

// The link, ready to click or copy, where there is no system share sheet.
export function ShareDialog() {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    open = setShown;
  }, []);
  if (!shown) return null;
  const { link, note } = shown;
  return (
    <div class="share-link" role="dialog" aria-label="Share link">
      <p>{note}</p>
      <a href={link} target="_blank" rel="noopener">{link}</a>
      <div class="share-actions">
        <button type="button" onClick={() => copyText(link, 'Link copied to clipboard!')}>Copy link</button>
        <button type="button" onClick={() => setShown(null)}>Close</button>
      </div>
    </div>
  );
}
