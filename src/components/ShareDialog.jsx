import { useEffect, useState } from 'preact/hooks';
import { copyText } from './Snackbar.jsx';

let open = () => {};
export const showLink = (link) => open(link);

// The link, ready to click or copy, where there is no system share sheet.
export function ShareDialog() {
  const [link, setLink] = useState(null);
  useEffect(() => {
    open = setLink;
  }, []);
  if (!link) return null;
  return (
    <div class="share-link" role="dialog" aria-label="Share link">
      <p>Anyone with this link can read the result.</p>
      <a href={link} target="_blank" rel="noopener">{link}</a>
      <div class="share-actions">
        <button type="button" onClick={() => copyText(link, 'Link copied to clipboard!')}>Copy link</button>
        <button type="button" onClick={() => setLink(null)}>Close</button>
      </div>
    </div>
  );
}
