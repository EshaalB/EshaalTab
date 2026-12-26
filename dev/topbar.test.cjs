const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp' };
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
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1366, height: 768 });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof ContextMenu !== 'undefined' && typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => { StorageManager.getSettings().welcomeSeen = true; document.getElementById('welcomeScreen').hidden = true; });

    const weak = await page.evaluate(() => {
      const out = [];
      const s = StorageManager.getSettings();
      s.modeLocked = true;
      const root = document.documentElement.style;
      for (const tone of ['#0b1324', '#4a4a52', '#8a8078', '#eef1f6', ''])
        for (const mode of ['light', 'dark'])
          for (const strength of [5, 45, 85, 100])
            for (const colour of ['', '#ffa1bd', '#0a356a', '#f8f1e2', '#808080']) {
              s.backgroundType = tone ? 'image' : 'solid';
              s.wpTone = tone ? { top: tone, middle: tone, bottom: tone, overall: tone, spread: 0.3 } : undefined;
              s.mode = mode;
              s.surfaceOpacity.topbar = strength;
              s.topbarBackground = colour;
              SettingsRenderer.applyTheme();
              const [r, g, b, a] = root.getPropertyValue('--bar-fill').match(/[\d.]+/g).map(Number);
              const behind = Contrast.toRgb(tone || root.getPropertyValue('--page-bg').trim());
              const plate = Contrast.toHex(mixRgb({ r, g, b }, behind, a));
              const ink = root.getPropertyValue('--bar-plate-ink');
              const pill = Contrast.toHex(mixRgb(Contrast.toRgb(root.getPropertyValue('--bar-pill')), Contrast.toRgb(plate), 0.12));
              const scores = [Contrast.ratio(ink, plate), Contrast.ratio(root.getPropertyValue('--bar-accent'), pill)];
              if (Math.min(...scores) < 4.4) out.push([tone, mode, strength, colour, ...scores.map(n => n.toFixed(2))].join(' '));
            }
      return out;
    });
    assert.deepEqual(weak, [], 'top bar text stays readable on every background');

    const shown = () => page.evaluate(() => ['sessionsBtn', 'pomoToggleBtn', 'workspaceBtn', 'topSettingsBtn', 'barMenuBtn'].filter(id => document.getElementById(id).offsetWidth));
    assert.deepEqual(await shown(), ['barMenuBtn'], 'the side buttons share one menu');
    await page.click('#barMenuBtn');
    const labels = () => page.$$eval('.board-menu-item', els => els.map(el => el.innerText.trim()));
    assert.deepEqual(await labels(), ['Library', 'Focus timer', 'Google apps', 'Edit shortcuts', 'Settings']);
    await page.evaluate(() => document.querySelectorAll('.board-menu-item')[0].click());
    const library = await page.$eval('#sessionsPopover', el => { const r = el.getBoundingClientRect(); return { open: el.classList.contains('open'), inside: r.left >= 0 && r.right <= innerWidth && r.left > innerWidth / 2 }; });
    assert.deepEqual(library, { open: true, inside: true }, 'Library opens under the menu button');
    await page.evaluate(() => { PopoverRegistry.closeAll(); document.getElementById('barMenuBtn').click(); [...document.querySelectorAll('.board-menu-item')].at(-1).click(); });
    assert.equal(await page.$eval('#sidesheetOverlay', el => el.classList.contains('open')), true, 'Settings opens from the menu');
    await page.evaluate(() => { SettingsRenderer.closeSideSheet(); Object.assign(StorageManager.getSettings().widgets, { library: false, focusTimer: false, workspace: false, gmail: false, palette: false }); WidgetsRenderer.applyWidgetVisibility(); });
    assert.deepEqual(await shown(), ['topSettingsBtn'], 'with no shortcuts the settings button stands alone');
    await page.evaluate(() => { Object.assign(StorageManager.getSettings().widgets, { library: true, focusTimer: true, workspace: true }); StorageManager.getSettings().topbarItems = 'bar'; WidgetsRenderer.applyWidgetVisibility(); });
    assert.deepEqual(await shown(), ['sessionsBtn', 'pomoToggleBtn', 'workspaceBtn', 'topSettingsBtn'], 'the buttons can go back on the bar');
    await page.evaluate(() => { WidgetsRenderer.placeOnBar('all', false); SettingsRenderer.openSideSheet('topbar'); });
    await page.waitForSelector('[data-chip="tb:library"][data-value="bar"]');
    await page.evaluate(() => document.querySelector('[data-chip="tb:library"][data-value="bar"]').click());
    assert.deepEqual(await shown(), ['sessionsBtn', 'barMenuBtn'], 'one shortcut can sit on the bar while the rest stay in the menu');
    await page.evaluate(() => document.getElementById('barMenuBtn').click());
    assert.deepEqual(await labels(), ['Focus timer', 'Google apps', 'Edit shortcuts', 'Settings']);
    await page.evaluate(() => ContextMenu.hide());
    await page.evaluate(() => StorageManager.flush());
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof WidgetsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    assert.deepEqual(await shown(), ['sessionsBtn', 'barMenuBtn'], 'the choice survives a reload');
    await page.evaluate(() => { document.getElementById('welcomeScreen').hidden = true; WidgetsRenderer.placeOnBar('all', true); });
    assert.deepEqual(await shown(), ['sessionsBtn', 'pomoToggleBtn', 'workspaceBtn', 'topSettingsBtn'], 'all on the bar needs no menu');
    assert.deepEqual(await page.evaluate(() => StorageManager.sanitizeSettings({ topbarPinned: ['gmail', 'junk'] }).topbarPinned), ['gmail']);
    assert.equal(await page.evaluate(() => StorageManager.sanitizeSettings({ topbarItems: 'nonsense' }).topbarItems), 'menu');

    const look = (strength) => page.evaluate((v) => {
      const s = StorageManager.getSettings();
      s.backgroundType = 'image';
      s.surfaceOpacity.topbar = v;
      s.topbarBackground = '';
      SettingsRenderer.applyTheme();
      const bar = document.querySelector('.et-topbar');
      const groups = [...bar.querySelectorAll('.et-top-left, .et-main-tabs, .et-top-right')];
      const r = bar.getBoundingClientRect();
      return {
        wide: Math.round(r.width) === document.documentElement.clientWidth && Math.round(r.top) === 0,
        painted: getComputedStyle(bar).backgroundColor !== 'rgba(0, 0, 0, 0)',
        blur: getComputedStyle(bar).backdropFilter !== 'none',
        pills: groups.filter(g => getComputedStyle(g).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
      };
    }, strength);
    const none = await look(0);
    assert.deepEqual([none.painted, none.blur], [false, false], 'None leaves the wallpaper bare');
    const lite = await page.evaluate(() => document.documentElement.classList.contains('is-lite'));
    assert.deepEqual(await look(45), { wide: true, painted: true, blur: !lite, pills: 0 }, 'Glass paints one full-width bar');
    assert.deepEqual(await look(100), { wide: true, painted: true, blur: false, pills: 0 }, 'Solid paints one full-width bar with no blur');
    assert.equal(await page.evaluate(() => { document.body.classList.remove('performance-mode'); StorageManager.getSettings().performanceMode = true; StorageManager.getSettings().surfaceOpacity.topbar = 5; SettingsRenderer.applyTheme(); return getComputedStyle(document.querySelector('.et-topbar')).backdropFilter; }), 'none', 'reduced effects drops the blur');

    await page.evaluate(() => { ViewController.show('notes'); [...document.querySelectorAll('.et-notes-seg-btn')].find(b => /Tasks/.test(b.innerText)).click(); });
    await page.waitForSelector('[data-tasks-view="calendar"]');
    const textTop = () => page.$eval('[data-tasks-view="calendar"]', el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().top; });
    const rest = await textTop();
    await page.hover('[data-tasks-view="calendar"]');
    assert.equal(await textTop(), rest, 'view tabs stay put on hover');

    assert.equal(errors.length, 0, errors.join('\n'));
    console.log('Top bar checks passed: none, glass, solid, colours, contrast and reduced effects');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
