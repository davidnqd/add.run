const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Replaces every match. As plain text, both strings are taken exactly as typed; as a
// regular expression, the replacement may use $1 and $<name>.
export function replaceText(text, find, replacement, { regex = false, ignoreCase = false } = {}) {
  if (!find) throw new Error('Enter something to find');
  const pattern = new RegExp(regex ? find : literal(find), ignoreCase ? 'gi' : 'g');
  return {
    text: text.replace(pattern, regex ? replacement : () => replacement),
    count: [...text.matchAll(pattern)].length,
  };
}

// Browser only. A runaway pattern is stopped by ending its worker.
export function replaceInWorker(text, find, replacement, options) {
  return askRegexWorker({ replace: { text, find, replacement, options } }).then((data) => data.replaced);
}

// Browser only.
function askRegexWorker(message, timeout = 2000) {
  const worker = new Worker(new URL('./regex.worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(reject, new Error('The pattern took too long and was stopped')), timeout);
    const finish = (settle, value) => {
      clearTimeout(timer);
      worker.terminate();
      settle(value);
    };
    worker.onmessage = ({ data }) => (data.error ? finish(reject, new Error(data.error)) : finish(resolve, data));
    worker.onerror = (event) => finish(reject, new Error(event.message || 'The worker failed'));
    worker.postMessage(message);
  });
}
