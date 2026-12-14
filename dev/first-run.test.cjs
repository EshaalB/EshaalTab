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
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const errors = [];
  const fresh = async (fn) => {
    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
    try {
      const page = await browser.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.setViewport({ width: 1366, height: 768 });
      await page.goto(url, { waitUntil: 'load' });
      await page.waitForFunction(() => typeof HomeRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending') && !document.getElementById('welcomeScreen').hidden);
      await fn(page);
    } finally { await browser.close(); }
  };
  const boards = page => page.evaluate(() => BoardManager.getAll().map(b => b.name));
  try {
    await fresh(async page => {
      assert.equal(await page.$eval('#welcomeContinue', el => el.textContent.trim()), 'Skip for now');
      await page.click('#welcomeContinue');
      assert.deepEqual(await boards(page), ['AI Tools', 'Social Media'], 'skipping keeps the standard boards');
      assert.equal(await page.evaluate(() => BookmarkManager.getPinned().length), 5);
      await new Promise(r => setTimeout(r, 1800));
      assert.equal(await page.$('.et-tour'), null, 'the tour never starts by itself');
      await page.evaluate(() => Tour.start());
      assert.ok(await page.$('.et-tour-card'), 'the tour still runs from Help');
    });
    await fresh(async page => {
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(root, 'dev/first-run.png') });
      for (const k of ['social', 'work', 'tasks']) await page.click(`[data-pick="${k}"]`);
      assert.equal(await page.$eval('#welcomeContinue', el => el.textContent.trim()), 'Continue');
      await page.type('#welcomeName', 'Sam');
      await page.keyboard.press('Enter');
      assert.deepEqual(await boards(page), ['Work', 'AI Tools']);
      assert.equal(await page.evaluate(() => BookmarkManager.getPinned().length), 8);
      await page.waitForSelector('#homeTodoInput', { visible: true });
      await page.evaluate(() => StorageManager.flush());
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => typeof HomeRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
      assert.deepEqual(await boards(page), ['Work', 'AI Tools'], 'choices survive a reload');
      await page.waitForSelector('#homeTodoInput', { visible: true });

      await page.type('#homeTodoInput', 'Pay rent tomorrow at 3:30pm');
      await page.keyboard.press('Enter');
      const due = await page.evaluate(() => HomeRenderer.collectTodos()[0].due);
      const t = new Date(); t.setDate(t.getDate() + 1);
      const two = n => String(n).padStart(2, '0');
      const tomorrow = `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`;
      assert.equal(due, `${tomorrow}T15:30`, 'a typed date is stored as a real date');
      assert.match(await page.$eval('.et-home-todo-due', el => el.textContent), /Tomorrow, 15:30/);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(root, 'dev/first-run-home.png') });
      await page.click('.et-home-todo-box');
      assert.match(await page.$eval('#toastContainer', el => el.textContent), /last one/);
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(root, 'dev/first-run-done.png') });
      await page.click('.toast-action-btn');
      assert.equal(await page.evaluate(() => HomeRenderer.collectTodos().length), 1, 'undo keeps the task');
      await page.click('.et-home-todo-box');
      await page.waitForFunction(() => document.querySelector('.et-home-todos-clear')?.textContent === 'All done, Sam.');
      await page.screenshot({ path: path.join(root, 'dev/first-run-clear.png') });
      const cases = await page.evaluate(() => ['Buy 2 markers', 'Plan 12:15', 'Read yesterday paper', 'Trip 5 December', 'Call on Friday 12am'].map(HomeRenderer.dueFromText));
      assert.deepEqual(cases.slice(0, 3), ['', '', ''], 'ordinary words are not dates');
      assert.match(cases[3], /^\d{4}-12-05$/);
      assert.match(cases[4], /T00:00$/);

      await page.evaluate(() => { StorageManager.getSettings().notesSide = 'tasks'; StorageManager.getSettings().tasksView = 'calendar'; ViewController.show('notes'); NotesRenderer.openAddTask?.(''); });
      if (!(await page.$('#taskDialog'))) await page.evaluate(() => document.querySelector('[data-add-task], #tasksNewBtn, .et-cal-add')?.click());
      if (await page.$('#taskTitleInp')) {
        await page.type('#taskTitleInp', 'Dentist tomorrow 9am');
        assert.equal(await page.$eval('.et-task-day.is-picked', el => el.dataset.pick), tomorrow);
        assert.equal(await page.$eval('#taskHourSel', el => el.value), '9');
        await page.screenshot({ path: path.join(root, 'dev/first-run-task.png') });
        await page.click('#taskClearDate');
        await page.type('#taskTitleInp', ' 10');
        assert.equal(await page.$('.et-task-day.is-picked'), null, 'a manual choice beats the typed date');
        await page.keyboard.press('Escape');
      } else throw new Error('task dialog did not open');

      await page.keyboard.press('Control+k');
      await page.type('#searchInput, #quickSearchInput, .search-input', 'claude');
      await page.waitForSelector('[data-show-board]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(root, 'dev/first-run-search.png') });
      const before = page.url();
      await page.click('[data-show-board]');
      await page.waitForFunction(() => document.body.classList.contains('view-boards') && document.querySelector('.et-board-card.is-flash'));
      assert.equal(page.url(), before, 'the board link never opens the bookmark');
      await page.evaluate(() => SettingsRenderer.openSideSheet('data'));
      await page.waitForSelector('#stResetAllBtn');
      await page.evaluate(() => { window.__order = []; StorageManager.exportJSON = async () => { __order.push('copy'); throw new Error('x'); }; StorageManager.resetAll = () => __order.push('reset'); document.getElementById('stResetAllBtn').click(); });
      await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Reset' && b.closest('.et-modal-card')).click());
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Reset anyway'));
      assert.deepEqual(await page.evaluate(() => __order), ['copy'], 'a failed copy stops the reset');
    });
    assert.deepEqual(errors, [], 'no uncaught browser errors');
    console.log('First run checks passed: starter choices, skip, reload, typed dates, task dialog and board links in search.');
  } finally { server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
