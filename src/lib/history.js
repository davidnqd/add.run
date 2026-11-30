// Previous results, kept in the storage given. Storage can be missing or throw.
export const LIMIT = 50;

// A stand-in that lasts only while the app is open, for inputs that may be secrets.
export function memoryStorage() {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
}

// A one-line form of what was typed, for the list.
export function brief(text, length = 60) {
  const line = String(text).replace(/\s+/g, ' ').trim();
  return line.length > length ? `${line.slice(0, length - 1)}…` : line;
}

export function createHistory(name, storage) {
  const key = `addrun-history-${name}`;
  const list = () => {
    try {
      const saved = JSON.parse(storage.getItem(key));
      return Array.isArray(saved) ? saved.filter((e) => e && typeof e.expression === 'string' && e.values) : [];
    } catch {
      return [];
    }
  };
  const save = (entries) => {
    try {
      storage.setItem(key, JSON.stringify(entries));
    } catch {
      // A full or blocked store only costs the history.
    }
  };
  return {
    list,
    add: (entry) => save([entry, ...list()].slice(0, LIMIT)),
    // With a mode, only that mode's results go.
    clear: (fn) => save(fn ? list().filter((entry) => entry.fn !== fn) : []),
  };
}
