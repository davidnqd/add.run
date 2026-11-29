// Ranks tools and actions for the spotlight. Lower is better; null means no match.
export function score(item, query) {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return 0;
  const title = item.title.toLowerCase();
  if (title.startsWith(wanted)) return 0;
  if (title.split(/\s+/).some((word) => word.startsWith(wanted))) return 1;
  if (title.includes(wanted)) return 2;
  return `${item.section ?? ''} ${item.text ?? ''}`.toLowerCase().includes(wanted) ? 3 : null;
}

// Best first. With nothing typed, recently opened tools lead.
export function rank(items, query, recent = []) {
  const order = (item) => {
    const at = recent.indexOf(item.href);
    return at < 0 ? recent.length : at;
  };
  return items.map((item, index) => ({ item, index, score: score(item, query) }))
    .filter((entry) => entry.score !== null)
    .sort((a, b) => a.score - b.score || (query.trim() ? 0 : order(a.item) - order(b.item)) || a.index - b.index)
    .map((entry) => entry.item);
}
