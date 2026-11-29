// Loads a pinned library the first time a mode needs it.
import libraries from '../libraries.yml';

const loading = new Map();

export function loadLibrary(name) {
  if (!loading.has(name)) {
    const library = libraries.find((entry) => entry.name === name);
    if (!library) return Promise.reject(new Error(`Unknown library: ${name}`));
    loading.set(name, new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement('script'), { src: library.src, integrity: library.integrity, crossOrigin: 'anonymous' });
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
