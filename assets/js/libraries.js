// Loads a pinned library the first time a function needs it. The list comes from the page.
const loading = new Map();

export function loadLibrary(name) {
  if (!loading.has(name)) {
    const entry = document.querySelector(`#libraries [data-name="${name}"]`);
    if (!entry) return Promise.reject(new Error(`Unknown library: ${name}`));
    loading.set(name, new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement('script'), {
        src: entry.dataset.src, integrity: entry.dataset.integrity, crossOrigin: 'anonymous',
      });
      script.onload = () => resolve();
      script.onerror = () => {
        loading.delete(name);
        script.remove();
        reject(new Error(`Could not load ${name}. Are you offline?`));
      };
      document.head.append(script);
    }));
  }
  return loading.get(name);
}
