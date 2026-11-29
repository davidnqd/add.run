import { SITE } from '../router.js';
import { Icon } from './Icon.jsx';
import { showLink } from './ShareDialog.jsx';
import { toast } from './Snackbar.jsx';

// Shares the site itself, with the system share sheet where there is one.
async function share() {
  const url = `${SITE}/`;
  if (!navigator.share) {
    showLink(url, 'Share add.run with this link.');
    return;
  }
  try {
    await navigator.share({ title: 'add.run', url });
  } catch (error) {
    // Closing the share sheet is not a failure.
    if (error.name !== 'AbortError') toast('Could not share the link.');
  }
}

export const SiteShare = () => (
  <button type="button" class="round" aria-label="Share add.run" title="Share add.run" onClick={share}>
    <Icon><path d="M12 15V4m0 0L8 8m4-4 4 4" /><path d="M8 11H6v9h12v-9h-2" /></Icon>
  </button>
);
