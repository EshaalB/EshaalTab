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
    await page.waitForFunction(() => typeof SessionsRenderer !== 'undefined' && typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      StorageManager.getSettings().welcomeSeen = true;
      document.getElementById('welcomeScreen').hidden = true;
      const d = StorageManager.getData(), now = Date.now();
      const tabs = ['docs.google.com', 'github.com', 'github.com/a', 'figma.com', 'slack.com', 'notion.so'].map(h => ({ title: h, url: `https://${h}` }));
      d.sessions = [{ id: 's1', name: 'Trip', ts: now, tabs }];
      d.workspaces = [{ id: 'w1', name: 'Client', ts: now, updatedAt: now, tabs: tabs.slice(0, 2) }];
      d.focus = {};
    });
    const items = () => page.$$eval('.board-menu .et-wm-label', els => els.map(el => el.textContent));
    const menuOpen = () => page.waitForFunction(() => { const m = document.querySelector('.board-menu'); return m && m.style.display === 'block' && Number(getComputedStyle(m).opacity) > 0.9; });

    await page.evaluate(() => SessionsRenderer.open('sessions'));
    assert.equal(await page.$$eval('[data-id="s1"] .et-session-sites img', els => els.length), 4, 'one icon per site, four at most');
    assert.equal(await page.$eval('[data-id="s1"] .et-session-sites span', el => el.textContent), '+1');
    await page.click('[data-act="more"]');
    await menuOpen();
    assert.deepEqual(await items(), ['Open in a new window', 'Save as a board', 'Rename', 'Delete']);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(root, 'dev/library-menu.png') });
    const boards = await page.evaluate(() => BoardManager.getAll().length);
    await page.evaluate(() => [...document.querySelectorAll('.board-menu-item')].find(b => b.textContent.includes('Save as a board')).click());
    assert.equal(await page.evaluate(() => BoardManager.getAll().length), boards + 1, 'menu actions run');

    await page.evaluate(() => SessionsRenderer.open('workspaces'));
    await page.click('[data-ws-act="more"]');
    await menuOpen();
    assert.deepEqual(await items(), ['Open in a new window', 'Replace with open tabs', 'Save as a board', 'Rename', 'Delete']);
    await page.evaluate(() => [...document.querySelectorAll('.board-menu-item')].find(b => b.textContent.includes('Delete')).click());
    await page.waitForSelector('.et-modal-card');
    assert.equal(await page.evaluate(() => !!WorkspaceManager.find('w1')), true, 'delete still asks first');
    await page.keyboard.press('Escape');

    await page.evaluate(() => { SessionsRenderer.close(); PomodoroMode.enter(); });
    assert.equal(await page.$eval('#pomoWeek', el => el.hidden), true, 'no chart without history');
    await page.evaluate(() => {
      const d = new Date(), key = x => x.toLocaleDateString('sv');
      StorageManager.getData().focus = { [key(d)]: 2, [key(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1))]: 4 };
      document.getElementById('pomodoroCloseBtn').click();
      PomodoroMode.enter();
    });
    await page.waitForFunction(() => !document.getElementById('pomoWeek').hidden);
    assert.equal(await page.$$eval('#pomoWeek .et-pomo-day', els => els.length), 7);
    assert.equal(await page.$eval('#pomoSessionsCount', el => el.textContent), '2 today, 6 in 7 days');
    await page.evaluate(() => document.getElementById('pomodoroCloseBtn').click());

    await page.evaluate(() => SettingsRenderer.openSideSheet('widgets'));
    await page.waitForSelector('[data-dock-arrange]');
    assert.equal(await page.$eval('#settingsArrangeBtn', el => el.offsetWidth), 0, 'one Arrange button per page');
    await page.evaluate(() => SettingsRenderer.openSideSheet('presets'));
    await page.waitForSelector('[data-layout]');
    assert.ok(await page.$eval('#settingsArrangeBtn', el => el.offsetWidth) > 0);
    assert.equal(await page.$$eval('[data-layout]', els => new Set(els.map(el => Math.round(el.getBoundingClientRect().top))).size), 1, 'layouts share one row');
    assert.deepEqual(errors, [], 'no uncaught browser errors');
    console.log('Library and focus checks passed: site icons, row menus, delete confirmation, week chart, single Arrange button and layout row.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
