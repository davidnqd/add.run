import { useEffect, useState } from 'preact/hooks';

let show = () => {};
export const toast = (message) => show(message);

// The older way, for pages the browser doesn't trust with the clipboard (plain http) or refuses.
function copyBySelection(text) {
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.setAttribute('aria-hidden', 'true');
  box.style.position = 'fixed';
  box.style.opacity = '0';
  document.body.append(box);
  box.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

export async function copyText(text, message = 'Output copied to clipboard!') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    if (!copyBySelection(text)) {
      toast("Couldn't copy. Select the text and copy it instead.");
      return;
    }
  }
  toast(message);
}

export function Snackbar() {
  const [message, setMessage] = useState(null);
  useEffect(() => {
    let timer;
    show = (text) => {
      clearTimeout(timer);
      setMessage(text);
      timer = setTimeout(() => setMessage(null), 3000);
    };
    return () => clearTimeout(timer);
  }, []);
  return <div id="snackbar" role="status" class={message ? 'show' : ''}>{message}</div>;
}
