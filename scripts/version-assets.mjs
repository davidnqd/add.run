// Gives every publish new script and style addresses, so no browser or CDN cache can
// pair a new page with an old file. Usage: node version-assets.mjs <site> <out> <version>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const FOLDERS = ['js', 'css'];

export function versionAssets(site, out, version) {
  if (!/^[\w.-]+$/.test(version ?? '')) throw new Error('Give a version made of letters, digits, dots or dashes');
  // Copied first: the Jekyll action's output belongs to another user.
  fs.cpSync(site, out, { recursive: true });
  // The unversioned files stay, for pages cached before this publish.
  for (const folder of FOLDERS) {
    fs.cpSync(path.join(out, 'assets', folder), path.join(out, 'assets', 'v', version, folder), { recursive: true });
  }
  const references = new RegExp(`/assets/(${FOLDERS.join('|')})/`, 'g');
  for (const file of fs.readdirSync(out, { recursive: true })) {
    if (!file.endsWith('.html') && file !== 'sw.js') continue;
    const target = path.join(out, file);
    fs.writeFileSync(target, fs.readFileSync(target, 'utf8').replace(references, `/assets/v/${version}/$1/`));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) versionAssets(...process.argv.slice(2));
