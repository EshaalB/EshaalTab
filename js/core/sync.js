"use strict";

const DataSync = (() => {
  const META = "dsMeta";
  const PART = "ds";
  const PREVIOUS = "syncPrevious";
  const STATE = "syncState";
  const DEVICE = "syncDevice";
  const CHUNK = 7000;
  const LIMIT = 90000;
  const WAIT = 15000;
  const RETRY = 60000;
  const KEEP = 6;
  const BASES = "syncBases";
  const LOCAL_ONLY = ["wallpapers", "notesHistory", "tabStashes", "activeNoteId"];
  const CLOCK_KEYS = ["updatedAt", "addedAt", "ts"];

  let remote = null;
  let local = null;
  let device = "";
  let timer = 0;
  let state = { at: 0, parts: 0, size: 0, status: "", seen: "", v: {} };
  let chain = Promise.resolve();
  const listeners = new Set();
  const mergeListeners = new Set();

  const on = () => StorageManager.getSettings()?.syncData === true;
  const ready = () => !!(remote && local);

  function shared(d) {
    const out = JSON.parse(JSON.stringify(d));
    LOCAL_ONLY.forEach((k) => delete out[k]);
    if (Array.isArray(out.boards)) {
      const row = (b) => (Number.isFinite(b.order) ? b.order : 0);
      const col = (b) => (Number.isInteger(b.col) && b.col >= 0 ? b.col : Infinity);
      out.boards = out.boards
        .map((b, at) => ({ b, at }))
        .sort((x, y) => row(x.b) - row(y.b) || (col(x.b) === col(y.b) ? 0 : col(x.b) - col(y.b)) || x.at - y.at)
        .map(({ b }) => {
          delete b.col;
          delete b.order;
          return b;
        });
    }
    return out;
  }

  function canon(value) {
    if (Array.isArray(value)) return `[${value.map(canon).join()}]`;
    if (value && typeof value === "object")
      return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(value[k])}`).join()}}`;
    return JSON.stringify(value) ?? "undefined";
  }

  const same = (a, b) => a === b || canon(a) === canon(b);
  const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const isList = (v) => Array.isArray(v) && v.every((x) => isPlain(x) && typeof x.id === "string");
  const isFlat = (v) => Array.isArray(v) && v.every((x) => x === null || typeof x !== "object");

  function mark(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function weave(first, second) {
    const out = [...first];
    second.forEach((id, i) => {
      if (out.includes(id)) return;
      const at = i ? out.indexOf(second[i - 1]) : -1;
      out.splice(at + 1, 0, id);
    });
    return out;
  }

  function mergeList(base, mine, theirs, key, tally) {
    const index = (list) => new Map((list || []).map((x) => [x.id, x]));
    const ids = (list) => (list || []).map((x) => x.id);
    const b = index(base);
    const m = index(mine);
    const t = index(theirs);
    const moved = !base || !same(ids(mine).filter((id) => b.has(id)), ids(base).filter((id) => m.has(id)));
    const order = moved ? weave(ids(mine), ids(theirs)) : weave(ids(theirs), ids(mine));
    const out = [];
    order.forEach((id) => {
      const was = b.get(id);
      const here = m.get(id);
      const there = t.get(id);
      const next = merge(was, here, there, "", tally);
      if (next === undefined) return;
      out.push(next);
      if (key !== "noteTabs" || !here || !there) return;
      if (here.text === there.text || was?.text === here.text || was?.text === there.text) return;
      const copy = { ...there, id: `${id}-${mark(String(there.text))}` };
      delete copy.tasks;
      if (!order.includes(copy.id)) out.push(copy);
    });
    return out;
  }

  function merge(base, mine, theirs, key, tally) {
    if (same(mine, theirs)) return mine;
    if (base !== undefined && same(mine, base)) return theirs;
    if (base !== undefined && same(theirs, base)) return mine;
    if (mine === undefined) return theirs;
    if (theirs === undefined) return mine;
    if (isList(mine) && isList(theirs)) return mergeList(isList(base) ? base : undefined, mine, theirs, key, tally);
    if (isFlat(mine) && isFlat(theirs)) {
      const was = isFlat(base) ? base : [];
      return weave(mine, theirs).filter((x) => (mine.includes(x) && theirs.includes(x)) || !was.includes(x));
    }
    if (isPlain(mine) && isPlain(theirs)) {
      const out = {};
      new Set([...Object.keys(mine), ...Object.keys(theirs)]).forEach((k) => {
        const next = merge(isPlain(base) ? base[k] : undefined, mine[k], theirs[k], k, tally);
        if (next !== undefined) out[k] = next;
      });
      return out;
    }
    if (CLOCK_KEYS.includes(key) && typeof mine === "number" && typeof theirs === "number") return Math.max(mine, theirs);
    tally.clashes++;
    return mine;
  }

  function idsIn(value, out = new Set()) {
    if (Array.isArray(value)) value.forEach((x) => idsIn(x, out));
    else if (isPlain(value)) {
      if (typeof value.id === "string") out.add(value.id);
      Object.values(value).forEach((x) => idsIn(x, out));
    }
    return out;
  }

  async function pack(text) {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  async function unpack(b64) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }

  function report(status, extra = {}) {
    state = { ...state, ...extra, status };
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {}
    });
  }

  async function saveState() {
    try {
      await local.set({ [STATE]: { at: state.at, parts: state.parts, size: state.size, seen: state.seen, v: state.v } });
    } catch {}
  }

  async function loadState() {
    const saved = (await local.get(STATE))[STATE];
    if (saved) state = { ...state, ...saved, v: saved.v || {}, seen: saved.seen || "" };
  }

  function exclusive(fn) {
    const run = () => (navigator.locks ? navigator.locks.request("et-sync", fn) : fn());
    const next = chain.then(run, run);
    chain = next.catch(() => {});
    return next;
  }

  const revOf = (meta) => `${meta.from}:${meta.at}`;

  function joinVersions(a = {}, b = {}) {
    const out = { ...a };
    Object.keys(b).forEach((k) => (out[k] = Math.max(out[k] || 0, b[k])));
    return out;
  }

  async function remember(v, data) {
    const bases = (await local.get(BASES))[BASES] || [];
    bases.push({ v, text: await pack(JSON.stringify(data)) });
    await local.set({ [BASES]: bases.slice(-KEEP) });
  }

  async function commonBase(meta) {
    const bases = (await local.get(BASES))[BASES] || [];
    const v = meta.v || {};
    const hit = bases.reverse().find((b) => Object.keys(b.v).every((k) => b.v[k] <= (v[k] || 0)) && Object.keys(b.v).length);
    return hit ? JSON.parse(await unpack(hit.text)) : undefined;
  }

  async function deviceId() {
    if (device) return device;
    const bag = await local.get(DEVICE);
    device = bag[DEVICE] || (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    if (!bag[DEVICE]) await local.set({ [DEVICE]: device });
    return device;
  }

  async function readRemote() {
    const meta = (await remote.get(META))[META];
    if (!meta || !(meta.n > 0)) return null;
    const keys = Array.from({ length: meta.n }, (_, i) => PART + i);
    const bag = await remote.get(keys);
    const text = keys.map((k) => bag[k] || "").join("");
    if (text.length !== meta.len) return null;
    try {
      return { meta, data: JSON.parse(await unpack(text)) };
    } catch {
      return null;
    }
  }

  async function send(data) {
    const packed = await pack(JSON.stringify(data));
    if (packed.length > LIMIT) {
      report("full", { size: packed.length });
      return false;
    }
    const n = Math.ceil(packed.length / CHUNK);
    const from = await deviceId();
    const v = { ...state.v, [from]: (state.v[from] || 0) + 1 };
    const meta = { n, len: packed.length, at: Date.now(), from, v };
    const bag = { [META]: meta };
    for (let i = 0; i < n; i++) bag[PART + i] = packed.slice(i * CHUNK, (i + 1) * CHUNK);
    try {
      await remote.set(bag);
      const stale = [];
      for (let i = n; i < Math.max(state.parts, n); i++) stale.push(PART + i);
      if (stale.length) await remote.remove(stale).catch(() => {});
      await remember(v, data);
      report("ok", { at: meta.at, parts: n, size: packed.length, seen: revOf(meta), v });
      await saveState();
      return true;
    } catch (e) {
      const full = /QUOTA_BYTES/i.test(String(e?.message || e));
      report(full ? "full" : "error");
      if (!full) later(RETRY);
      return false;
    }
  }

  async function write(next) {
    const mine = StorageManager.getData();
    LOCAL_ONLY.forEach((k) => {
      if (k in mine) next[k] = mine[k];
    });
    (next.boards || []).forEach((b, i) => {
      b.col = 0;
      b.order = i;
    });
    StorageManager.adoptData(next);
    await repaint();
  }

  async function backUp(data) {
    const kept = (await local.get(PREVIOUS))[PREVIOUS];
    const copies = Array.isArray(kept) ? kept : [];
    copies.push({ at: Date.now(), text: await pack(JSON.stringify(data)) });
    await local.set({ [PREVIOUS]: copies.slice(-3) });
  }

  async function settle(found) {
    await remember(found.meta.v || {}, found.data);
    report("ok", { at: found.meta.at, parts: found.meta.n, size: found.meta.len, seen: revOf(found.meta), v: joinVersions(state.v, found.meta.v) });
    await saveState();
  }

  async function takeIn(found) {
    const seenBefore = found.meta.from === (await deviceId()) || (!state.seen && found.meta.at === state.at);
    const base = (await commonBase(found.meta)) ?? (!found.meta.v && seenBefore ? found.data : undefined);
    const mine = shared(StorageManager.getData());
    const tally = { clashes: 0 };
    const next = merge(base, mine, found.data, "", tally);
    const changed = !same(next, mine);
    if (changed) {
      const left = idsIn(next);
      const removed = [...idsIn(mine)].filter((id) => !left.has(id)).length;
      await backUp(mine);
      await write(JSON.parse(JSON.stringify(next)));
      if (removed || tally.clashes)
        mergeListeners.forEach((fn) => {
          try {
            fn({ removed, clashes: tally.clashes });
          } catch {}
        });
    }
    await settle(found);
    return changed;
  }

  function later(wait = WAIT) {
    if (!timer) timer = setTimeout(() => push().catch(() => {}), wait);
  }

  function busy() {
    if (StorageManager.hasExternalChange()) return true;
    if (typeof NotesRenderer === "undefined") return false;
    if (document.activeElement?.id === "notesArea" && Date.now() - NotesRenderer.lastEditAt() < 1500) return true;
    NotesRenderer.flushPending();
    return false;
  }

  function push() {
    clearTimeout(timer);
    timer = 0;
    if (!ready() || !on()) return Promise.resolve(false);
    return exclusive(async () => {
      await loadState();
      if (StorageManager.hasExternalChange()) {
        later();
        return false;
      }
      const found = await readRemote();
      if (found && revOf(found.meta) !== state.seen) {
        if (busy()) {
          later();
          return false;
        }
        await takeIn(found);
      }
      const mine = shared(StorageManager.getData());
      if (found && same(mine, found.data)) {
        report("ok");
        return true;
      }
      return send(mine);
    });
  }

  function queue() {
    if (ready() && on()) later();
  }

  function flush() {
    if (timer) push().catch(() => {});
  }

  async function repaint() {
    try {
      if (typeof repaintAll === "function") await repaintAll();
      BoardRenderer?.renderBoards?.();
      NotesRenderer?.syncFromStore?.();
      HomeRenderer?.render?.();
    } catch {}
  }

  function pull({ full = false } = {}) {
    if (!ready() || !on()) return Promise.resolve(false);
    return exclusive(async () => {
      await loadState();
      const meta = (await remote.get(META))[META];
      if (!meta) return false;
      const fresh = revOf(meta) !== state.seen;
      if (!fresh && !full) return false;
      if (busy()) {
        later();
        return false;
      }
      const found = await readRemote();
      if (!found) {
        later(RETRY);
        return false;
      }
      const changed = fresh ? await takeIn(found) : false;
      if (!same(shared(StorageManager.getData()), found.data)) later();
      return changed;
    });
  }

  function enable({ take } = {}) {
    if (!ready()) return Promise.resolve("unavailable");
    return exclusive(async () => {
      await loadState();
      const found = await readRemote();
      const theirs = found && found.meta.from !== (await deviceId());
      const known = theirs && take === undefined ? await commonBase(found.meta) : undefined;
      if (theirs && take === undefined && !known) return "ask";
      const s = StorageManager.getSettings();
      s.syncData = true;
      StorageManager.saveSettings();
      if (theirs && take) {
        await backUp(shared(StorageManager.getData()));
        await write(JSON.parse(JSON.stringify(found.data)));
        await settle(found);
        return "took";
      }
      if (found && take === undefined) await takeIn(found);
      else if (found) await settle(found);
      const ok = await send(shared(StorageManager.getData()));
      return ok ? "sent" : state.status === "full" ? "full" : "error";
    });
  }

  function disable() {
    clearTimeout(timer);
    timer = 0;
    const s = StorageManager.getSettings();
    s.syncData = false;
    StorageManager.saveSettings();
    report("off");
  }

  async function hasCopy() {
    return ready() ? !!(await remote.get(META))[META] : false;
  }

  function removeCopy() {
    if (!ready()) return Promise.resolve(false);
    return exclusive(async () => {
      await loadState();
      const meta = (await remote.get(META))[META];
      const n = Math.max(meta?.n || 0, state.parts);
      await remote.remove([META, ...Array.from({ length: n }, (_, i) => PART + i)]);
      await local.remove([STATE, BASES]);
      state = { at: 0, parts: 0, size: 0, status: "off", seen: "", v: {} };
      report("off");
      return true;
    });
  }

  async function backups() {
    if (!ready()) return 0;
    const kept = (await local.get(PREVIOUS))[PREVIOUS];
    return Array.isArray(kept) ? kept.length : kept?.data ? 1 : 0;
  }

  async function undo() {
    if (!ready()) return false;
    const done = await exclusive(async () => {
      const kept = (await local.get(PREVIOUS))[PREVIOUS];
      const copies = Array.isArray(kept) ? kept : kept?.data ? [kept] : [];
      const last = copies.pop();
      if (!last) return false;
      const data = last.data || JSON.parse(await unpack(last.text));
      await write(data);
      await local.set({ [PREVIOUS]: copies });
      return true;
    });
    if (done && on()) await push();
    return done;
  }

  async function connect(syncArea, localArea) {
    remote = syncArea || null;
    local = localArea || null;
    if (!ready()) return;
    try {
      await loadState();
      state.status = on() ? "ok" : "off";
    } catch {}
    await pull({ full: true }).catch(() => {});
  }

  function init() {
    if (!(typeof HAS_EXT !== "undefined" && HAS_EXT && EXT.storage?.sync && typeof CompressionStream !== "undefined")) return;
    connect(EXT.storage.sync, EXT.storage.local);
    EXT.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync" || !changes[META]?.newValue) return;
      if (changes[META].newValue.from === device) return;
      if (document.visibilityState === "visible") pull().catch(() => {});
      else {
        const whenVisible = () => {
          if (document.visibilityState !== "visible") return;
          document.removeEventListener("visibilitychange", whenVisible);
          pull().catch(() => {});
        };
        document.addEventListener("visibilitychange", whenVisible);
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
      else pull().catch(() => {});
    });
    window.addEventListener("pagehide", flush);
  }

  return {
    init,
    connect,
    queue,
    flush,
    push,
    pull,
    enable,
    disable,
    undo,
    backups,
    hasCopy,
    removeCopy,
    available: ready,
    state: () => ({ ...state }),
    onChange: (fn) => listeners.add(fn),
    onMerge: (fn) => mergeListeners.add(fn),
    LIMIT,
  };
})();
