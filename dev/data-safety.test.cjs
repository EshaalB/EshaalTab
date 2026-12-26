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

let cloud = {};
const copy = v => JSON.parse(JSON.stringify(v));
const syncCall = (op, arg) => {
  if (op === 'get') return Object.fromEntries([].concat(arg).filter(k => k in cloud).map(k => [k, copy(cloud[k])]));
  if (op === 'set') Object.assign(cloud, copy(arg));
  if (op === 'remove') [].concat(arg).forEach(k => delete cloud[k]);
  return true;
};

async function computer(browser, url) {
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.newContext();
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.exposeFunction('__syncCall', syncCall);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof DataSync !== 'undefined' && typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
  await page.evaluate(async () => {
    StorageManager.getSettings().welcomeSeen = true;
    document.getElementById('welcomeScreen').hidden = true;
    const store = {};
    const local = { get: async k => Object.fromEntries([].concat(k).filter(x => x in store).map(x => [x, structuredClone(store[x])])), set: async o => { Object.assign(store, structuredClone(o)); }, remove: async k => [].concat(k).forEach(x => delete store[x]) };
    const sync = { get: k => __syncCall('get', k), set: o => __syncCall('set', o), remove: k => __syncCall('remove', k) };
    window.__areas = [sync, local];
    await DataSync.connect(sync, local);
  });
  return page;
}

const add = (page, name) => page.evaluate(n => { const b = BoardManager.addBoard(n); StorageManager.saveImmediate(); return b.id; }, name);
const push = page => page.evaluate(() => DataSync.push());
const pull = page => page.evaluate(() => DataSync.pull());
const names = page => page.evaluate(() => StorageManager.getData().boards.map(b => b.name));
const shared = page => page.evaluate(() => { const d = StorageManager.getData(); return { boards: d.boards.map(b => [b.id, b.name, b.bookmarks.map(x => x.title)]), notes: d.noteTabs.map(n => n.text).sort(), todos: d.todos.map(t => t.id).sort() }; });

async function pair(browser, url) {
  cloud = {};
  const [a, b] = await Promise.all([computer(browser, url), computer(browser, url)]);
  await a.evaluate(() => DataSync.enable());
  await b.evaluate(() => DataSync.enable({ take: true }));
  return [a, b];
}

async function syncChecks(browser, url) {
  const [a, b] = await pair(browser, url);

  await add(a, 'From A');
  await add(b, 'From B');
  await push(b);
  await push(a);
  await pull(b);
  for (const page of [a, b]) {
    const list = await names(page);
    assert.ok(list.includes('From A') && list.includes('From B'), 'edits made on both computers survive');
  }
  assert.deepEqual(await shared(a), await shared(b), 'both computers end up alike');

  cloud.dsMeta.at -= 0;
  await add(b, 'Slow clock');
  await b.evaluate(() => { const real = Date.now; Date.now = () => real() - 3600000; });
  await push(b);
  assert.equal(await pull(a), true, 'a computer with a slow clock is still heard');
  assert.ok((await names(a)).includes('Slow clock'));

  await a.evaluate(() => { const d = StorageManager.getData(); BookmarkManager.add(d.boards[0].id, 'Link A', 'https://a.example', []); StorageManager.saveImmediate(); });
  await b.evaluate(() => { const d = StorageManager.getData(); BookmarkManager.add(d.boards[0].id, 'Link B', 'https://b.example', []); BoardManager.rename(d.boards[1].id, 'Renamed on B'); StorageManager.saveImmediate(); });
  await push(a);
  await push(b);
  await pull(a);
  const merged = await shared(a);
  assert.ok(merged.boards[0][2].includes('Link A') && merged.boards[0][2].includes('Link B'), 'links added to the same board on both computers survive');
  assert.equal(merged.boards[1][1], 'Renamed on B');
  assert.deepEqual(merged, await shared(b));

  const gone = await a.evaluate(() => StorageManager.getData().boards.find(x => x.name === 'From B').id);
  await a.evaluate(id => { const d = StorageManager.getData(); d.boards = d.boards.filter(x => x.id !== id); StorageManager.saveImmediate(); }, gone);
  await push(a);
  await pull(b);
  assert.ok(!(await names(b)).includes('From B'), 'a deletion travels');
  assert.match(await b.$eval('.toast-msg', el => el.textContent), /Synced with your other computer[\s\S]*Undo/, 'removals are announced with Undo');
  assert.ok(await b.evaluate(() => DataSync.undo()));
  await pull(a);
  assert.ok((await names(a)).includes('From B'), 'Undo brings the board back on both computers');

  const note = await a.evaluate(() => { const d = StorageManager.getData(); d.noteTabs.push({ id: 'n1', text: 'start', updatedAt: 1 }); StorageManager.saveImmediate(); return 'n1'; });
  await push(a);
  await pull(b);
  const write = (page, text) => page.evaluate(([id, t]) => { StorageManager.getData().noteTabs.find(n => n.id === id).text = t; StorageManager.saveImmediate(); }, [note, text]);
  await write(a, 'words from A');
  await write(b, 'words from B');
  await push(a);
  await push(b);
  await pull(a);
  const texts = (await shared(a)).notes;
  assert.ok(texts.some(t => t.includes('words from A')) && texts.some(t => t.includes('words from B')), 'a note edited in both places keeps both versions');
  assert.deepEqual(await shared(a), await shared(b));

  const before = copy(cloud);
  await add(a, 'Offline A');
  await push(a);
  cloud = before;
  await add(b, 'Offline B');
  await push(b);
  await pull(a);
  assert.ok((await names(a)).includes('Offline A') && (await names(a)).includes('Offline B'), 'an upload overwritten by the other computer is not mistaken for a deletion');
  await push(a);
  await pull(b);
  assert.deepEqual(await shared(a), await shared(b));

  await add(a, 'Closed too soon');
  await a.evaluate(() => DataSync.connect(...__areas));
  await push(a);
  await pull(b);
  assert.ok((await names(b)).includes('Closed too soon'), 'edits left unsent by a closed tab go out later');

  const sent = JSON.stringify(cloud);
  await a.evaluate(() => { StorageManager.getData().boards.forEach((x, i) => { x.col = 0; x.order = i; }); StorageManager.saveImmediate(); });
  await push(a);
  assert.equal(JSON.stringify(cloud), sent, 'a different column count does not cause uploads');

  await a.evaluate(() => { DataSync.disable(); SettingsRenderer.openSideSheet('data'); });
  await a.waitForFunction(() => document.getElementById('stSyncRemoveRow')?.hidden === false);
  await a.evaluate(() => DataSync.removeCopy());
  assert.deepEqual(Object.keys(cloud), [], 'the synced copy can be deleted');
  assert.deepEqual([...a.errors, ...b.errors], []);
}

async function stashChecks(browser, url) {
  const page = await computer(browser, url);
  const run = (open, had, saves) => page.evaluate(async ([n, had, saves]) => {
    const src = await (await fetch('/js/ui/sessions.js')).text();
    const d = StorageManager.getData();
    d.sessions = Array.from({ length: had }, (_, i) => ({ id: 's' + i, name: 'Old ' + i, ts: 1000 - i, tabs: [{ title: 'x', url: 'https://x.example' }] }));
    const closed = [];
    const tabs = Array.from({ length: n }, (_, i) => ({ id: i, url: 'https://e.example/' + i, title: 'T' + i }));
    const ext = { tabs: { query: async () => tabs, getCurrent: async () => null, remove: async ids => closed.push(...ids) }, permissions: { request: async () => true } };
    const store = { ...StorageManager, saveImmediate: async () => saves };
    const manager = new Function('HAS_EXT', 'EXT', 'StorageManager', src + '; return SessionManager;')(true, ext, store);
    const next = manager.nextToDrop()?.name || null;
    const done = await manager.stashWindow();
    return { saved: done?.session.tabs.length ?? 0, closed: closed.length, left: done?.left, dropped: done?.dropped.length, sessions: d.sessions.length, next };
  }, [open, had, saves]);
  assert.deepEqual(await run(260, 0, true), { saved: 200, closed: 200, left: 60, dropped: 0, sessions: 1, next: null }, 'only saved tabs are closed');
  assert.deepEqual(await run(12, 3, false), { saved: 0, closed: 0, left: undefined, dropped: undefined, sessions: 3, next: null }, 'a failed save closes nothing');
  assert.deepEqual(await run(5, 30, true), { saved: 5, closed: 5, left: 0, dropped: 1, sessions: 30, next: 'Old 29' }, 'the session about to be dropped is known first');
  assert.equal((await run(5, 30, false)).sessions, 30, 'a failed save keeps the oldest session');
  assert.deepEqual(page.errors, []);
}

async function saveChecks(browser, url) {
  const page = await computer(browser, url);
  const failed = await page.evaluate(async () => {
    window.__set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k.startsWith('markmez_')) throw new DOMException('full', 'QuotaExceededError'); return __set.call(this, k, v); };
    BoardManager.addBoard('Unsaved');
    const ok = await StorageManager.saveImmediate();
    return { ok, toast: document.querySelector('.toast-msg.error')?.textContent.replace(/\s+/g, ' ') };
  });
  assert.equal(failed.ok, false);
  assert.match(failed.toast, /changes aren't saved.*out of space/);
  await new Promise(r => setTimeout(r, 3500));
  assert.ok(await page.$('.toast-msg.error'), 'the warning stays while saving fails');
  const fixed = await page.evaluate(async () => {
    Storage.prototype.setItem = __set;
    const ok = await StorageManager.saveImmediate();
    await new Promise(r => setTimeout(r, 500));
    return { ok, toast: !!document.querySelector('.toast-msg.error'), stored: localStorage.getItem('markmez_data').includes('Unsaved') };
  });
  assert.deepEqual(fixed, { ok: true, toast: false, stored: true });
  assert.deepEqual(page.errors, []);
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  try {
    await Promise.all([syncChecks(browser, url), stashChecks(browser, url), saveChecks(browser, url)]);
    console.log('Data safety checks passed: merging, slow clocks, deletions, note conflicts, lost uploads, tab stash limits and failed saves');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
