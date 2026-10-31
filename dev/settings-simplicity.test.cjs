const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' })[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      const s = StorageManager.getSettings();
      s.welcomeSeen = true; s.tourSeen = true; document.getElementById('welcomeScreen').hidden = true;
      s.widgets.notesTodos = true; s.widgets.date = true; s.widgets.weather = true;
      NotesManager.setImmediate(''); ViewController.show('notes');
    });
    for (const width of [1440, 390, 320]) {
      await page.setViewport({ width, height: 900 });
      const button = await page.$eval('[data-note-cmd="checklist"]', el => {
        const r = el.getBoundingClientRect();
        return { text: el.getAttribute('aria-label'), left: r.left, right: r.right, height: r.height };
      });
      assert.equal(button.text, 'Checklist');
      assert.ok(button.left >= 0 && button.right <= width, 'To-do action is visible without scrolling the toolbar');
      assert.ok(button.height >= 28, 'To-do action has a usable target');
    }
    await page.click('[data-note-cmd="checklist"]');
    await page.type('#notesArea', 'A visible task');
    await page.waitForFunction(() => NoteHTML.pendingChecklistItems(NotesManager.get()).some(item => item.text === 'A visible task'));
    assert.equal(await page.$eval('[data-note-cmd="checklist"]', el => el.getAttribute('aria-pressed')), 'true');
    await page.evaluate(() => { NotesRenderer.flushPending(); ViewController.show('home'); });
    await delay(300);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.et-home-todo-text')].some(el => el.textContent === 'A visible task')), false, 'checkboxes in a normal note stay off Home');
    assert.equal(await page.evaluate(() => HomeRenderer.collectTodos().some(t => t.text === 'A visible task')), false, 'checkboxes in other notes stay in that note');
    await page.evaluate(() => { NotesManager.addChecklistItem('A visible task', NotesManager.tasksNoteId()); HomeRenderer.render(); });
    await page.waitForFunction(() => document.querySelector('.et-home-todo-text')?.textContent === 'A visible task');
    await page.setViewport({ width: 1440, height: 900 });
    await page.evaluate(() => SettingsRenderer.openSideSheet('widgets'));
    await page.waitForSelector('.et-settings-widget-group');
    assert.deepEqual(await page.$$eval('.et-settings-widget-group > h3', els => els.map(el => el.textContent)), ['Time & tasks', 'Links & search', 'Top bar shortcuts']);
    assert.equal(await page.$$eval('[data-widget-enabled]', els => new Set(els.map(el => el.dataset.widgetEnabled)).size === els.length), true, 'Each widget has one visibility switch');
    await page.evaluate(() => SettingsRenderer.openSideSheet('widget:clock'));
    await page.waitForSelector('.et-settings-widget-editor');
    assert.equal(await page.$eval('[data-section="placement-clockWidget"]', el => el.open), false, 'Position controls start collapsed');
    assert.equal(await page.$eval('[data-section="clock-colour"]', el => el.open), false, 'Colour controls start collapsed');
    await page.click('[data-section="clock-colour"] > summary');
    const controls = [
      ['clock', 'clock', 'clock-colour', '#2563eb', '#clockTime'],
      ['date', 'date', 'clock-date', '#7c3aed', '#clockDate'],
      ['weather', 'weather', 'weather', '#16a34a', '#weatherWidget'],
      ['greeting', 'greeting', 'greeting', '#db2777', '#clockGreeting'],
      ['tasks', 'notesTodos', 'tasks', '#ea580c', '.et-home-todo-text'],
    ];
    for (const [part, widget, section, color, target] of controls) {
      await page.click(`#settingsNav [data-page="widget:${widget}"]`);
      const summary = `[data-section="${section}"] > summary`;
      if (!await page.$eval(`[data-section="${section}"]`, el => el.open)) await page.click(summary);
      assert.equal(await page.$(`[data-chip="shadow:${part}"][data-value="auto"]`), null, 'Shadow has no Auto option');
      await page.click(`[data-chip="shadow:${part}"][data-value="strong"]`);
      await page.waitForSelector(`[data-colour="${part}ShadowColor"]`);
      await page.click(`[data-swatch="${part}ShadowColor"][data-value="${color}"]`);
      await delay(100);
      assert.equal(await page.evaluate(part => StorageManager.getSettings()[part + 'ShadowColor'], part), color);
      assert.match(await page.$eval(target, el => getComputedStyle(el).filter), /drop-shadow/);
      const rgb = [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16)).join(', ');
      assert.ok((await page.$eval(target, el => getComputedStyle(el).filter)).includes(rgb), 'Selected colour reaches the painted shadow');
    }
    await page.click('[data-colour-reset="tasksShadowColor"]');
    assert.equal(await page.evaluate(() => StorageManager.getSettings().tasksShadowColor), '#000000');
    await page.click('[data-chip="shadow:tasks"][data-value="off"]');
    await delay(100);
    assert.equal(await page.$eval('.et-home-todo-text', el => getComputedStyle(el).filter), 'none');
    for (const width of [550, 390, 320]) {
      await page.setViewport({ width, height: 900 });
      await delay(100);
      assert.equal(await page.$eval('.et-set-body', el => el.scrollWidth <= el.clientWidth + 1), true, 'Settings fit on small screens');
    }
    await page.evaluate(() => StorageManager.flush());
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().clockShadowColor), '#2563eb', 'Shadow colour survives reload');
    assert.equal(await page.evaluate(() => StorageManager.getSettings().clockShadow), 'strong', 'Shadow strength survives reload');
    assert.equal(await page.evaluate(() => StorageManager.sanitizeSettings({ clockShadow: 'auto' }).clockShadow), 'soft', 'Old automatic shadows become an explicit strength');
    assert.equal(await page.evaluate(() => StorageManager.sanitizeSettings({ clockShadowColor: 'invalid' }).clockShadowColor), '#000000', 'Invalid imported colours fall back to black');
    await page.evaluate(async () => {
      const theme = await SettingsShared.loadTab('theme');
      const look = theme.generatePresetObject();
      StorageManager.getSettings().clockShadowColor = '#ffffff';
      theme.applyPresetData(look);
    });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().clockShadowColor), '#2563eb', 'Saved looks preserve shadow colour');
    assert.deepEqual(errors, []);
    console.log('Settings simplicity checks passed: visible Notes to-dos, task sync, grouped widgets, expandable controls, all five shadow colours, reset/off, responsive layout, reload, imports and saved looks.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
