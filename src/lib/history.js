// Calculator history kept in this browser only. Storage can be missing or throw.
export const LIMIT = 50;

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
    clear: () => save([]),
  };
}
