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

const settle = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => { StorageManager.getSettings().welcomeSeen = true; document.getElementById('welcomeScreen').hidden = true; });
    await settle(400);

    await page.evaluate(() => SessionsRenderer.open('sessions'));
    await settle(400);
    const library = await page.evaluate(() => {
      const el = document.getElementById('sessionsPopover');
      SessionsRenderer.close();
      const props = el.getAnimations().map(a => a.transitionProperty);
      const passes = getComputedStyle(el).pointerEvents;
      SessionsRenderer.open('sessions');
      return { props, passes };
    });
    assert.ok(library.props.includes('opacity') && library.props.includes('transform'), 'the Library fades out');
    assert.equal(library.passes, 'none', 'a closing Library does not catch clicks');
    await settle(400);
    assert.equal(await page.$eval('#sessionsPopover', el => getComputedStyle(el).opacity), '1', 'reopening mid-close ends open');
    await page.evaluate(() => SessionsRenderer.close());

    const dialog = await page.evaluate(async () => {
      showCustomModal('Test', '<p>x</p>', () => true);
      const card = document.querySelector('.et-modal-card');
      const entry = card.getAnimations()[0];
      entry.pause();
      entry.currentTime = 40;
      const before = Number(getComputedStyle(card).opacity);
      document.getElementById('modalCancelBtn').click();
      const after = Number(getComputedStyle(card).opacity);
      return { before, after };
    });
    assert.ok(dialog.before < 1 && Math.abs(dialog.before - dialog.after) < 0.05, 'a dialog closed while opening turns around where it is');

    await page.evaluate(() => { showCustomModal('Test', '<p>x</p>', () => true); window.__hits = 0; document.querySelector('.et-main-tab[data-tab="boards"]').addEventListener('click', () => __hits++); });
    await settle(350);
    await page.click('#modalCancelBtn');
    await page.click('.et-main-tab[data-tab="boards"]');
    assert.equal(await page.evaluate(() => __hits), 1, 'the first click after closing a dialog counts');

    await settle(400);
    const height = await page.evaluate(async () => {
      const chevron = document.querySelector('.et-board-chevron');
      const body = chevron.closest('.et-board-card').querySelector('.et-board-card-body');
      chevron.click();
      await new Promise(r => setTimeout(r, 60));
      chevron.click();
      await new Promise(r => setTimeout(r, 700));
      return { style: body.style.height, open: body.getBoundingClientRect().height > 100, count: body.getAnimations().length };
    });
    assert.deepEqual(height, { style: '', open: true, count: 0 }, 'a board reopened mid-collapse settles open');

    const tile = await page.evaluate(() => { const t = document.querySelector('.et-board-tile'); const a = t.querySelector('.et-board-tile-open'); return { role: t.getAttribute('role'), tag: a.tagName, href: a.getAttribute('href'), label: a.getAttribute('aria-label'), nested: !!a.querySelector('button') }; });
    assert.equal(tile.role, null);
    assert.equal(tile.nested, false, 'the menu button is not inside the link');
    assert.ok(tile.tag === 'A' && /^https/.test(tile.href) && tile.label);

    for (const [tab, sel] of [['quick', '.mynt-seg-btn:not(.active)'], ['widgets', 'input[data-widget-enabled="date"]'], ['topbar', '[data-chip="barLabel:left"]:not(.is-on)']]) {
      await page.evaluate(t => { ViewController.show('home'); SettingsRenderer.openSideSheet(t); }, tab);
      await settle(400);
      const kept = await page.evaluate(async s => {
        const el = document.querySelector(`#sidesheetBody ${s}`);
        el.focus();
        el.click();
        await new Promise(r => setTimeout(r, 0));
        const now = document.activeElement;
        return { inside: !!now.closest('#sidesheetBody'), moving: now.getAnimations({ subtree: true }).length > 0 };
      }, sel);
      assert.deepEqual(kept, { inside: true, moving: true }, `${tab}: a change keeps focus and animates`);
    }

    for (const width of [320, 560]) {
      await page.setViewport({ width, height: 640 });
      await page.evaluate(() => SettingsRenderer.openSideSheet('topbar'));
      await settle(300);
      const fit = await page.evaluate(() => {
        const box = s => document.querySelector(s).getBoundingClientRect();
        const c = box('#sidesheetCloseBtn');
        const s = box('#settingsSearch');
        const n = box('.et-set-nav-item.is-active');
        return { clear: c.left >= s.right, shown: n.left >= 0 && n.right <= innerWidth };
      });
      assert.deepEqual(fit, { clear: true, shown: true }, `Settings fits at ${width}px`);
    }

    assert.deepEqual(errors, []);
    console.log('Motion checks passed: interruptible Library, dialogs and boards, clicks after closing, settings focus and small screens');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
