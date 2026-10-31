const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const extension = process.env.ESHAALTAB_EXTENSION === '1';
  const browser = await puppeteer.launch({ headless: true,
    ...(extension ? { ignoreDefaultArgs: ['--disable-extensions'] } : {}),
    args: ['--no-sandbox', '--disable-background-networking', ...(extension ? [`--disable-extensions-except=${root}`, `--load-extension=${root}`] : [])] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1440, height: 900 });
    let origin = `http://127.0.0.1:${server.address().port}`;
    if (extension) {
      const worker = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 15000 });
      origin = `chrome-extension://${new URL(worker.url()).hostname}`;
    }
    await page.goto(`${origin}/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => typeof SettingsShared !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      const s = StorageManager.getSettings();
      s.welcomeSeen = true; s.tourSeen = true; document.getElementById('welcomeScreen').hidden = true;
      s.widgets.clock = true; s.widgets.date = true; s.widgets.weather = true; s.widgets.notesTodos = true;
      s.use12h = true; s.clockFill = 'gradient'; s.clockGradient = { from: '#ff0000', to: '#0000ff', angle: 90 };
      s.dateWithClock = true; s.weatherWithDate = true;
      NotesManager.addChecklistItem('Review the design tomorrow', NotesManager.tasksNoteId());
      NotesManager.addChecklistItem('Finish today’s work', NotesManager.tasksNoteId());
      HomeRenderer.render(); WidgetsRenderer.applyWidgetVisibility();
      document.getElementById('weatherWidget').innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg><span>24°</span>';
      SettingsRenderer.openSideSheet('style');
    });
    await page.waitForSelector('#stAccent1Picker');
    await page.click('#stAccentGradientToggle');
    await page.waitForSelector('#stAccent2Row:not([hidden])');
    assert.ok(await page.$('#stAccent1Picker'), 'both accent colours are available together');
    await page.$eval('#stAccent1Picker', el => { el.value = '#ff8800'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.$eval('#stAccent2Picker', el => { el.value = '#0088ff'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.deepEqual(await page.evaluate(() => [StorageManager.getSettings().accentOverride, StorageManager.getSettings().accent2]), ['#ff8800', '#0088ff']);
    const before = await (await page.$('#sidesheetPanel')).boundingBox();
    const title = await (await page.$('#sidesheetPanel')).boundingBox();
    await page.mouse.move(title.x + 40, title.y + 8); await page.mouse.down();
    await page.mouse.move(title.x - 100, title.y + 40, { steps: 5 }); await page.mouse.up();
    const after = await (await page.$('#sidesheetPanel')).boundingBox();
    assert.ok(Math.abs(after.x - before.x) < 1 && Math.abs(after.y - before.y) < 1, 'Settings stays fixed');
    assert.equal(await page.$('.et-settings-resize'), null);
    for (const [page_, part] of [['clock', 'clock'], ['date', 'date'], ['weather', 'weather']]) {
      await page.evaluate(p => SettingsRenderer.openSideSheet(`widget:${p}`), page_);
      await page.waitForSelector('.et-settings-widget-editor');
      await page.$$eval('#settingsCustomizationBody details', els => els.forEach(el => { el.open = true; }));
      assert.ok(await page.$(`[data-chip="shadow:${part}"]`), `${part} has its own shadow control`);
    }
    await page.evaluate(() => SettingsRenderer.openSideSheet('widgets'));
    await page.waitForSelector('[data-widget-enabled="weather"]');
    await page.click('[data-widget-enabled="weather"]');
    assert.equal(await page.$eval('#weatherWidget', el => getComputedStyle(el).display), 'none');
    await page.click('[data-widget-enabled="weather"]');
    assert.notEqual(await page.$eval('#weatherWidget', el => getComputedStyle(el).display), 'none');
    await page.click('[data-widget-enabled="date"]');
    assert.equal(await page.$eval('#clockDate', el => getComputedStyle(el).display), 'none');
    await page.click('[data-widget-enabled="date"]');
    for (const mode of ['solid', 'image']) {
      for (const fill of ['solid', 'gradient']) {
        for (const shadow of ['off', 'soft', 'strong']) {
          const filters = await page.evaluate(({ mode, fill, shadow }) => {
            const s = StorageManager.getSettings();
            s.backgroundType = mode; s.clockFill = fill;
            for (const part of ['clock', 'date', 'greeting', 'weather', 'tasks']) s[part + 'Shadow'] = shadow;
            SettingsRenderer.applyTheme();
            return ['#clockTime', '#clockDate', '#clockGreeting', '#weatherWidget', '.et-home-todo-text'].map(selector => getComputedStyle(document.querySelector(selector)).filter);
          }, { mode, fill, shadow });
          for (const filter of filters) {
            if (shadow === 'off') assert.equal(filter, 'none');
            else assert.match(filter, /drop-shadow/, `${mode}/${fill}/${shadow} renders its shadow`);
          }
          assert.equal(await page.$eval('#clockTime', el => getComputedStyle(el).textShadow), 'none', 'glyphs never receive a second text shadow');
        }
      }
    }
    for (const style of ['classic', 'seconds', 'stacked']) {
      const gradient = await page.evaluate(style => {
        const s = StorageManager.getSettings(); s.clockStyle = style; s.clockFill = 'gradient';
        WidgetsRenderer.applyClockAppearance(s); WidgetsRenderer.updateClock(true);
        return { background: getComputedStyle(document.getElementById('clockTime')).backgroundImage,
          fill: getComputedStyle(document.querySelector('.clock-ampm')).webkitTextFillColor,
          clip: getComputedStyle(document.getElementById('clockTime')).backgroundClip };
      }, style);
      assert.match(gradient.background, /linear-gradient/);
      assert.equal(gradient.fill, 'rgba(0, 0, 0, 0)');
      assert.equal(gradient.clip, 'text', 'time and AM/PM use one continuous gradient');
    }
    for (const clock of [true, false]) {
      for (const date of [true, false]) {
        for (const inline of [true, false]) {
          const placement = await page.evaluate(({ clock, date, inline }) => {
            const s = StorageManager.getSettings(); s.widgets.clock = clock; s.widgets.date = date; s.dateWithClock = inline; s.weatherWithDate = true;
            WidgetsRenderer.applyWidgetVisibility();
            const d = document.getElementById('clockDate'), w = document.getElementById('weatherWidget');
            const dr = d.getBoundingClientRect(), wr = w.getBoundingClientRect();
            return { dateDisplay: getComputedStyle(d).display, weatherParent: w.parentElement.id,
              dateRect: dr.toJSON(), weatherRect: wr.toJSON(),
              overlap: dr.width > 0 && dr.height > 0 && wr.width > 0 && wr.height > 0 && dr.left < wr.right && wr.left < dr.right && dr.top < wr.bottom && wr.top < dr.bottom };
          }, { clock, date, inline });
          assert.equal(placement.dateDisplay === 'none', !date, 'hidden date stays hidden');
          assert.equal(placement.overlap, false, `date and weather never overlap: ${JSON.stringify({ clock, date, inline, placement })}`);
          if (date && (!clock || !inline)) assert.equal(placement.weatherParent, 'homeDate', 'weather follows a detached date');
        }
      }
    }
    for (const mode of ['solid', 'image']) {
      for (const strength of [0, 50, 100]) {
        const backgrounds = await page.evaluate(({ mode, strength }) => {
          const s = StorageManager.getSettings(); s.backgroundType = mode; s.boardsBackground = ''; s.notesBackground = ''; s.surfaceOpacity = { boards: strength, notes: strength };
          SettingsRenderer.applyTheme();
          const board = document.createElement('div'); board.className = 'et-board-card'; document.body.append(board);
          const note = document.querySelector('.et-notes-shell');
          const result = [getComputedStyle(board).backgroundColor, getComputedStyle(note).backgroundColor, getComputedStyle(board).backdropFilter, getComputedStyle(note).backdropFilter];
          board.remove(); return result;
        }, { mode, strength });
        assert.equal(backgrounds[0], backgrounds[1], `${mode} backgrounds match at ${strength}%`);
        assert.equal(backgrounds[2], backgrounds[3]);
      }
    }
    await page.evaluate(() => { ViewController.show('notes'); SettingsRenderer.openSideSheet('notes'); });
    await page.waitForSelector('[data-colour="notesBackground"]');
    await page.$eval('[data-colour="notesBackground"]', el => { el.value = '#224466'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.$eval('.et-notes-shell', el => getComputedStyle(el).backgroundColor), 'rgb(34, 68, 102)');
    await page.evaluate(() => {
      ViewController.show('home'); SettingsRenderer.closeSideSheet();
      const s = StorageManager.getSettings(); s.widgets.clock = true; s.widgets.date = true;
      s.dateWithClock = true; s.clockStyle = 'classic'; s.clockFill = 'gradient'; s.surfaceOpacity.widgets = 50;
      WidgetsRenderer.applyWidgetVisibility(); SettingsRenderer.applyTheme(); StorageManager.flush();
    });
    await page.screenshot({ path: path.join(root, 'dev/visual-fixes.png') });
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().notesBackground), '#224466');
    assert.equal(await page.evaluate(() => StorageManager.getSettings().dateShadow), 'strong');
    assert.deepEqual(errors, [], 'no uncaught browser errors');
    console.log(`Visual fixes passed (${extension ? 'loaded extension' : 'local preview'}): fixed Settings, primary/secondary accent, merged weather controls, shadow matrix, continuous AM/PM gradient, visibility/placement, equal backgrounds and persisted note colour.`);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
