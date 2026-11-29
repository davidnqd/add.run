export function runRegex(pattern, flags, text, limit = 1000) {
  const global = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
  const matches = [];
  for (const match of text.matchAll(global)) {
    matches.push({ index: match.index, match: match[0], groups: match.slice(1), named: { ...match.groups } });
    if (!flags.includes('g') || matches.length >= limit) break;
  }
  return matches;
}

// Browser only. A runaway pattern is stopped by ending its worker.
export function runRegexInWorker(pattern, flags, text, timeout = 2000) {
  const worker = new Worker(new URL('./regex.worker.js', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(reject, new Error('The pattern took too long and was stopped')), timeout);
    const finish = (settle, value) => {
      clearTimeout(timer);
      worker.terminate();
      settle(value);
    };
    worker.onmessage = ({ data }) => (data.error ? finish(reject, new Error(data.error)) : finish(resolve, data.matches));
    worker.onerror = (event) => finish(reject, new Error(event.message || 'The worker failed'));
    worker.postMessage({ pattern, flags, text });
  });
}
