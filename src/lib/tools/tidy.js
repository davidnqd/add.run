// Rewrites JSON or YAML tidily. YAML comments are not kept.
export function tidy(text, language, { JSON5, jsyaml }) {
  if (!text.trim()) return text;
  if (language === 'json') return JSON.stringify(JSON5.parse(text), null, 2);
  return jsyaml.dump(jsyaml.load(text));
}
