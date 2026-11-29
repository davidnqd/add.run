// Workbox silently caches nothing when an address is listed twice, so the build fails instead.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

export function precacheEntries(worker) {
  return [...worker.matchAll(/\{url:"([^"]+)"/g)].map(([, url]) => url);
}

export function precacheProblems(entries) {
  if (!entries.length) return ['The offline file list is empty'];
  return [...new Set(entries.filter((url, i) => entries.indexOf(url) !== i))].map((url) => `Listed twice for offline use: ${url}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const problems = precacheProblems(precacheEntries(fs.readFileSync('dist/sw.js', 'utf8')));
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
