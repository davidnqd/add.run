import { shareLink } from '../share.js';
import { showLink } from './ShareDialog.jsx';
import { copyText, toast } from './Snackbar.jsx';

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" width="1.35em" height="1.35em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{children}</svg>
);

// Icons alone, named for screen readers and on hover.
const CopyButton = ({ text }) => (
  <button type="button" class="icon" aria-label="Copy" title="Copy" disabled={!text} onClick={() => copyText(text)}>
    <Icon><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" /></Icon>
  </button>
);

const ReuseButton = ({ onClick }) => (
  <button type="button" class="icon" aria-label="Use as input" title="Use as input" disabled={!onClick} onClick={onClick}>
    <Icon><path d="M12 4v11m0 0-5-5m5 5 5-5" /><path d="M5 20h14" /></Icon>
  </button>
);

async function share(text, entry) {
  if (!navigator.share) {
    const link = shareLink(location.origin + location.pathname, entry);
    if (link) showLink(link);
    else await copyText(text, 'Too long for a link, so the result was copied.');
    return;
  }
  try {
    await navigator.share({ text });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (error.name !== 'AbortError') toast('Could not share that result.');
  }
}

// The same buttons in the same places on the result and on every history entry: those that
// don't apply are greyed out. Nothing leaves the device until Share or Copy.
export function ResultActions({ text, entry, onReuse }) {
  return (
    <span class="result-actions">
      <ReuseButton onClick={onReuse} />
      <CopyButton text={text} />
      <button type="button" class="icon" aria-label="Share" title={navigator.share ? 'Share' : 'Share a link'} disabled={!text} onClick={() => share(text, entry)}>
        <Icon><path d="M12 15V4m0 0L8 8m4-4 4 4" /><path d="M8 11H6v9h12v-9h-2" /></Icon>
      </button>
    </span>
  );
}
