// Runs the user's own script. This page is loaded in a sandboxed frame, so it has an opaque
// origin: no access to add.run's storage, caches or page. The script runs in a worker, which
// ends with the frame if it takes too long. Served with a policy that allows eval.
const worker = `
self.onmessage = async ({ data: { code, input } }) => {
  const logs = [];
  const show = (value) => {
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value, null, 2) ?? String(value);
    } catch {
      return String(value);
    }
  };
  for (const name of ['log', 'info', 'warn', 'error']) console[name] = (...values) => { if (logs.length < 200) logs.push(values.map(show).join(' ')); };
  try {
    const AsyncFunction = (async () => {}).constructor;
    const result = await new AsyncFunction('input', 'include', code)(input, (url) => importScripts(url));
    self.postMessage({ result: show(result), logs: logs.join('\\n') });
  } catch (error) {
    self.postMessage({ failure: String(error), logs: logs.join('\\n') });
  }
};
`;
const home = new URL(location.href).origin;

addEventListener('message', (event) => {
  if (event.source !== parent || event.origin !== home) return;
  const running = new Worker(URL.createObjectURL(new Blob([worker], { type: 'text/javascript' })));
  running.onmessage = ({ data }) => parent.postMessage(data, home);
  running.onerror = (error) => parent.postMessage({ failure: error.message || 'The script could not run' }, home);
  try {
    running.postMessage(event.data);
  } catch {
    parent.postMessage({ failure: 'That input cannot be passed to a script' }, home);
  }
});
parent.postMessage({ ready: true }, home);
