export function countText(text, wordsPerMinute = 200) {
  const words = text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  return {
    words,
    characters: [...new Intl.Segmenter().segment(text)].length,
    charactersNoSpaces: [...new Intl.Segmenter().segment(text.replace(/\s/g, ''))].length,
    lines: text === '' ? 0 : text.split(/\r\n|\r|\n/).length,
    readingMinutes: Math.ceil(words / wordsPerMinute),
  };
}

export function splitWords(text) {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .match(/[\p{L}\p{N}]+/gu)?.map((word) => word.toLowerCase()) ?? [];
}

const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);

export const toCamelCase = (text) => splitWords(text).map((w, i) => (i ? capitalise(w) : w)).join('');
export const toSnakeCase = (text) => splitWords(text).join('_');
export const toKebabCase = (text) => splitWords(text).join('-');
