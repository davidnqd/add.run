// Diff is the global from the jsdiff CDN script.
export function diffText(before, after, Diff) {
  return Diff.diffLines(before, after).flatMap((part) => {
    const type = part.added ? 'added' : part.removed ? 'removed' : 'same';
    return part.value.replace(/\n$/, '').split('\n').map((line) => ({ type, line }));
  });
}
