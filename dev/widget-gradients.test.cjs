const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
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
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      const s = StorageManager.getSettings();
      s.welcomeSeen = true; s.tourSeen = true; document.getElementById('welcomeScreen').hidden = true;
      s.widgets.date = true; s.widgets.weather = true; s.clockFill = 'gradient';
      s.clockGradient = { from: '#ff0000', to: '#0000ff', angle: 90 };
      ViewController.show('home'); WidgetsRenderer.applyWidgetVisibility();
      SettingsRenderer.openSideSheet('widget:clock');
    });
    await page.waitForSelector('.et-settings-widget-editor');
    const open = async section => {
      if (!await page.$eval(`[data-section="${section}"]`, el => el.open)) await page.click(`[data-section="${section}"] > summary`);
    };
    const targets = { greeting: '#clockGreeting', weather: '#weatherWidget > span', date: '#clockDate' };
    for (const [part, section, widget] of [['greeting', 'greeting', 'greeting'], ['weather', 'weather', 'weather'], ['date', 'clock-date', 'date']]) {
      await page.evaluate(w => SettingsShared.goToPage('widget:' + w), widget); await open(section);
      await page.click(`[data-chip="fill:${part}"][data-value="gradient"]`);
      await page.waitForSelector(`[data-colour="${part}GradFrom"]`);
      await page.click(`[data-widget-gradient="${part}"][data-preset="1"]`);
      assert.deepEqual(await page.evaluate(part => StorageManager.getSettings()[part + 'Gradient'], part), { from: '#38bdf8', to: '#34d399', angle: 90 });
      await page.$eval(`[data-colour="${part}GradFrom"]`, el => { el.value = '#aa22cc'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await page.$eval(`[data-slider="${part}GradAngle"]`, el => { el.value = '135'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      assert.match(await page.$eval(targets[part], el => getComputedStyle(el).backgroundImage), /135deg.*170, 34, 204/);
      assert.equal(await page.$eval(targets[part], el => getComputedStyle(el).webkitTextFillColor), 'rgba(0, 0, 0, 0)');
      await page.click(`[data-colour-reset="${part}GradFrom"]`);
      assert.equal(await page.evaluate(part => StorageManager.getSettings()[part + 'Gradient'].from, part), '#f472a6', 'Reset updates the saved gradient');
      const own = await page.evaluate(part => StorageManager.getSettings()[part + 'Gradient'], part);
      await page.evaluate(p => { const s = StorageManager.getSettings(); s[p + 'Fill'] = 'clock'; StorageManager.saveSettings(); WidgetsRenderer.applyClockAppearance(s); ControlDock.refresh(); }, part); await delay(150);
      assert.equal(await page.$(`[data-colour="${part}GradFrom"]`), null, 'Follow clock hides custom controls');
      assert.match(await page.$eval(targets[part], el => getComputedStyle(el).backgroundImage), /255, 0, 0.*0, 0, 255/);
      await page.evaluate(() => { const s = StorageManager.getSettings(); s.clockGradient = { from: '#11bb33', to: '#ddaa22', angle: 45 }; WidgetsRenderer.applyClockAppearance(s); });
      assert.match(await page.$eval(targets[part], el => getComputedStyle(el).backgroundImage), /45deg.*17, 187, 51.*221, 170, 34/);
      await page.evaluate(() => { const s = StorageManager.getSettings(); s.clockFill = 'solid'; s.clockColor = '#123456'; WidgetsRenderer.applyClockAppearance(s); });
      await delay(200);
      assert.equal(await page.$eval(targets[part], el => getComputedStyle(el).backgroundImage), 'none');
      assert.equal(await page.$eval(targets[part], el => getComputedStyle(el).color), 'rgb(18, 52, 86)');
      await page.click(`[data-chip="fill:${part}"][data-value="gradient"]`);
      assert.deepEqual(await page.evaluate(part => StorageManager.getSettings()[part + 'Gradient'], part), own, 'Custom gradient survives following the clock');
      await page.evaluate(() => { const s = StorageManager.getSettings(); s.clockFill = 'gradient'; s.clockGradient = { from: '#ff0000', to: '#0000ff', angle: 90 }; WidgetsRenderer.applyClockAppearance(s); });
      assert.notEqual(await page.$eval(targets[part], el => getComputedStyle(el).backgroundImage), await page.$eval('#clockTime', el => getComputedStyle(el).backgroundImage), 'Own gradient is independent');
    }
    assert.notEqual(await page.$eval('#weatherWidget > svg', el => getComputedStyle(el).color), 'rgba(0, 0, 0, 0)', 'Weather icon remains visible');
    assert.equal(await page.$eval('#clockGreeting', el => el.getBoundingClientRect().width < el.parentElement.getBoundingClientRect().width), true, 'Greeting gradient spans the text instead of the entire widget');
    await page.click('[data-chip="fill:date"][data-value="solid"]');
    await page.$eval('[data-colour="dateColor"]', el => { el.value = '#223344'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.$eval('[data-colour="dayColor"]', el => { el.value = '#445566'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.$eval('#clockDate .clock-day', el => getComputedStyle(el).webkitTextFillColor), 'rgb(68, 85, 102)');
    await page.evaluate(p => { const s = StorageManager.getSettings(); s[p + 'Fill'] = 'clock'; StorageManager.saveSettings(); WidgetsRenderer.applyClockAppearance(s); ControlDock.refresh(); }, 'date'); await delay(150);
    assert.equal(await page.$eval('#clockDate .clock-day', el => getComputedStyle(el).webkitTextFillColor), 'rgba(0, 0, 0, 0)', 'Follow clock ignores old day overrides');
    await page.evaluate(() => SettingsShared.goToPage('widget:clock'));
    await page.waitForSelector('[data-section="clock-colour"]');
    await open('clock-colour');
    await page.click('#dkFont-clockFont .et-select-trigger');
    await page.click('#dkFont-clockFont .et-select-option[data-value="mono"]');
    assert.equal(await page.evaluate(() => StorageManager.getSettings().clockFont), 'mono', 'Compact font selector changes the font');
    await page.evaluate(() => SettingsShared.goToPage('widget:date'));
    await page.waitForSelector('[data-section="clock-date"]');
    await open('clock-date');
    await page.focus('[data-chip="fill:date"][data-value="solid"]');
    await page.keyboard.press('ArrowRight'); await delay(100);
    assert.equal(await page.evaluate(() => StorageManager.getSettings().dateFill), 'gradient');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.value), 'gradient', 'Keyboard focus survives settings updates');
    await page.click('[data-chip="fill:date"][data-value="gradient"]');
    for (const width of [1440, 900, 550, 390, 320]) {
      await page.setViewport({ width, height: 900 }); await delay(150);
      assert.equal(await page.$eval('.et-set-body', el => el.scrollWidth <= el.clientWidth + 1), true, `Gradient controls fit at ${width}px`);
    }
    await page.setViewport({ width: 1440, height: 900 });
    await page.screenshot({ path: path.join(os.tmpdir(), 'eshaaltab-compact-gradients.png') });
    await page.evaluate(() => { SettingsRenderer.closeSideSheet(); StorageManager.flush(); });
    await delay(300);
    await page.screenshot({ path: path.join(os.tmpdir(), 'eshaaltab-home-gradients.png') });
    for (const width of [1440, 550, 390, 320]) {
      await page.setViewport({ width, height: 900 });
      await page.evaluate(() => SettingsRenderer.openSideSheet('style'));
      await page.waitForSelector('#stFontGrid'); await delay(150);
      assert.equal(await page.$eval('.et-set-body', el => el.scrollWidth <= el.clientWidth + 1), true, `Compact Appearance controls fit at ${width}px`);
      assert.ok(await page.$eval('.st-font-card', el => el.getBoundingClientRect().height < 60), 'Font choices use compact rows');
    }
    await page.evaluate(() => SettingsRenderer.closeSideSheet());
    await page.reload({ waitUntil: 'networkidle0' });
    for (const part of ['greeting', 'weather', 'date']) {
      assert.equal(await page.evaluate(part => StorageManager.getSettings()[part + 'Fill'], part), 'gradient');
      assert.equal(await page.evaluate(part => StorageManager.getSettings()[part + 'Gradient'].angle, part), 135);
    }
    await page.evaluate(async () => {
      const mod = await SettingsShared.loadTab('theme'); const look = mod.generatePresetObject();
      StorageManager.getSettings().greetingFill = 'solid'; StorageManager.getSettings().dateGradient = {};
      mod.applyPresetData(look);
    });
    assert.equal(await page.evaluate(() => StorageManager.getSettings().greetingFill), 'gradient');
    assert.equal(await page.evaluate(() => StorageManager.getSettings().dateGradient.angle), 135, 'Saved looks restore new gradients');
    assert.equal(await page.evaluate(() => StorageManager.sanitizeSettings({ dateColor: '#123456' }).dateFill), 'solid', 'Older custom date colours retain their own mode');
    const invalid = await page.evaluate(() => StorageManager.sanitizeSettings({ greetingGradient: { from: 'invalid', to: '#112233', angle: 999 } }).greetingGradient);
    assert.deepEqual(invalid, { from: '#f472a6', to: '#112233', angle: 360 });
    assert.deepEqual(errors, []);
    console.log('Widget gradient checks passed: independent gradients, live clock linking, solid/gradient transitions, presets, reset, date overrides, font selection, keyboard focus, responsive layout, reload, imports and saved looks.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
