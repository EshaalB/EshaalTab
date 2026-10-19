const path = require("path");
const pw = require(path.join("C:/Users/User/.claude/plugins/data/uxaudit-gotalab-uxaudit/node_modules/playwright"));

const WAIT = 20000;
const mapWait = (o = {}) => {
  const w = o.waitUntil;
  const waitUntil = w === "networkidle0" || w === "networkidle2" ? "networkidle" : w === "domcontentloaded" || w === "load" ? w : w ? "load" : undefined;
  return { ...o, waitUntil, timeout: o.timeout ?? 30000 };
};
const packArgs = (fn, args) => {
  if (typeof fn !== "function" || args.length <= 1) return [fn, args[0]];
  const src = fn.toString();
  return [new Function("a", `return (${src})(...a);`), args];
};

function wrapHandle(h) {
  if (!h) return h;
  return new Proxy(h, {
    get(t, p) {
      if (p === "$") return async (sel) => wrapHandle(await t.$(sel));
      if (p === "$$") return async (sel) => (await t.$$(sel)).map(wrapHandle);
      if (p === "$eval") return (sel, fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.$eval(sel, f, arg); };
      if (p === "$$eval") return (sel, fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.$$eval(sel, f, arg); };
      if (p === "evaluate") return (fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.evaluate(f, arg); };
      if (p === "asElement") return () => wrapHandle(t.asElement());
      const v = t[p];
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
}

function wrapPage(page) {
  page.setDefaultTimeout(WAIT);
  return new Proxy(page, {
    get(t, p) {
      if (p === "setViewport") return (vp) => t.setViewportSize({ width: vp.width, height: vp.height });
      if (p === "goto") return (url, o) => t.goto(url, mapWait(o));
      if (p === "reload") return (o) => t.reload(mapWait(o));
      if (p === "waitForNavigation") return (o) => t.waitForLoadState(mapWait(o).waitUntil || "load");
      if (p === "evaluate") return (fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.evaluate(f, arg); };
      if (p === "evaluateHandle") return async (fn, ...a) => { const [f, arg] = packArgs(fn, a); return wrapHandle(await t.evaluateHandle(f, arg)); };
      if (p === "waitForFunction") return (fn, opts = {}, ...a) => { const [f, arg] = packArgs(fn, a); return t.waitForFunction(f, arg, { timeout: opts.timeout ?? WAIT, polling: opts.polling === "raf" || opts.polling === undefined ? undefined : opts.polling }); };
      if (p === "waitForSelector") return async (sel, o = {}) => wrapHandle(await t.waitForSelector(sel, { state: o.visible ? "visible" : o.hidden ? "hidden" : "attached", timeout: o.timeout ?? WAIT }));
      if (p === "waitForTimeout") return (ms) => t.waitForTimeout(ms);
      if (p === "$") return async (sel) => wrapHandle(await t.$(sel));
      if (p === "$$") return async (sel) => (await t.$$(sel)).map(wrapHandle);
      if (p === "$eval") return (sel, fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.$eval(sel, f, arg); };
      if (p === "$$eval") return (sel, fn, ...a) => { const [f, arg] = packArgs(fn, a); return t.$$eval(sel, f, arg); };
      if (p === "click") return (sel, o) => t.click(sel, o);
      if (p === "type") return (sel, text, o) => t.type(sel, text, o);
      if (p === "emulateMediaFeatures") return (features) => { const cs = (features || []).find((f) => f.name === "prefers-color-scheme"); return t.emulateMedia(cs ? { colorScheme: cs.value } : {}); };
      const v = t[p];
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
}

async function launch(opts = {}) {
  const args = opts.args || [];
  if (args.some((a) => a.startsWith("--load-extension"))) {
    const os = require("os");
    const fs = require("fs");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pptr-ext-"));
    const ctx = await pw.chromium.launchPersistentContext(dir, { channel: "chromium", headless: opts.headless !== false, args, viewport: { width: 800, height: 600 } });
    return {
      newPage: async () => wrapPage(await ctx.newPage()),
      pages: async () => ctx.pages().map(wrapPage),
      waitForTarget: async (pred, o = {}) => {
        const deadline = Date.now() + (o.timeout ?? WAIT);
        while (Date.now() < deadline) {
          for (const w of ctx.serviceWorkers()) {
            const t = { type: () => "service_worker", url: () => w.url() };
            if (pred(t)) return t;
          }
          await new Promise((r) => setTimeout(r, 100));
        }
        throw new Error("waitForTarget timed out");
      },
      close: async () => { await ctx.close().catch(() => {}); },
    };
  }
  const browser = await pw.chromium.launch({ headless: opts.headless !== false, args });
  const ctx = await browser.newContext({ viewport: opts.defaultViewport === null ? null : { width: 800, height: 600 } });
  return new Proxy(browser, {
    get(t, p) {
      if (p === "newPage") return async () => wrapPage(await ctx.newPage());
      if (p === "pages") return async () => ctx.pages().map(wrapPage);
      if (p === "close") return async () => { await ctx.close().catch(() => {}); await t.close(); };
      const v = t[p];
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
}

module.exports = { launch };
