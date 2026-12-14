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
    await page.evaluate(() => {
      StorageManager.getSettings().welcomeSeen = true;
      document.getElementById('welcomeScreen').hidden = true;
      StorageManager.getData().sessions = [{ id: 's1', name: 'Gift trip', ts: Date.now(), tabs: [{ title: 'Docs', url: 'https://docs.google.com' }] }];
    });

    await page.keyboard.press('Control+k');
    await page.waitForSelector('.et-search-overlay.active, .et-search-overlay.open');
    await page.keyboard.type('gi');
    await page.waitForFunction(() => document.querySelector('#searchResults [data-act="session"]'));
    const search = await page.evaluate(() => ({
      badges: [...document.querySelectorAll('#searchResults [data-act="session"] .sr-badge')].length,
      icon: !!document.querySelector('#searchResults [data-act="session"] .sr-action-icon'),
      line: getComputedStyle(document.querySelector('#searchResults .search-result-item')).borderBottomWidth,
    }));
    assert.deepEqual(search, { badges: 0, icon: true, line: '0px' }, 'the section heading names the type once');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    await page.evaluate(() => ViewController.show('notes'));
    await page.waitForTimeout(500);
    await page.evaluate(() => document.getElementById('notesExportBtn').click());
    await page.waitForTimeout(300);
    const gap = await page.evaluate(() => Math.abs(document.querySelector('.board-menu').getBoundingClientRect().right - document.getElementById('notesExportBtn').getBoundingClientRect().right));
    assert.ok(gap <= 8, `the export menu lines up with its button (${gap}px off)`);
    await page.keyboard.press('Escape');

    await page.evaluate(() => {
      [...document.querySelectorAll('.et-notes-seg-btn')].find(b => /Tasks/.test(b.innerText)).click();
      document.getElementById('tasksAddBtn').click();
    });
    await page.waitForSelector('.et-task-card');
    assert.deepEqual(await page.$$eval('.et-task-card .dialog-modal-actions button', els => els.map(b => b.textContent)), ['Cancel', 'Add task']);
    await page.evaluate(() => document.querySelector('.et-task-card .dialog-modal-actions [data-task-close]').click());
    await page.waitForFunction(() => !document.querySelector('.et-task-card'));

    const shadows = await page.evaluate(() => ['board-menu', 'et-notes-more-menu', 'et-note-color-menu', 'et-select-menu', 'et-pop-workspace', 'et-search-modal'].filter(c => {
      const el = document.body.appendChild(Object.assign(document.createElement('div'), { className: c }));
      const shadow = getComputedStyle(el).boxShadow;
      el.remove();
      return shadow !== 'none';
    }));
    assert.deepEqual(shadows, [], 'menus use a border, not a shadow');

    const before = await page.evaluate(() => { window.confirmed = false; showConfirm('Delete it?', 'Gone.', () => { window.confirmed = true; }); return document.activeElement.id; });
    assert.equal(before, 'modalCancelBtn', 'Enter never deletes by accident');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.confirmed), false);
    assert.equal(errors.length, 0, errors.join('\n'));
    console.log('Menus and dropdowns checks passed');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
