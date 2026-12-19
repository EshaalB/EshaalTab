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
  const LOCAL_ONLY = ["wallpapers", "notesHistory", "tabStashes"];

  let remote = null;
  let local = null;
  let device = "";
  let timer = 0;
  let dirtyAt = 0;
  let lastSent = "";
  let state = { at: 0, parts: 0, size: 0, status: "" };
  const listeners = new Set();

  const on = () => StorageManager.getSettings()?.syncData === true;
  const ready = () => !!(remote && local);

  function shared(d) {
    const out = { ...d };
    LOCAL_ONLY.forEach((k) => delete out[k]);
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
      await local.set({ [STATE]: { at: state.at, parts: state.parts, size: state.size } });
    } catch {}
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

  async function push() {
    clearTimeout(timer);
    timer = 0;
    if (!ready() || !on()) return false;
    const json = JSON.stringify(shared(StorageManager.getData()));
    if (json === lastSent) {
      dirtyAt = 0;
      return true;
    }
    const packed = await pack(json);
    if (packed.length > LIMIT) {
      report("full", { size: packed.length });
      return false;
    }
    const n = Math.ceil(packed.length / CHUNK);
    const meta = { n, len: packed.length, at: Date.now(), from: await deviceId() };
    const bag = { [META]: meta };
    for (let i = 0; i < n; i++) bag[PART + i] = packed.slice(i * CHUNK, (i + 1) * CHUNK);
    try {
      await remote.set(bag);
      const stale = [];
      for (let i = n; i < Math.max(state.parts, n); i++) stale.push(PART + i);
      if (stale.length) await remote.remove(stale).catch(() => {});
      lastSent = json;
      dirtyAt = 0;
      report("ok", { at: meta.at, parts: n, size: packed.length });
      await saveState();
      return true;
    } catch (e) {
      report(/QUOTA/i.test(String(e?.message || e)) ? "full" : "error");
      return false;
    }
  }

  function queue() {
    if (!ready() || !on()) return;
    if (!dirtyAt) dirtyAt = Date.now();
    clearTimeout(timer);
    timer = setTimeout(push, WAIT);
  }

  function flush() {
    if (timer) push();
  }

  async function adopt(found) {
    await local.set({ [PREVIOUS]: { at: Date.now(), data: shared(StorageManager.getData()) } });
    const mine = StorageManager.getData();
    const next = { ...found.data };
    LOCAL_ONLY.forEach((k) => {
      if (k in mine) next[k] = mine[k];
    });
    StorageManager.adoptData(next);
    lastSent = JSON.stringify(shared(StorageManager.getData()));
    dirtyAt = 0;
    report("ok", { at: found.meta.at, parts: found.meta.n, size: found.meta.len });
    await saveState();
    await repaint();
  }

  async function repaint() {
    try {
      if (typeof repaintAll === "function") await repaintAll();
      BoardRenderer?.renderBoards?.();
      NotesRenderer?.syncFromStore?.();
      HomeRenderer?.render?.();
    } catch {}
  }

  async function pull() {
    if (!ready() || !on()) return false;
    const found = await readRemote();
    if (!found) return false;
    if (found.meta.from === (await deviceId())) return false;
    if (found.meta.at <= state.at) return false;
    if (dirtyAt && dirtyAt > found.meta.at) {
      push();
      return false;
    }
    await adopt(found);
    return true;
  }

  async function enable({ take } = {}) {
    if (!ready()) return "unavailable";
    const found = await readRemote();
    const theirs = found && found.meta.from !== (await deviceId());
    if (theirs && take === undefined) return "ask";
    const s = StorageManager.getSettings();
    s.syncData = true;
    StorageManager.saveSettings();
    if (theirs && take) {
      await adopt(found);
      return "took";
    }
    lastSent = "";
    await push();
    return state.status === "full" ? "full" : "sent";
  }

  function disable() {
    clearTimeout(timer);
    timer = 0;
    const s = StorageManager.getSettings();
    s.syncData = false;
    StorageManager.saveSettings();
    report("off");
  }

  async function undo() {
    const prev = (await local.get(PREVIOUS))[PREVIOUS];
    if (!prev?.data) return false;
    const mine = StorageManager.getData();
    const next = { ...prev.data };
    LOCAL_ONLY.forEach((k) => {
      if (k in mine) next[k] = mine[k];
    });
    StorageManager.adoptData(next);
    lastSent = "";
    await repaint();
    if (on()) await push();
    return true;
  }

  async function connect(syncArea, localArea) {
    remote = syncArea || null;
    local = localArea || null;
    if (!ready()) return;
    try {
      const saved = (await local.get(STATE))[STATE];
      if (saved) state = { ...state, ...saved, status: on() ? "ok" : "off" };
    } catch {}
    await pull().catch(() => {});
  }

  function init() {
    if (!(typeof HAS_EXT !== "undefined" && HAS_EXT && EXT.storage?.sync && typeof CompressionStream !== "undefined")) return;
    connect(EXT.storage.sync, EXT.storage.local);
    EXT.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync" || !changes[META]?.newValue) return;
      if (changes[META].newValue.from === device) return;
      if (document.visibilityState === "visible") pull().catch(() => {});
      else {
        const later = () => {
          if (document.visibilityState !== "visible") return;
          document.removeEventListener("visibilitychange", later);
          pull().catch(() => {});
        };
        document.addEventListener("visibilitychange", later);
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
    available: ready,
    state: () => ({ ...state }),
    onChange: (fn) => listeners.add(fn),
    LIMIT,
  };
})();
