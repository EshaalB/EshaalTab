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

const cloud = {};
const syncCall = (op, arg) => {
  if (op === 'get') {
    const keys = Array.isArray(arg) ? arg : [arg];
    return Object.fromEntries(keys.filter(k => k in cloud).map(k => [k, JSON.parse(JSON.stringify(cloud[k]))]));
  }
  if (op === 'set') {
    const size = Object.entries({ ...cloud, ...arg }).reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);
    if (size > 102400) throw new Error('QUOTA_BYTES quota exceeded');
    Object.assign(cloud, arg);
    return true;
  }
  if (op === 'remove') { (Array.isArray(arg) ? arg : [arg]).forEach(k => delete cloud[k]); return true; }
};

async function computer(browser, url) {
  const ctx = browser.createBrowserContext ? await browser.createBrowserContext() : await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.exposeFunction('__syncCall', syncCall);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof DataSync !== 'undefined' && typeof SettingsRenderer !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
  await page.evaluate(async () => {
    StorageManager.getSettings().welcomeSeen = true;
    document.getElementById('welcomeScreen').hidden = true;
    const store = {};
    const pick = (k) => Object.fromEntries((Array.isArray(k) ? k : [k]).filter(x => x in store).map(x => [x, store[x]]));
    const local = { get: async (k) => pick(k), set: async (o) => Object.assign(store, o), remove: async (k) => [].concat(k).forEach(x => delete store[x]) };
    const sync = { get: (k) => window.__syncCall('get', k), set: (o) => window.__syncCall('set', o), remove: (k) => window.__syncCall('remove', k) };
    await DataSync.connect(sync, local);
  });
  return { page, ctx, errors };
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-background-networking'] });
  try {
    const a = await computer(browser, url);
    const b = await computer(browser, url);

    assert.equal(await a.page.evaluate(() => DataSync.enable()), 'sent', 'the first computer uploads');
    await a.page.evaluate(async () => {
      BoardManager.addBoard('Trip to Lisbon');
      StorageManager.getData().wallpapers = [{ name: 'mine', type: 'image', value: 'media:a' }];
      StorageManager.saveImmediate();
      await DataSync.push();
    });
    assert.ok(Object.keys(cloud).some(k => k.startsWith('ds')), 'data reached browser sync');
    assert.ok(JSON.stringify(cloud).length < 30000, 'compressed well under the 100 KB browser limit');

    await b.page.evaluate(() => { StorageManager.getData().wallpapers = [{ name: 'theirs', type: 'image', value: 'media:b' }]; });
    assert.equal(await b.page.evaluate(() => DataSync.enable()), 'ask', 'a second computer is asked which data to keep');
    assert.equal(await b.page.evaluate(() => DataSync.enable({ take: true })), 'took');
    const onB = await b.page.evaluate(() => ({ boards: StorageManager.getData().boards.map(x => x.name), wallpaper: StorageManager.getData().wallpapers[0]?.name, on: StorageManager.getSettings().syncData }));
    assert.ok(onB.boards.includes('Trip to Lisbon'), 'boards arrive on the other computer');
    assert.equal(onB.wallpaper, 'theirs', 'wallpapers stay on each computer');
    assert.equal(onB.on, true);

    await b.page.evaluate(async () => {
      BoardManager.addBoard('Groceries');
      StorageManager.saveImmediate();
      await DataSync.push();
    });
    assert.equal(await a.page.evaluate(() => DataSync.pull()), true, 'changes travel back');
    assert.ok((await a.page.evaluate(() => StorageManager.getData().boards.map(x => x.name))).includes('Groceries'));
    assert.equal(await a.page.evaluate(() => DataSync.pull()), false, 'nothing new means nothing changes');

    assert.equal(await a.page.evaluate(() => DataSync.undo()), true);
    assert.ok(!(await a.page.evaluate(() => StorageManager.getData().boards.map(x => x.name))).includes('Groceries'), 'Undo brings back what was there before');

    const full = await a.page.evaluate(async () => {
      const noise = () => Array.from({ length: 4000 }, () => Math.random().toString(36).slice(2)).join(' ');
      const d = StorageManager.getData();
      d.noteTabs.push({ id: 'big1', text: noise(), updatedAt: Date.now() }, { id: 'big2', text: noise(), updatedAt: Date.now() }, { id: 'big3', text: noise(), updatedAt: Date.now() });
      StorageManager.saveImmediate();
      await DataSync.push();
      return DataSync.state().status;
    });
    assert.equal(full, 'full', 'too much data is reported, not half-sent');

    await a.page.evaluate(() => DataSync.disable());
    assert.equal(await a.page.evaluate(() => StorageManager.getSettings().syncData), false);

    await a.page.evaluate(() => SettingsRenderer.openSideSheet('data'));
    await a.page.waitForSelector('#stSyncData');
    assert.match(await a.page.$eval('#stSyncStatus', el => el.textContent), /Chrome or Firefox account/);

    await a.page.evaluate(() => SessionsRenderer.open('sessions'));
    assert.equal(await a.page.$eval('#sessionsStash', el => el.textContent.trim()), 'Save and close tabs');

    assert.deepEqual([...a.errors, ...b.errors], []);
    console.log('Sync checks passed: upload, choose on a second computer, two-way changes, local wallpapers, undo, size limit, settings and Library button');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
