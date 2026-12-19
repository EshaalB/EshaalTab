const assert = require('node:assert/strict');
const path = require('node:path');
const puppeteer = require(process.env.PUPPETEER_MODULE || 'puppeteer');
const root = path.resolve(__dirname, '..');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--no-sandbox', '--disable-background-networking', `--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  try {
    const worker = await browser.waitForTarget(t => t.type() === 'service_worker' && t.url().startsWith('chrome-extension://'), { timeout: 15000 });
    const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${origin}/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => typeof HomeGrid !== 'undefined' && !document.documentElement.classList.contains('boot-pending'));
    await page.evaluate(() => {
      const settings = StorageManager.getSettings();
      settings.welcomeSeen = true; settings.tourSeen = true;
      document.getElementById('welcomeScreen').hidden = true;
      settings.displayName = 'Name'; settings.widgets.date = true;
      settings.widgets.notesTodos = true; settings.use12h = true;
      WidgetsRenderer.applyWidgetVisibility();
      ViewController.show('home');
    });
    for (const zoom of [1, .9, 1.1]) {
      const actualZoom = await page.evaluate(async value => {
        const tab = await chrome.tabs.getCurrent();
        await chrome.tabs.setZoom(tab.id, value);
        return chrome.tabs.getZoom(tab.id);
      }, zoom);
      assert.ok(Math.abs(actualZoom - zoom) < .001, 'uses the browser tab zoom');
      await delay(250);
      for (const layout of ['topLeft', 'topRight', 'bottomLeft', 'bottomRight', 'centre']) {
        await page.evaluate(id => HomeGrid.setLayout(id, { silent: true }), layout);
        await delay(100);
        const geometry = await page.$eval('#homeView > .et-home-center', el => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, viewport: document.documentElement.clientWidth, transform: getComputedStyle(el).transform };
        });
        assert.equal(geometry.transform, 'none');
        assert.ok(Math.abs(geometry.x) < 1 && Math.abs(geometry.y) < 1 && Math.abs(geometry.width - geometry.viewport) < 1, JSON.stringify(geometry));
        for (const selector of ['#clockTime', '#greetingWidget', '#clockDate']) {
          const box = await (await page.$(selector)).boundingBox();
          assert.ok(box && box.width > 0 && box.height > 0, `${selector} renders at ${zoom}`);
        }
      }
      await page.screenshot({ path: path.join(root, `dev/home-browser-zoom-${Math.round(zoom * 100)}.png`) });
    }
    await page.type('#homeTodoInput', 'Task at 110%'); await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => NoteHTML.pendingChecklistItems(NotesManager.list().find(n => n.id === NotesManager.tasksNoteId()).text).some(t => t.text === 'Task at 110%')), true, 'Home tasks go to the Tasks list');
    assert.deepEqual(errors, []);
    console.log('Extension browser zoom checks passed: native 90%, 100%, and 110%, all five layouts, text rendering, and task entry.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
