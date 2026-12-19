const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end();
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.end(data);
  });
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      StorageManager.getSettings().welcomeSeen = true; StorageManager.getSettings().tourSeen = true;
      StorageManager.getSettings().widgets.gmail = true; StorageManager.getSettings().topbarItems = 'bar'; WidgetsRenderer.applyWidgetVisibility();
      document.getElementById('welcomeScreen').hidden = true;
      ViewController.show('home'); SettingsRenderer.openSideSheet('topbar');
    });
    assert.equal(await page.evaluate(() => StorageManager.defaults().widgets.gmail), false, 'New installs keep the top bar tidy: Gmail lives in the app launcher');
    await page.waitForSelector('[data-chip="tb:gmail"][data-value="off"]');
    await page.waitForFunction(() => document.querySelector('[data-chip="tb:gmail"][data-value="off"]').getBoundingClientRect().right <= innerWidth);
    assert.equal(await page.$eval('[data-chip="tb:gmail"][data-value="off"]', el => el.classList.contains('is-on')), false);
    await page.click('[data-chip="tb:gmail"][data-value="off"]');
    assert.equal(await page.$eval('#gmailShortcut', el => getComputedStyle(el).display), 'none');
    assert.equal(await page.evaluate(() => StorageManager.sanitizeSettings({ widgets: { gmail: false } }).widgets.gmail), false);
    await page.evaluate(() => StorageManager.flush());
    await page.reload({ waitUntil: 'networkidle0' });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().widgets.gmail), false, 'Gmail stays hidden after reload');
    for (const view of ['boards', 'notes', 'home']) {
      await page.evaluate(tab => ViewController.show(tab), view);
      assert.equal(await page.$eval('#gmailShortcut', el => getComputedStyle(el).display), 'none');
    }
    await page.evaluate(() => SettingsRenderer.openSideSheet('topbar'));
    await page.waitForFunction(() => document.querySelector('[data-chip="tb:gmail"][data-value="bar"]').getBoundingClientRect().right <= innerWidth);
    await page.click('[data-chip="tb:gmail"][data-value="bar"]');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('gmailShortcut')).display !== 'none');
    assert.notEqual(await page.$eval('#gmailShortcut', el => getComputedStyle(el).display), 'none');
    await page.click('#settingsNav [data-page="style"]');
    await page.waitForSelector('#myntColorPicker');
    assert.ok(await page.$('#stAccent1Picker'), 'primary accent stays beside the two-tone controls');
    assert.equal(await page.$('.mynt-mode-seg'), null, 'colour mode is not repeated');
    assert.equal(await page.$('#stInterfaceOpacity'), null, 'global opacity is not repeated in Appearance');
    assert.equal(await page.$('#stPerformanceMode'), null, 'performance lives on Interface & effects');
    await page.click('[data-for="stAccent1Picker"]');
    await page.click('.st-picker-page-preview');
    assert.equal(await page.$eval('#sidesheetOverlay', el => getComputedStyle(el).visibility), 'hidden');
    assert.equal(await page.$eval('.st-picker', el => getComputedStyle(el).visibility), 'visible');
    await page.$eval('.st-picker-hex', el => { el.value = '#ac3245'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), '#ac3245', 'small picker updates while previewing the page');
    await page.click('.st-picker-page-preview');
    assert.equal(await page.$eval('#sidesheetOverlay', el => getComputedStyle(el).visibility), 'visible');
    // Exercise native picker integration without an OS-owned screenshot dialog.
    await page.evaluate(() => {
      window.EyeDropper = class {
        open() {
          window.sampleState = { settings: getComputedStyle(document.getElementById('sidesheetOverlay')).visibility, picker: getComputedStyle(document.querySelector('.st-picker')).visibility };
          return new Promise((resolve, reject) => { window.finishSample = resolve; window.cancelSample = reject; });
        }
      };
    });
    for (const source of ['page', 'settings']) {
      await page.click(`[data-pick-source="${source}"]`);
      await page.evaluate(() => window.sampleState = null);
      await page.click('.st-picker-drop');
      await page.waitForFunction(() => window.sampleState);
      assert.deepEqual(await page.evaluate(() => window.sampleState), { settings: source === 'page' ? 'hidden' : 'visible', picker: 'hidden' });
      await page.evaluate(() => window.finishSample({ sRGBHex: '#abcdef' }));
      await page.waitForFunction(() => !document.body.classList.contains('is-eyedropping'));
      assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), '#abcdef');
      assert.equal(await page.$eval('#sidesheetOverlay', el => getComputedStyle(el).visibility), 'visible');
    }
    await page.click('[data-pick-source="page"]');
    await page.evaluate(() => window.sampleState = null);
    await page.click('.st-picker-drop');
    await page.waitForFunction(() => window.sampleState);
    await page.evaluate(() => window.cancelSample(new DOMException('Cancelled', 'AbortError')));
    await page.waitForFunction(() => !document.body.classList.contains('is-eyedropping'));
    assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), '#abcdef');
    await page.evaluate(() => {
      window.EyeDropper = undefined;
      window.sampleClicks = 0;
      for (const [id, colour, host, left] of [
        ['settingsSample', '#35c9a1', document.getElementById('sidesheetPanel'), 250],
        ['pageSample', '#ea5544', document.body, 60],
      ]) {
        const el = document.createElement('button'); el.type = 'button'; el.id = id;
        el.style.cssText = `position:fixed;left:${left}px;top:120px;width:72px;height:36px;background:${colour};border:0;z-index:999;`;
        el.addEventListener('click', () => window.sampleClicks++); host.append(el);
      }
    });
    for (const [source, selector, colour] of [['settings', '#settingsSample', '#35c9a1'], ['page', '#pageSample', '#ea5544']]) {
      await page.click(`[data-pick-source="${source}"]`);
      const box = await (await page.$(selector)).boundingBox();
      const old = await page.evaluate(() => StorageManager.getSettings().accentOverride);
      await page.click('.st-picker-drop');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await delay(50);
      assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), old, 'hover sampling does not save');
      await page.keyboard.press('Escape');
      assert.ok(await page.$('.st-picker'), 'Escape cancels sampling and retains the picker');
      assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), old);
      await page.click('.st-picker-drop');
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      assert.equal(await page.evaluate(() => StorageManager.getSettings().accentOverride), colour);
      assert.equal(await page.evaluate(() => window.sampleClicks), 0, 'picking from a button does not activate it');
      assert.equal(await page.$eval('#sidesheetOverlay', el => getComputedStyle(el).visibility), 'visible');
    }
    await page.evaluate(() => { document.getElementById('settingsSample').remove(); document.getElementById('pageSample').remove(); });
    await page.screenshot({ path: path.join(root, 'dev/settings-picker.png') });
    await page.click('.st-picker-page-preview');
    await page.keyboard.press('Escape');
    assert.equal(await page.$('.st-picker'), null);
    assert.equal(await page.$eval('#sidesheetOverlay', el => getComputedStyle(el).visibility), 'visible', 'closing restores Settings');
    assert.equal(await page.$eval('#sidesheetOverlay', el => el.classList.contains('open')), true, 'Escape closes only the picker');
    await page.click('#settingsNav [data-page="surfaces"]');
    assert.deepEqual(await page.$$eval('[data-slider^="surface:"]', els => els.map(el => el.dataset.slider).sort()), ['surface:panels']);
    await page.click('[data-chip="topbarStyle"][data-value="glass"]');
    assert.ok(await page.$('[data-slider="surface:topbar"]'), 'glass adds a strength slider');
    await page.click('[data-chip="topbarStyle"][data-value="none"]');
    assert.equal(await page.$('[data-slider="surface:topbar"]'), null);
    await page.click('#settingsNav [data-page="widgets"]');
    await page.$eval('[data-widget-enabled="notesTodos"]', el => { if (!el.checked) el.click(); });
    await page.evaluate(() => { StorageManager.getSettings().tasksBackdrop = 'on'; });
    await page.waitForFunction(() => ControlDock.widgetPages().some(w => w.id === 'notesTodos'));
    for (const [widget, surface] of [['navSearch', 'search'], ['notesTodos', 'widgets'], ['pinned', 'pins']]) {
      await page.evaluate(w => SettingsShared.goToPage('widget:' + w), widget);
      assert.equal(await page.$$eval(`[data-slider="surface:${surface}"]`, els => els.length), 1, 'each Home background has one control');
    }
    for (const context of ['boards', 'notes']) {
      await page.evaluate(tab => ViewController.show(tab), context);
      await page.waitForSelector(`[data-colour="${context}Background"]`);
      assert.equal(await page.$$eval(`[data-slider="surface:${context}"]`, els => els.length), 1);
      await page.click('#settingsNav [data-page="surfaces"]');
      assert.equal(await page.$(`[data-colour="${context}Background"]`), null, 'object colours are not repeated on Interface & effects');
      assert.equal(await page.$(`[data-slider="surface:${context}"]`), null);
      await page.click(`#settingsNav [data-page="${context}"]`);
      await page.waitForSelector(`[data-colour="${context}Background"]`);
    }
    assert.deepEqual(errors, []);
    console.log('Gmail / picker checks passed: visibility, persistence, native integration, fallback sampling, cancellation, preview, and duplicate Appearance controls.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
