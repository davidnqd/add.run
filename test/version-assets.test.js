import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { versionAssets } from '../scripts/version-assets.mjs';

// A built site with one page, a service worker and a script that imports another.
function publish(version = 'abc123') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'addrun-'));
  const files = {
    'index.html': '<link href="/assets/css/styles.css"><script src="/assets/js/page.js"></script><img src="/assets/icons/i.png">',
    'sw.js': "const LOCAL = ['/assets/js/page.js', '/assets/css/styles.css'];",
    'assets/js/page.js': "import './tools/a.js';",
    'assets/js/tools/a.js': '',
    'assets/css/styles.css': '',
    'assets/icons/i.png': '',
  };
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, 'site', name)), { recursive: true });
    fs.writeFileSync(path.join(root, 'site', name), text);
  }
  const out = path.join(root, 'out');
  versionAssets(path.join(root, 'site'), out, version);
  return { read: (name) => fs.readFileSync(path.join(out, name), 'utf8'), has: (name) => fs.existsSync(path.join(out, name)) };
}

for (const file of ['index.html', 'sw.js']) {
  test(`${file} points at versioned scripts and styles that exist`, () => {
    const site = publish();

    const references = [...site.read(file).matchAll(/\/(assets\/(?:v\/abc123\/)?(?:js|css)\/[\w./-]+)/g)].map((m) => m[1]);

    assert.equal(references.length, 2);
    assert.deepEqual(references.filter((r) => !r.startsWith('assets/v/abc123/') || !site.has(r)), []);
  });
}

test('imported modules are copied beside their importer', () => {
  const site = publish();

  const copied = site.has('assets/v/abc123/js/tools/a.js');

  assert.ok(copied);
});

test('unversioned files remain for cached pages', () => {
  const site = publish();

  const kept = site.has('assets/js/page.js');

  assert.ok(kept);
});

test('icons keep their address', () => {
  const site = publish();

  const page = site.read('index.html');

  assert.match(page, /"\/assets\/icons\/i\.png"/);
});

test('a missing or odd version is rejected', () => {
  const version = '../x';

  const run = () => publish(version);

  assert.throws(run, /version/);
});
