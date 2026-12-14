const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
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
    await page.waitForFunction(() => typeof BoardRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      StorageManager.getSettings().welcomeSeen = true;
      document.getElementById('welcomeScreen').hidden = true;
      StorageManager.getData().boards.push(
        { id: 'empty', name: 'Empty', color: null, col: 2, order: 0, bookmarks: [] },
        { id: 'green', name: 'Green', color: '#22c55e', col: 3, order: 0, bookmarks: [{ id: 'g1', title: 'GitHub', url: 'https://github.com', tags: [] }] });
      ViewController.show('boards');
      BoardRenderer.renderBoards();
    });
    await page.waitForSelector('[data-id="green"]');
    for (const mode of ['light', 'dark']) {
      await page.evaluate(m => { StorageManager.getSettings().mode = m; StorageManager.getSettings().modeLocked = true; SettingsRenderer.applyTheme(); BoardRenderer.renderBoards(); }, mode);
      await page.waitForTimeout(400);
      const state = await page.evaluate(() => ({
        overflow: [...document.querySelectorAll('.et-board-tiles')].filter(t => t.scrollHeight > t.clientHeight + 2).length,
        indent: [...document.querySelectorAll('.et-board-card')].map(c => c.querySelector('.et-board-card-title').getBoundingClientRect().left - c.getBoundingClientRect().left),
        emptyCount: !!document.querySelector('[data-id="empty"] .et-board-count'),
        greenInk: document.querySelector('[data-id="green"]').style.getPropertyValue('--board-ink'),
        youtube: document.querySelector('.et-board-tile-icon[data-fav-url*="youtube.com"]').src,
      }));
      assert.equal(state.overflow, 0, `${mode}: starter boards show every link without scrolling`);
      assert.ok(state.indent.every(x => x <= 18), `${mode}: titles line up with the card edge, got ${state.indent}`);
      assert.equal(state.emptyCount, false, `${mode}: an empty board says so once`);
      assert.equal(state.greenInk, '#14151a', `${mode}: dark text on bright green`);
      assert.ok(state.youtube.endsWith('icons/favicons/youtube.svg'), `${mode}: bundled icon wins, got ${state.youtube}`);
    }
    const menuButton = await page.$('[data-id="green"] .et-board-menu-btn');
    await menuButton.click();
    await page.waitForTimeout(400);
    assert.ok(await page.$eval('.board-menu', el => el.offsetWidth) < 300, 'board menu stays narrow');
    assert.equal(await page.$('.board-menu [data-act="addlink"]'), null, 'Add link is not repeated in the menu');
    await page.keyboard.press('Escape');
    await page.click('[data-id="green"] .et-board-chevron');
    await page.waitForFunction(() => !document.querySelector('[data-id="green"]').classList.contains('is-expanded'));
    assert.equal(await page.$('.et-board-empty svg:not(.et-board-empty-btn svg)'), null, 'empty boards carry no decorative icon');

    await page.evaluate(() => SettingsRenderer.openSideSheet('data'));
    await page.waitForSelector('.st-data-action');
    const data = await page.evaluate(() => {
      const shown = [...document.querySelectorAll('#sidesheetPanel .st-data-action .st-action-btn')].filter(el => el.offsetWidth);
      return {
        widths: [...new Set(shown.map(el => el.offsetWidth))],
        plain: shown.filter(el => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)').length,
        lines: [...document.querySelectorAll('#sidesheetPanel :is(.st-data-action, h3, .st-accordion-header)')].filter(el => parseFloat(getComputedStyle(el).borderTopWidth) || parseFloat(getComputedStyle(el).borderBottomWidth)).length,
      };
    });
    assert.deepEqual(data, { widths: [110], plain: 0, lines: 0 }, 'Data buttons match and rows need no dividers');
    await page.evaluate(() => { SettingsRenderer.closeSideSheet?.(); ViewController.show('home'); SessionsRenderer.open('workspaces'); });
    await page.waitForSelector('.et-ws-save');
    await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => ['.et-ws-name', '.et-ws-save'].map(s => document.querySelector(s).offsetHeight)), [32, 32], 'workspace field and button share a height');
    await page.evaluate(() => {
      SessionsRenderer.close();
      StorageManager.getSettings().widgets.pinnedBoards = true;
      StorageManager.getData().boards.forEach(b => { b.pinnedToHome = b.id === 'green'; });
      ViewController.show('home');
      PinnedBoards.open(false);
    });
    await page.waitForSelector('.et-pb-panel.open');
    assert.equal(await page.$('.et-pb-panel [role="tab"]'), null, 'one pinned board shows a title, not a lone tab');
    assert.equal(await page.$eval('.et-pb-title', el => el.textContent), 'Green');
    assert.equal(await page.$eval('.et-pb-head', el => getComputedStyle(el).borderBottomWidth), '0px');
    assert.ok((await page.$eval('.et-pb-fav', el => el.src)).endsWith('icons/favicons/github.svg'), 'GitHub uses the packaged icon');
    await page.evaluate(() => { StorageManager.getData().boards.forEach(b => { b.pinnedToHome = ['green', 'empty'].includes(b.id); }); PinnedBoards.open(false); });
    assert.equal(await page.$$eval('.et-pb-panel [role="tab"]', els => els.length), 2, 'two pinned boards show tabs');

    await page.evaluate(() => SettingsRenderer.openSideSheet('widgets'));
    await page.waitForSelector('.et-settings-widget-list');
    const copy = await page.$eval('.et-settings-widget-groups', el => el.innerText);
    assert.equal(/in the top bar/i.test(copy), false, 'rows do not repeat their heading');
    assert.deepEqual(errors, [], 'no uncaught browser errors');
    console.log('Boards design checks passed: fit, title alignment, ink contrast, bundled icons, menu width and collapse in light and dark.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
