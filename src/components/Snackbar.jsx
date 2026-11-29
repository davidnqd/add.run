import { useEffect, useState } from 'preact/hooks';

let show = () => {};
export const toast = (message) => show(message);

export async function copyText(text, message = 'Output copied to clipboard!') {
  await navigator.clipboard.writeText(text);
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
