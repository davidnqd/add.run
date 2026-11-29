import { useEffect, useState } from 'preact/hooks';

let show = () => {};
export const toast = (message) => show(message);

export async function copyText(text) {
  await navigator.clipboard.writeText(text);
  toast('Output copied to clipboard!');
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
