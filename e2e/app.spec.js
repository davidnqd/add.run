import { expect, test } from '@playwright/test';

const editor = (page, id = 'input') => page.locator(`[data-field="field-${id}"] .cm-content`);
const text = (page, id = 'input') => page.locator(`[data-field="field-${id}"]`).evaluate((host) => host.controls && host.shadowRoot.querySelector('.cm-content').innerText.replace(/\n$/, ''));
const run = (page) => page.getByRole('button', { name: 'Run', exact: true }).click();
const entries = (page) => page.locator('.tape > li.answer');

test.beforeEach(async ({ page }) => {
  page.errors = [];
  page.on('pageerror', (error) => {
    // WebKit reports a service worker download cut off by navigating away as a page error.
    if (!/sw\.js due to access control checks/.test(error.message)) page.errors.push(error.message);
  });
});
test.afterEach(async ({ page }) => {
  expect(page.errors).toEqual([]);
});

test('fast typing in the editor keeps exactly what was typed', async ({ page }) => {
  await page.goto('/data?mode=convert');
  await editor(page).click();

  await page.keyboard.type('name: hello world, again and again');

  await expect.poll(() => text(page)).toBe('name: hello world, again and again');
});

test('a large paste is accepted and converted', async ({ page }) => {
  await page.goto('/data?mode=convert');
  await editor(page).click();
  const large = `[${Array.from({ length: 3000 }, (_, i) => i).join(',')}]`;

  await page.keyboard.insertText(large);
  await run(page);

  await expect(entries(page).last()).toContainText('- 0');
});

test('restoring an earlier entry replaces the text, and undo brings the newer text back', async ({ page }) => {
  await page.goto('/data?mode=convert');
  await editor(page).click();
  await page.keyboard.type('11');
  await run(page);
  await editor(page).click();
  await page.keyboard.press('End');
  await page.keyboard.type('22');

  await entries(page).first().locator('.results').click();
  await expect.poll(() => text(page)).toBe('11');
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+z');

  await expect.poll(() => text(page)).toBe('1122');
});

test('switching modes and back keeps what was typed', async ({ page }) => {
  await page.goto('/data?mode=convert');
  await editor(page).click();
  await page.keyboard.type('abc');

  for (const mode of ['validate', 'convert']) {
    await page.locator('.round.mode').click();
    await page.locator(`.spotlight [data-mode="${mode}"]`).click();
  }

  await expect.poll(() => text(page)).toBe('abc');
});

test('results read from oldest to newest, with the newest next to the inputs', async ({ page }) => {
  await page.goto('/number?mode=keypad');

  for (const sum of ['1+1', '2+3']) {
    await page.locator('#field-expression').fill(sum);
    await run(page);
  }

  await expect(entries(page)).toHaveCount(2);
  await expect(entries(page).first()).toContainText('1+1');
  await expect(entries(page).last()).toContainText('2+3');
  const [tape, form] = await Promise.all([entries(page).last().boundingBox(), page.locator('.inputs').boundingBox()]);
  expect(tape.y + tape.height).toBeLessThanOrEqual(form.y);
});

async function script(page, code, input = '') {
  await page.goto('/data?mode=script');
  // Emptied directly: the select-all key differs by platform, even under one device profile.
  await expect(editor(page, 'script')).toBeVisible();
  await page.locator('[data-field="field-script"]').evaluate((host) => host.controls.setValue(''));
  await editor(page, 'script').click();
  await page.keyboard.insertText(code);
  if (input) {
    await editor(page).click();
    await page.keyboard.insertText(input);
  }
  await run(page);
}

test('a script gets the input and shows what it returns', async ({ page }) => {
  const code = 'return input.items.length * 21';

  await script(page, code, 'items: [a, b]');

  await expect(entries(page).last()).toContainText('42');
});

test('a script cannot read what add.run has stored or cached', async ({ page }) => {
  await page.goto('/data');
  await page.evaluate(async () => {
    localStorage.setItem('planted', 'SECRET');
    await (await caches.open('planted')).put('/planted', new Response('SECRET'));
  });
  // Some browsers give the frame empty caches of its own, others refuse. Neither shows ours.
  const code = 'let found = "nothing"; try { const hit = await caches.match("/planted"); if (hit) found = await hit.text(); } catch {} return [self.origin, typeof localStorage, found].join(" ")';

  await script(page, code);

  await expect(entries(page).last()).toContainText('null undefined nothing');
});

test('a script that never ends is stopped and the page keeps responding', async ({ page }) => {
  const code = 'while (true) {}';

  await script(page, code);

  await expect(entries(page).last()).toContainText('did not finish', { timeout: 10000 });
  await page.locator('.round.mode').click();
  await expect(page.locator('.spotlight')).toBeVisible();
});

test('a link cannot supply a script that runs', async ({ page }) => {
  const address = '/data?mode=script&q=return%20%22injected%22';

  await page.goto(address);
  await expect(editor(page, 'script')).toBeVisible();

  await expect(entries(page)).toHaveCount(0);
  expect(await text(page, 'script')).not.toContain('injected');
});

test('the whole keypad is on screen without scrolling', async ({ page }) => {
  await page.goto('/number?mode=keypad');

  const keys = page.locator('.keypad button');
  await expect(keys.first()).toBeVisible();

  const [first, last, bar] = await Promise.all([keys.first().boundingBox(), keys.last().boundingBox(), page.locator('.bar').boundingBox()]);
  expect(first.y).toBeGreaterThan(0);
  expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
});

test('the tip jar is beside Home and not in the mode menu', async ({ page }) => {
  await page.goto('/data');
  const cup = page.locator('.bar').getByRole('link', { name: 'Tip Jar' });
  await expect(cup).toHaveAttribute('href', 'https://ko-fi.com/davidnqd');

  await page.locator('.round.mode').click();

  await expect(page.locator('.spotlight')).toBeVisible();
  await expect(page.locator('.spotlight a')).toHaveCount(0);
});

test('the main text box is named by its placeholder, without a visible label', async ({ page }) => {
  await page.goto('/string');

  const box = page.getByRole('textbox', { name: 'Text' });

  await expect(box).toHaveAttribute('placeholder', 'Enter your text...');
  await expect(page.locator('label[for="field-input"]')).toHaveCount(0);
});

test('the home page keeps the copyright, tip jar and search on one line', async ({ page }) => {
  await page.goto('/');
  const bar = page.locator('.bar');

  const boxes = await Promise.all([bar.locator('.copyright'), bar.getByRole('link', { name: 'Tip Jar' }), bar.getByRole('button', { name: 'Search tools' })].map((part) => part.boundingBox()));

  const [text, cup, search] = boxes;
  const middle = (box) => box.y + box.height / 2;
  expect(Math.abs(middle(text) - middle(search))).toBeLessThan(4);
  expect(Math.abs(middle(cup) - middle(search))).toBeLessThan(4);
  expect(search.x - (cup.x + cup.width)).toBeLessThan(24);
});

const UUID_V4 = /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}/;

test('the UUID generator shows a version 4 UUID as it opens', async ({ page }) => {
  const address = '/generate-uuid';

  await page.goto(address);

  await expect(entries(page)).toHaveCount(1);
  await expect(entries(page).last()).toContainText(UUID_V4);
});

test('Run on the UUID generator makes a different one', async ({ page }) => {
  await page.goto('/generate-uuid');
  const first = (await entries(page).last().innerText()).match(UUID_V4)[0];

  await run(page);

  await expect(entries(page).last()).toContainText(UUID_V4);
  expect((await entries(page).last().innerText()).match(UUID_V4)[0]).not.toBe(first);
});

test('the UUID mode has no text box, and v7 makes a time-ordered one', async ({ page }) => {
  await page.goto('/generate-uuid');

  // Only the read-only Latest box: nothing to type into.
  await expect(page.locator('.inputs textarea:not([readonly]), .inputs input[type="text"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'v7 (time ordered)' }).click();

  await expect(entries(page).last()).toContainText(/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
  await page.goto('/string');
  await expect(page.getByRole('button', { name: 'v4 (random)' })).toHaveCount(0);
});

test('each mode lists only its own results', async ({ page }) => {
  await page.goto('/generate-uuid');
  await page.getByRole('button', { name: 'v4 (random)' }).click();
  await expect(entries(page)).toHaveCount(1);

  await page.locator('.round.mode').click();
  await page.locator('.spotlight [data-mode="encode"]').click();

  await expect(page.locator('.round.mode')).toContainText('Encode');
  await expect(entries(page)).toHaveCount(0);
  await page.locator('.round.mode').click();
  await page.locator('.spotlight [data-mode="uuid"]').click();
  await expect(entries(page).first()).toContainText('UUID v4');
});

test('Copy still works where the browser offers no clipboard access', async ({ page }) => {
  // As on a plain http address.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
  await page.goto('/generate-uuid');
  const shown = (await entries(page).last().innerText()).match(UUID_V4)[0];

  await entries(page).last().getByRole('button', { name: 'Copy' }).click();

  await expect(page.locator('#snackbar')).toHaveText('Output copied to clipboard!');
  await page.goto('/string');
  await page.getByRole('textbox', { name: 'Text' }).click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+v' : 'Control+v');
  await expect(page.getByRole('textbox', { name: 'Text' })).toHaveValue(shown);
});

test('the UUID mode shows the newest in a centered box with its own Copy', async ({ page }) => {
  await page.goto('/generate-uuid');
  const box = page.locator('#field-latest');
  await expect(box).toHaveText(UUID_V4);
  await expect(box).toHaveCSS('text-align', 'center');
  await expect(page.locator('#field-latest-label')).toHaveText('Latest · v4');
  // Centered top to bottom as well as across.
  const [outer, inner] = await Promise.all([box.boundingBox(), box.evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return { y: r.y, height: r.height }; })]);
  expect(Math.abs((inner.y + inner.height / 2) - (outer.y + outer.height / 2))).toBeLessThan(3);

  await page.getByRole('button', { name: 'v7 (time ordered)' }).click();

  await expect(box).toHaveText(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
  await expect(page.locator('#field-latest-label')).toHaveText('Latest · v7');
  await expect(page.getByRole('button', { name: 'v7 (time ordered)' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Copy latest' }).click();
  await expect(page.locator('#snackbar')).toHaveText('Output copied to clipboard!');
  const [heading, pill, inputs] = await Promise.all([page.locator('.actions-group > span'), page.locator('.pill.actions.center'), page.locator('.inputs')].map((part) => part.boundingBox()));
  const middle = (box) => box.x + box.width / 2;
  expect(Math.abs(middle(heading) - middle(inputs))).toBeLessThan(4);
  expect(Math.abs(middle(pill) - middle(inputs))).toBeLessThan(4);
});

test('other String pages do not run as they open', async ({ page }) => {
  const address = '/sha-256-digest';

  await page.goto(address);

  await expect(page.locator('.about')).toBeVisible();
  await expect(entries(page)).toHaveCount(0);
});

test('the address and heading follow the mode', async ({ page }) => {
  await page.goto('/timestamp');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Unix Timestamp Converter');

  await page.locator('.round.mode').click();
  await page.locator('.spotlight [data-mode="age"]').click();

  await expect(page).toHaveURL(/\/age-calculator$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Age Calculator');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://add.run/age-calculator');
});

test('a sidebar link opens that tool', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/word-counter');

  await page.getByRole('navigation', { name: 'All tools' }).getByRole('link', { name: 'UUID' }).click();

  await expect(page).toHaveURL(/\/generate-uuid$/);
  await expect(page.locator('.round.mode')).toContainText('UUID');
});

test('phones show no related tools list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });

  await page.goto('/word-counter');

  await expect(page.locator('.about')).toBeVisible();
  await expect(page.locator('.about').getByRole('link')).toHaveCount(0);
});

test('a page has its heading and text before any script runs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  await page.goto('/base64-decoder');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Base64 Decoder');
  await expect(page.getByRole('navigation', { name: 'All tools' }).getByRole('link', { name: 'URL' })).toBeVisible();
  await context.close();
});

test('a result shows while typing, and only Run adds it to history', async ({ page }) => {
  await page.goto('/calculator');
  const box = page.locator('#field-expression');

  await box.fill('6*7');
  await expect(entries(page)).toContainText(['42']);
  await box.fill('6*8');
  await expect(entries(page)).toContainText(['48']);
  await expect(entries(page)).toHaveCount(1);
  await run(page);
  await box.fill('6*9');

  await expect(entries(page)).toContainText(['48', '54']);
});

test('Run pressed straight after typing is kept in history', async ({ page }) => {
  await page.goto('/calculator');

  await page.locator('#field-expression').fill('2+2');
  await run(page);
  // Longer than the pause that shows a live result.
  await page.waitForTimeout(600);

  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator('.tape > li.preview')).toHaveCount(0);
});

test('the Hash mode shows the hash as you type, and one tap changes algorithm', async ({ page }) => {
  await page.goto('/md5-digest');

  await page.getByRole('textbox', { name: 'Text' }).fill('abc');

  await expect(entries(page).last()).toContainText('900150983cd24fb0d6963f7d28e17f72');
  await page.locator('.operations button[value="SHA-256"]').click();
  await expect(entries(page).last()).toContainText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await expect(page.locator('.operations button[value="SHA-256"]')).toHaveAttribute('aria-pressed', 'true');
});

test('without secure-page hashing, SHA explains itself instead of failing', async ({ page }) => {
  // As over plain http on a local network.
  await page.addInitScript(() => { Object.defineProperty(crypto, 'subtle', { value: undefined }); });
  await page.goto('/sha-256-digest');

  await page.getByRole('textbox', { name: 'Text' }).fill('abc');

  await expect(entries(page).last()).toContainText('only allows SHA hashing on secure pages', { timeout: 5000 });
  await expect(entries(page).last()).not.toContainText('undefined');
});

// SHA-256 of the bytes "abc", which a file of those three letters holds.
const ABC_SHA256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const abcFile = { name: 'abc.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') };

test('a chosen file is hashed on the device and checked against a published checksum', async ({ page }) => {
  await page.goto('/sha-256-digest');

  await page.getByLabel('Choose a file').setInputFiles(abcFile);

  await expect(page.locator('.file-chip')).toContainText('abc.txt');
  await expect(entries(page).last()).toContainText(ABC_SHA256);
  await expect(entries(page).last()).toContainText('SHA-256 of abc.txt');
  await page.locator('#field-expected').fill(ABC_SHA256.toUpperCase());
  await expect(entries(page).last()).toContainText('✓ Matches the expected checksum');
  await page.locator('#field-expected').fill('deadbeef');
  await expect(entries(page).last()).toContainText('✗ Does not match');
  await page.getByRole('button', { name: 'Remove file' }).click();
  await expect(page.getByRole('textbox', { name: 'Text' })).toBeVisible();
});

test('a file dropped on the calculator is hashed', async ({ page }) => {
  await page.goto('/sha-256-digest');
  await expect(page.locator('.about')).toBeVisible();

  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['abc'], 'dropped.txt'));
    const main = document.querySelector('main[data-calculator]');
    main.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }));
    main.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
  });

  await expect(page.locator('.file-chip')).toContainText('dropped.txt');
  await expect(entries(page).last()).toContainText(ABC_SHA256);
});

// Fires a file drop at an element, inside the editor's shadow root if need be.
const dropOnto = (page, selector, contents, name) => page.evaluate(({ selector: where, contents: body, name: called }) => {
  const host = document.querySelector('[data-field="field-input"]');
  const target = host?.shadowRoot?.querySelector(where) ?? document.querySelector(where);
  const transfer = new DataTransfer();
  transfer.items.add(new File([body], called));
  for (const kind of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(kind, { dataTransfer: transfer, bubbles: true, cancelable: true, composed: true, clientX: 60, clientY: 20 }));
}, { selector, contents, name });

test('wide screens chalk "Drop files here" beside the text box, until a file is chosen', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('/sha-256-digest');
  const hint = page.locator('.chalk-hint');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Drop files');

  const [box, side, tip] = await Promise.all([page.locator('#field-input').boundingBox(), page.locator('main[data-calculator]').boundingBox(), hint.boundingBox()]);

  expect(tip.x).toBeGreaterThanOrEqual(side.x + side.width);
  expect(tip.x + tip.width).toBeLessThanOrEqual(1500);
  // The arrow's tip is level with the middle of the text box.
  expect(Math.abs(tip.y + 222 - (box.y + box.height / 2))).toBeLessThan(6);
  await page.getByLabel('Choose a file').setInputFiles(abcFile);
  await expect(hint).toHaveCount(0);
});

test('narrower screens and tools without files have no chalk hint', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/sha-256-digest');
  await expect(page.locator('.about')).toBeVisible();
  await expect(page.locator('.chalk-hint')).toBeHidden();

  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('/calculator');

  await expect(page.locator('.about')).toBeVisible();
  await expect(page.locator('.chalk-hint')).toHaveCount(0);
});

test('every box that takes a file has the same clip', async ({ page }) => {
  for (const [address, boxes] of [
    ['/sha-256-digest', ['Text']],
    ['/hmac-generator', ['Message']],
    ['/find-and-replace', ['Text']],
    ['/text-diff', ['Before', 'After']],
    ['/data-converter', ['Input']],
    ['/schema-validator', ['Document (YAML or JSON)', 'Schema (empty uses the document\'s "$schema")']],
  ]) {
    await page.goto(address);
    for (const name of boxes) await expect(page.getByLabel(`Choose a file for ${name}`, { exact: true })).toHaveCount(1);
  }
});

test('a text file goes into the box it is chosen or dropped for', async ({ page }) => {
  await page.goto('/text-diff');

  await page.getByLabel('Choose a file for Before', { exact: true }).setInputFiles({ name: 'v1.txt', mimeType: 'text/plain', buffer: Buffer.from('one\ntwo') });
  await dropOnto(page, '[data-drop="after"]', 'one\nthree', 'v2.txt');

  await expect(page.locator('#field-before')).toHaveValue('one\ntwo');
  await expect(page.locator('#field-after')).toHaveValue('one\nthree');
  await expect(entries(page).last()).toContainText('+ three');
});

test('a file dropped right on the text box is used', async ({ page }) => {
  await page.goto('/sha-256-digest');
  await expect(page.locator('#field-input')).toBeVisible();

  await dropOnto(page, '#field-input', 'abc', 'onto-box.txt');

  await expect(page.locator('.file-chip')).toContainText('onto-box.txt');
  await expect(entries(page).last()).toContainText(ABC_SHA256);
});

test('a file dropped on the Data editor replaces its text once', async ({ page }) => {
  await page.goto('/data-converter');
  await editor(page).click();
  await page.keyboard.type('old: text');

  await dropOnto(page, '.cm-content', 'new: file', 'new.yaml');

  await expect.poll(() => text(page)).toBe('new: file');
  await expect(page.locator('#field-from input[value="yaml"]')).toBeChecked();
});

test('the clip puts a document in the Data editor and picks its format', async ({ page }) => {
  await page.goto('/data-converter');

  await page.getByLabel('Choose a file for Input').setInputFiles({ name: 'config.yaml', mimeType: 'text/yaml', buffer: Buffer.from('name: pen\nprice: 2') });

  await expect.poll(() => text(page)).toBe('name: pen\nprice: 2');
  await expect(page.locator('#field-from input[value="yaml"]')).toBeChecked();
  await expect(entries(page).last()).toContainText('"name"');
});

test('one tap encodes or decodes the text', async ({ page }) => {
  await page.goto('/encode-decode');
  await page.getByRole('textbox', { name: 'Text' }).fill('YWJj');

  await page.getByRole('button', { name: 'Base64 Decode' }).click();

  await expect(entries(page).last()).toContainText('abc');
  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator('.inputs button')).toHaveCount(8);
});

test('an old ?op= link opens the matching mode', async ({ page }) => {
  const address = '/string?mode=quick&op=SHA-256';

  await page.goto(address);

  await expect(page.locator('.round.mode')).toContainText('Hash');
  await expect(page.locator('.operations button[value="SHA-256"]')).toHaveAttribute('aria-pressed', 'true');
});

test('typing in the editor shows the converted data', async ({ page }) => {
  await page.goto('/json-to-yaml');
  await editor(page).click();

  await page.keyboard.type('[1]');

  await expect(entries(page)).toContainText(['- 1']);
});

test('a script does not run until Run is pressed', async ({ page }) => {
  await page.goto('/javascript-runner');
  await editor(page).click();

  await page.keyboard.type('a: 1');
  // Longer than the pause that shows a live result.
  await page.waitForTimeout(600);

  await expect(entries(page)).toHaveCount(0);
});

test('the home page shares the site address', async ({ page }) => {
  // Without a system share sheet, the link itself is shown.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
  await page.goto('/');

  await page.getByRole('button', { name: 'Share add.run' }).click();

  const dialog = page.getByRole('dialog', { name: 'Share link' });
  await expect(dialog.getByRole('link')).toHaveAttribute('href', 'https://add.run/');
  await expect(dialog).toContainText('Share add.run with this link.');
});

test('the time zone sits beside the start date', async ({ page }) => {
  await page.goto('/date-math');

  const date = await page.locator('#field-start').boundingBox();
  const zone = await page.locator('#field-zone').boundingBox();

  expect(Math.abs(date.y - zone.y)).toBeLessThan(4);
  expect(Math.abs(date.height - zone.height)).toBeLessThan(2);
  expect(zone.x).toBeGreaterThanOrEqual(date.x + date.width);
  expect(await page.locator('.inputs').evaluate((form) => form.scrollWidth - form.clientWidth)).toBe(0);
});

for (const [address, group, count] of [['/date-math', 'Display format', 5], ['/number-base-converter', 'Output', 5]]) {
  test(`${group} is one row of buttons that fits a narrow phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(address);
    // Found by CSS: Playwright's Firefox crashes measuring these when they are found by role.
    const choices = page.getByText(group, { exact: true }).locator('xpath=../following-sibling::div[1]').locator('label');

    await expect(choices).toHaveCount(count);

    const boxes = await choices.evaluateAll((labels) => labels.map((label) => ({ top: label.getBoundingClientRect().top, cut: [...label.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1) })));
    expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
    expect(boxes.filter((box) => box.cut)).toEqual([]);
    expect(await page.locator('.inputs').evaluate((form) => form.scrollWidth - form.clientWidth)).toBe(0);
  });
}

test('the home page has a descriptive heading and at least 250 words', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('add.run: Free tools that run in your browser');

  const words = await page.locator('main').evaluate((main) => main.innerText.split(/\s+/).filter(Boolean).length);
  expect(words).toBeGreaterThanOrEqual(250);
});

test('a shared countdown opens running', async ({ page, browser, baseURL }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); });
  await page.goto('/countdown');
  await page.locator('#field-target').fill('2099-01-01T00:00');
  await page.locator('#field-zone').selectOption('UTC');
  await run(page);
  await entries(page).last().getByRole('button', { name: 'Share' }).click();
  const link = await page.getByRole('dialog', { name: 'Share link' }).getByRole('link').getAttribute('href');
  const other = await browser.newPage({ baseURL });

  await other.goto(link.replace('https://add.run', baseURL));

  const remaining = other.locator('.tape > li.answer').last().locator('dd').first();
  const first = await remaining.innerText();
  await expect(remaining).not.toHaveText(first, { timeout: 4000 });
  await expect(other.locator('#field-target')).toHaveValue('2099-01-01T00:00');
  expect(new URL(other.url()).hash).toBe('');
  await other.close();
});

for (const [address, field] of [['/countdown', 'target'], ['/timestamp', 'value']]) {
  test(`the time zone sits beside the time on ${address}`, async ({ page }) => {
    await page.goto(address);

    const time = await page.locator(`#field-${field}`).boundingBox();
    const zone = await page.locator('#field-zone').boundingBox();

    expect(Math.abs(time.y - zone.y)).toBeLessThan(4);
    expect(zone.x).toBeGreaterThanOrEqual(time.x + time.width);
    expect(await page.locator('.inputs').evaluate((form) => form.scrollWidth - form.clientWidth)).toBe(0);
  });
}

test('the timestamp converter shows the current time converted as it opens, without saving it', async ({ page }) => {
  const address = '/timestamp';

  await page.goto(address);

  const entry = entries(page).last();
  await expect(entry).toContainText('ISO 8601');
  await expect(entry).toContainText('Unix milliseconds');
  const shown = Number((await page.locator('#field-value').inputValue()));
  await expect(entry).toContainText(String(shown));
  // Not added to the history, so it doesn't pile up on every visit.
  expect(await page.evaluate(() => localStorage.getItem('addrun-history-date'))).toBeNull();
});

test('other Date pages do not run as they open', async ({ page }) => {
  const address = '/days-between';

  await page.goto(address);

  await expect(page.locator('.about')).toBeVisible();
  await expect(entries(page)).toHaveCount(0);
});

test('the locale starts as the browser language, and the readable time follows it', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: 'de-DE', timezoneId: 'UTC' });
  const page = await context.newPage();

  await page.goto('/timestamp');

  await expect(page.locator('#field-locale')).toHaveValue('de-DE');
  await expect(entries(page).last()).toContainText(/(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)/);
  await page.locator('#field-locale').fill('en-GB');
  await expect(entries(page).last()).toContainText(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/);
  await context.close();
});

test('the timestamp converter starts at the current Unix time', async ({ page }) => {
  const before = Math.floor(Date.now() / 1000);
  await page.goto('/timestamp');

  const shown = Number(await page.locator('#field-value').inputValue());

  expect(shown).toBeGreaterThanOrEqual(before - 5);
  expect(shown).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 5);
  await expect(page.locator('#field-value')).not.toHaveAttribute('placeholder', /./);
});

test('the converter formats are on the screen, not in the menu', async ({ page }) => {
  await page.goto('/data-converter');

  const from = page.locator('.inputs #field-from');
  const to = page.locator('.inputs #field-to');

  await expect(from).toBeVisible();
  await expect(page.locator('.inputs #field-layout')).toBeVisible();
  const [a, b] = await Promise.all([from.boundingBox(), to.boundingBox()]);
  expect(Math.abs(a.y - b.y)).toBeLessThan(4);
  expect(await page.locator('.inputs').evaluate((form) => form.scrollWidth - form.clientWidth)).toBe(0);
});

test('the editor actions sit under the editor', async ({ page }) => {
  await page.goto('/data-converter');
  await editor(page).click();
  await page.keyboard.type('{a: 1}');

  await page.locator('.inputs').getByRole('button', { name: 'Clear input' }).click();

  await expect.poll(() => text(page)).toBe('');
  await page.locator('.round.mode').click();
  await expect(page.locator('.spotlight').getByRole('button', { name: 'Clear input' })).toHaveCount(0);
});

test('Clear history asks in a menu, clears on a second tap, and a tap outside cancels', async ({ page }) => {
  await page.goto('/calculator');
  const clear = page.locator('.bar .round[aria-label="Clear history"]');
  await expect(clear).toBeDisabled();
  await page.locator('#field-expression').fill('1+1');
  await run(page);
  let popup = false;
  page.on('dialog', (dialog) => { popup = true; dialog.dismiss(); });

  await clear.click();
  await expect(page.locator('.menu.confirm')).toBeVisible();
  await page.locator('.tape').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.menu.confirm')).toHaveCount(0);
  await expect(entries(page)).toHaveCount(1);
  await clear.click();
  await clear.click();

  await expect(entries(page)).toHaveCount(0);
  await expect(page.locator('.menu.confirm')).toHaveCount(0);
  expect(popup).toBe(false);
  const [a, b] = await Promise.all([clear.boundingBox(), page.getByRole('button', { name: 'Run', exact: true }).boundingBox()]);
  expect(b.x - (a.x + a.width)).toBeLessThan(16);
});

test('the converter highlights YAML even with JSON chosen, and has no Format button', async ({ page }) => {
  await page.goto('/data-converter');
  await editor(page).click();

  await page.keyboard.insertText('name: pen');

  await expect(page.locator('[data-field="field-input"] .cm-content span', { hasText: 'name' })).toBeVisible();
  const colours = await page.locator('[data-field="field-input"] .cm-content span').evaluateAll((spans) => new Set(spans.map((s) => getComputedStyle(s).color)).size);
  expect(colours).toBeGreaterThan(1);
  await expect(page.getByRole('button', { name: 'Format' })).toHaveCount(0);
});

test('the mode button opens search with the modes and options', async ({ page }) => {
  await page.goto('/calculator');
  await expect(page.getByRole('button', { name: 'Search tools', exact: true })).toHaveCount(0);

  await page.locator('.round.mode').click();

  const search = page.locator('.spotlight');
  await expect(search.locator('[data-mode="keypad"]')).toContainText('current mode');
  await expect(search.locator('[data-mode="units"]')).toBeVisible();
  // The radio button lies over its caption, as a tap finds it.
  await search.locator('label', { hasText: 'Rad' }).click();
  await expect(search.locator('input[value="radians"]')).toBeChecked();
  await page.keyboard.press('Escape');
  await page.locator('#field-expression').fill('sin(pi/2)');
  await expect(entries(page).last()).toContainText('1');
  await page.locator('.round.mode').click();
  await search.locator('[data-mode="units"]').click();
  await expect(page).toHaveURL(/\/unit-converter$/);
  await expect(search).toHaveCount(0);
});

test('the HMAC page signs a message with a key, and the key stays out of the result', async ({ page }) => {
  await page.goto('/hmac-generator');
  await page.locator('#field-input').fill('what do ya want for nothing?');

  await page.locator('#field-key').fill('Jefe');

  const result = entries(page).last();
  await expect(result).toContainText('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  await expect(result).not.toContainText('Jefe');
  expect(page.url()).not.toContain('Jefe');
  await page.locator('label', { hasText: 'Base64' }).click();
  await expect(result).toContainText('W9zBRr9gdU5qBCQmCJV1x1oAPwidJzmDnexYuWTsOEM=');
});

test('the hash pages explain verifying a download', async ({ page }) => {
  await page.goto('/sha-256-digest');

  await expect(page.locator('.about')).toContainText('verify downloads');
  await expect(page.locator('.about')).toContainText('sha256sum');
});

test('page text says why and what, without usage steps', async ({ page }) => {
  await page.goto('/base64-encoder');

  const about = await page.locator('.about').innerText();

  expect(about).toMatch(/^Base64 Encoder\s+Used /);
  expect(about).not.toMatch(/Type or paste|press Run|Paste |Enter |Choose /);
});

test('wide screens list every tool in a sidebar, with this one marked', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/days-between');
  const sidebar = page.getByRole('navigation', { name: 'All tools' });

  await expect(sidebar).toBeVisible();
  await expect(sidebar.locator('[aria-current="page"]')).toHaveText('Days between');
  await sidebar.getByRole('link', { name: 'Units' }).click();

  await expect(page).toHaveURL(/\/unit-converter$/);
  await expect(sidebar.locator('[aria-current="page"]')).toHaveText('Units');
  const [side, main] = await Promise.all([sidebar.boundingBox(), page.locator('main').boundingBox()]);
  expect(main.x).toBeGreaterThanOrEqual(side.x + side.width);
});

test('phones have no sidebar, and the home page has none', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/days-between');
  await expect(page.getByRole('navigation', { name: 'All tools' })).toBeHidden();

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  await expect(page.getByRole('navigation', { name: 'All tools' })).toHaveCount(0);
});

test('the sidebar is in the HTML before any script runs', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  await page.goto('/hmac-generator');

  await expect(page.getByRole('navigation', { name: 'All tools' }).getByRole('link', { name: 'HMAC' })).toHaveAttribute('aria-current', 'page');
  await context.close();
});

test('the UUID page has one h1 for its purpose, then h2 sections and an FAQ', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('/generate-uuid');

  const headings = await page.locator('h1, h2, h3').evaluateAll((all) => all.map((h) => `${h.tagName} ${h.textContent.trim()}`));

  expect(headings.filter((h) => h.startsWith('H1'))).toEqual(['H1 Generate UUID']);
  expect(headings[0]).toBe('H1 Generate UUID');
  expect(headings.filter((h) => h.startsWith('H2'))).toEqual(['H2 What is UUID v4?', 'H2 UUID v7 for databases', 'H2 FAQ']);
  expect(headings.filter((h) => h.startsWith('H3')).length).toBe(5);
});

test('no page has more than one h1, or a heading before it', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  for (const address of ['/', '/sha-256-digest', '/data-converter', '/calculator', '/days-between']) {
    await page.goto(address);
    await expect(page.locator('h1')).toHaveCount(1);
    const first = await page.locator('h1, h2, h3').first().evaluate((h) => h.tagName);
    expect(first).toBe('H1');
  }
});

test('a tool page opens short, with the rest behind More info', async ({ page }) => {
  await page.goto('/generate-uuid');
  const more = page.locator('details.more');
  await expect(more).not.toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: 'What is UUID v4?' })).toBeHidden();

  await more.locator('summary').click();

  await expect(page.getByRole('heading', { name: 'What is UUID v4?' })).toBeVisible();
  await expect(more).toContainText('never sent to a server');
});

test('on a phone, the opening text and the tool fit one screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const address of ['/sha-256-digest', '/generate-uuid', '/data-converter']) {
    await page.goto(address);
    await expect(page.locator('details.more summary')).toBeVisible();

    // The whole opening shows in the results area without scrolling it.
    const fits = await page.locator('.tape').evaluate((tape) => {
      const intro = tape.querySelector('.intro').getBoundingClientRect();
      const box = tape.getBoundingClientRect();
      return intro.top >= box.top - 1 && intro.bottom <= box.bottom + 1;
    });
    expect(fits, address).toBe(true);
  }
});

test('a result\'s buttons sit inside its corner without covering its text', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/sha-256-digest');
  await page.getByRole('textbox', { name: 'Text' }).fill('abc');
  const entry = entries(page).last();
  await expect(entry).toContainText('ba7816bf');

  const [card, actions, label, tape] = await Promise.all([entry.locator('.results'), entry.locator('.result-actions'), entry.locator('.expression'), page.locator('.tape')].map((part) => part.boundingBox()));
  const text = await entry.locator('.expression').evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return { right: r.right }; });

  // The result spans the tape, and the buttons are inside it, top right.
  expect(card.width).toBeGreaterThan(tape.width - 40);
  expect(actions.x + actions.width).toBeLessThanOrEqual(card.x + card.width);
  expect(actions.y).toBeGreaterThanOrEqual(card.y);
  // The first line's text stops before the buttons.
  expect(text.right).toBeLessThanOrEqual(actions.x);
  expect(label.y).toBeLessThan(actions.y + actions.height);
});

test('search opens a tool by name', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Search tools' }).click();
  else await page.keyboard.press('ControlOrMeta+k');

  await page.keyboard.type('valid');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/schema-validator$/);
  await expect(page.locator('.round.mode')).toContainText('Validate');
});

test('the controls sit at the bottom right without covering anything', async ({ page }) => {
  await page.goto('/string');
  const viewport = page.viewportSize();

  const box = await page.getByRole('button', { name: 'Run', exact: true }).boundingBox();

  expect(box.y + box.height).toBeGreaterThan(viewport.height - 24);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const address of ['/date?mode=difference', '/date?mode=convert', '/date?mode=countdown']) {
  test(`nothing on ${address} is wider than the screen`, async ({ page }) => {
    await page.goto(address);
    await expect(page.locator('.inputs')).toBeVisible();

    const wide = await page.locator('.inputs').evaluate((form) => form.scrollWidth - form.clientWidth);

    expect(wide).toBe(0);
  });
}
