"use strict";

const HomeGrid = (() => {
  const COLS = 12;
  const ROWS = 8;
  const NARROW = 480;
  const MAX_ZOOM = 1.35;
  const SNAP = 8;
  const MIN_S = 0.4;
  const MAX_S = 3;
  const MIN_W = 0.12;
  const MAX_W = 1;
  const LO = -0.25;
  const LAYOUT_VERSION = 4;
  const HI = 1.25;

  const REF_W = 1440;
  const REF_H = 810;
  let SW = REF_W;
  let SH = REF_H;
  const MIN_ZOOM = 0.3;

  const WIDE = new Set(["navSearchBar", "homePinned", "homeTodos"]);

  const ITEMS = [
    { id: "clockWidget", label: "Clock", def: [0.5, 0.26, 1] },
    { id: "greetingWidget", label: "Greeting", def: [0.5, 0.45, 1] },
    { id: "homeWeather", label: "Weather", def: [0.88, 0.08, 1] },
    { id: "homeDate", label: "Date", def: [0.12, 0.13, 1] },
    { id: "navSearchBar", label: "Search", def: [0.5, 0.57, 1] },
    { id: "homePinned", label: "Pinned links", def: [0.5, 0.72, 1] },
    { id: "homeTodos", label: "Tasks", def: [0.5, 0.87, 1] },
  ];
  const byId = (id) => ITEMS.find((i) => i.id === id);

  const EDGE = 0.035;

  const CORNER = {
    clockScale: 0.875,
    left: { clock: 0.0118, greeting: 0.0118 },
    right: { clock: 0.0081, greeting: 0.0108 },
    top: { clock: 0.0193, greeting: 0.1441 },
    bottom: { clock: 0.0815, greeting: 0.0215 },
    centreColumn: {
      top: { search: 0.4619, links: 0.5817 },
      bottom: { search: 0.4146, links: 0.5344 },
    },
    searchWidth: 0.4957,
    flow: {
      top: { start: 15.6, gap: 16.8, column: 0.5219 },
      bottom: { start: 17.5, gap: 17.5, column: 0.4755 },
      columnGap: 19.75,
    },
  };

  function cornerPreset(corner, label, hint) {
    const v = corner[0] === "t" ? "top" : "bottom";
    const h = corner[1] === "l" ? "left" : "right";
    const px = h[0];
    const py = v[0];
    const across = h === "left" ? "r" : "l";
    const col = CORNER.centreColumn[v];
    return {
      label,
      hint,
      corner,
      aligns: { clockWidget: h, greetingWidget: h, homeDate: h, homeWeather: h },
      pins: {
        clockWidget: [px, py],
        greetingWidget: [px, py],
        homeWeather: [px, py],
        homeDate: [px, py],
      },
      flow: {
        edge: v,
        start: CORNER.flow[v].start,
        gap: CORNER.flow[v].gap,
        column: { centre: CORNER.flow[v].column, gap: CORNER.flow.columnGap },
      },
      spots: {
        clockWidget: [CORNER[h].clock, CORNER[v].clock, CORNER.clockScale],
        greetingWidget: [CORNER[h].greeting, CORNER[v].greeting, 1],
        homeWeather: [CORNER[h].greeting, CORNER[v].greeting, 1],
        homeDate: [CORNER[h].greeting, CORNER[v].greeting, 1],
        navSearchBar: [0.5, col.search, 1, CORNER.searchWidth],
        homePinned: [0.5, col.links, 1],
        homeTodos: [0.5, col.links + 0.14, 1],
      },
    };
  }

  const LAYOUTS = {
    centre: {
      label: "Centre",
      hint: "The original centred stack",
      spots: {
      },
      stack: {
        order: ["homeDate", "homeWeather", "clockWidget", "greetingWidget", "navSearchBar", "homePinned", "homeTodos"],
        centre: 0.4556,
        width: { navSearchBar: 0.4963 },
      },
    },

    topLeft: cornerPreset("tl", "Top left", "Clock in the top-left corner, the rest centred"),
    topRight: cornerPreset("tr", "Top right", "Clock in the top-right corner, the rest centred"),
    bottomLeft: cornerPreset("bl", "Bottom left", "Clock in the bottom-left corner, the rest centred"),
    bottomRight: cornerPreset("br", "Bottom right", "Clock in the bottom-right corner, the rest centred"),
  };

  const ALIGNS = ["left", "center", "right"];

  const S = () => StorageManager.getSettings();
  const stage = () => document.querySelector("#homeView > .et-home-center");
  const view = () => document.getElementById("homeView");
  const save = () => StorageManager.saveSettings();

  let editing = false;
  let selected = "";
  let picked = new Set();
  let drag = null;
  let band = null;
  let zoomNow = 1;
  let undoStack = [];
  let redoStack = [];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

  function store() {
    const s = S();
    if (!s.homeGrid || typeof s.homeGrid !== "object") s.homeGrid = {};
    if (!s.homeGrid.spots || typeof s.homeGrid.spots !== "object")
      s.homeGrid.spots = {};
    return s.homeGrid;
  }

  function pinStore() {
    const g = store();
    if (!g.pins || typeof g.pins !== "object") g.pins = {};
    return g.pins;
  }

  function pinOf(id) {
    const p = pinStore()[id];
    if (!Array.isArray(p)) return ["", ""];
    return [p[0] === "l" || p[0] === "r" ? p[0] : "", p[1] === "t" || p[1] === "b" ? p[1] : ""];
  }

  function alignStore() {
    const s = S();
    if (!s.homeAlign || typeof s.homeAlign !== "object") s.homeAlign = {};
    return s.homeAlign;
  }

  const TEXT = new Set(["clockWidget", "greetingWidget", "homeDate", "homeWeather"]);
  const textAnchor = (id) =>
    TEXT.has(id) ? { left: 0, center: 0.5, right: 1 }[alignOf(id)] : 0.5;

  function anchorFor(id) {
    const [px] = pinOf(id);
    return px === "l" ? 0 : px === "r" ? 1 : textAnchor(id);
  }

  const alignOf = (id) =>
    id !== "navSearchBar" && ALIGNS.includes(alignStore()[id]) ? alignStore()[id] : "center";

  function setAlign(id, value) {
    if (!ALIGNS.includes(value)) return;
    mark();
    alignStore()[id] = value;
    save();
    apply();
  }

  function spotOf(id) {
    const item = byId(id);
    if (!item) return null;
    const d = item.def;
    const raw = store().spots[id];
    if (!Array.isArray(raw) || raw.length < 3)
      return { x: d[0], y: d[1], s: d[2], w: d[3] ?? null };
    const x = num(raw[0]);
    const y = num(raw[1]);
    const s = num(raw[2]);
    const w = num(raw[3]);
    return {
      x: x === null ? d[0] : clamp(x, LO, HI),
      y: y === null ? d[1] : clamp(y, LO, HI),
      s: s === null ? d[2] : clamp(s, MIN_S, MAX_S),
      w: w === null ? d[3] ?? null : clamp(w, MIN_W, MAX_W),
    };
  }

  const setSpot = (id, sp) => {
    const out = [
      Math.round(sp.x * 10000) / 10000,
      Math.round(sp.y * 10000) / 10000,
      Math.round(sp.s * 1000) / 1000,
    ];
    if (WIDE.has(id) && sp.w) out.push(Math.round(sp.w * 1000) / 1000);
    store().spots[id] = out;
  };

  function liveItems() {
    return ITEMS.filter((i) => {
      const el = document.getElementById(i.id);
      return el && getComputedStyle(el).display !== "none";
    });
  }

  const snapshot = () => ({
    spots: JSON.parse(JSON.stringify(store().spots || {})),
    pins: JSON.parse(JSON.stringify(pinStore())),
    align: JSON.parse(JSON.stringify(alignStore() || {})),
    layout: S().homeLayout || "",
  });

  function mark() {
    undoStack.push(snapshot());
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
  }

  function restore(step) {
    store().spots = JSON.parse(JSON.stringify(step.spots));
    store().pins = JSON.parse(JSON.stringify(step.pins || {}));
    S().homeAlign = JSON.parse(JSON.stringify(step.align));
    S().homeLayout = step.layout || "";
    save();
    apply();
    window.ControlDock?.refresh();
  }

  function undo() {
    if (!undoStack.length) return false;
    redoStack.push(snapshot());
    restore(undoStack.pop());
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    undoStack.push(snapshot());
    restore(redoStack.pop());
    return true;
  }

  let vpCache = null;
  window.addEventListener("resize", () => (vpCache = null), { passive: true });
  function viewport() {
    if (vpCache && vpCache.w && vpCache.h) return vpCache;
    const de = document.documentElement;
    vpCache = {
      w: de.clientWidth || window.innerWidth || 0,
      h: de.clientHeight || window.innerHeight || 0,
    };
    return vpCache;
  }

  function canvasZoom() {
    const { w, h } = viewport();
    if (!(w > 0) || !(h > 0)) return zoomNow;
    return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, w / REF_W, h / REF_H));
  }

  function isCompact() {
    const { w, h } = viewport();
    if (!(w > 0) || !(h > 0)) return document.documentElement.classList.contains("home-compact");
    return w < NARROW;
  }

  let zoomQueued = 0;
  function queueZoom() {
    if (zoomQueued) return;
    zoomQueued = requestAnimationFrame(() => {
      zoomQueued = 0;
      if (!document.body.classList.contains("view-home")) return;
      if (LAYOUTS[S().homeLayout]?.flow && !drag) apply();
      else applyZoom();
    });
  }

  let zoomOnlyQueued = 0;
  let zoomed = false;
  function queueZoomOnly() {
    if (zoomOnlyQueued) return;
    zoomOnlyQueued = requestAnimationFrame(() => {
      zoomOnlyQueued = 0;
      if (document.body.classList.contains("view-home")) applyZoom();
    });
  }

  function applyZoom() {
    zoomed = true;
    const root = stage();
    if (!root) return;
    const compact = isCompact();
    document.documentElement.classList.toggle("home-compact", compact);
    zoomNow = Math.round(canvasZoom() * 10000) / 10000;
    root.style.setProperty("--stage-zoom", String(zoomNow));
    {
      const { w: vw0, h: vh0 } = viewport();
      SW = vw0 > 0 ? Math.round((vw0 / zoomNow) * 10) / 10 : REF_W;
      SH = vh0 > 0 ? Math.round((vh0 / zoomNow) * 10) / 10 : REF_H;
    }
    root.style.setProperty("--ref-w", `${SW}px`);
    root.style.setProperty("--ref-h", `${SH}px`);

    const host = view();
    const { w, h } = viewport();
    const b = host?.getBoundingClientRect();
    if (b && b.width && b.height && w && h) {
      root.style.setProperty("--stage-x", `${-b.left / zoomNow}px`);
      root.style.setProperty("--stage-y", `${-b.top / zoomNow}px`);
      const dx = w / 2 - (b.left + b.width / 2);
      const dy = h / 2 - (b.top + b.height / 2);
      root.style.setProperty("--stage-dx", `${Math.round(dx * 10) / 10}px`);
      root.style.setProperty("--stage-dy", `${Math.round(dy * 10) / 10}px`);
    }
    if (w && h) {
      const halfW = w / (2 * zoomNow);
      const halfH = h / (2 * zoomNow);
      const px = (v) => `${Math.round(v * 10) / 10}px`;
      root.style.setProperty("--edge-l", px(SW / 2 - halfW));
      root.style.setProperty("--edge-r", px(SW / 2 + halfW));
      root.style.setProperty("--edge-t", px(SH / 2 - halfH));
      root.style.setProperty("--edge-b", px(SH / 2 + halfH));
    }
    guardTop();
  }

  const TOP_CLEARANCE = 8;

  function guardTop() {
    const root = stage();
    const bar = document.querySelector(".et-topbar");
    if (!root || drag) return;
    const sr = root.getBoundingClientRect();
    if (!sr.height) return;
    const vh = window.innerHeight;
    const parts = bar
      ? [...bar.children]
          .map((c) => c.getBoundingClientRect())
          .filter((r) => r.width && r.height && r.top < vh / 2)
      : [];
    const safeFor = (el) => {
      const r = el.getBoundingClientRect();
      const over = parts.filter((p) => p.left < r.right && r.left < p.right);
      if (!over.length) return -Infinity;
      return (Math.max(...over.map((p) => p.bottom)) + TOP_CLEARANCE - sr.top) / zoomNow;
    };

    const items = [];
    ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.removeProperty("--w-push");
      el.style.removeProperty("--w-shift");
      if (getComputedStyle(el).display === "none") return;
      const box = canvasRect(el);
      if (!box.height) return;
      items.push({
        el,
        left: box.left,
        right: box.left + box.width,
        push: Math.max(0, safeFor(el) - box.top),
        id,
      });
    });

    const { w: vw } = viewport();
    if (vw && !document.documentElement.classList.contains("home-compact")) {
      const lo = SW / 2 - vw / (2 * zoomNow) + 8 / zoomNow;
      const hi = SW / 2 + vw / (2 * zoomNow) - 8 / zoomNow;
      items.forEach((it) => {
        if (it.right - it.left > hi - lo) return;
        const shift = it.left < lo ? lo - it.left : it.right > hi ? hi - it.right : 0;
        if (Math.abs(shift) > 0.5) it.el.style.setProperty("--w-shift", `${Math.round(shift)}px`);
      });
    }

    if (root.classList.contains("is-stack")) {
      const inFlow = (it) => getComputedStyle(it.el).position !== "absolute";
      const flow = items.filter(inFlow);
      const lift = Math.max(0, ...flow.map((it) => it.push));
      items.forEach((it) => {
        const push = inFlow(it) ? lift : it.push;
        if (push > 0.5) it.el.style.setProperty("--w-push", `${Math.ceil(push)}px`);
      });
      return;
    }

    items.forEach((it) => {
      if (it.push > 0.5) it.el.style.setProperty("--w-push", `${Math.ceil(it.push)}px`);
    });
  }

  const pushOf = (el) =>
    (parseFloat(el?.style.getPropertyValue("--w-push")) || 0) / SH;

  function toCanvas(clientX, clientY) {
    const b = stage().getBoundingClientRect();
    return { x: (clientX - b.left) / zoomNow, y: (clientY - b.top) / zoomNow };
  }

  function glideFrom(before) {
    const dur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-spring")) || 0;
    if (!dur) return;
    const ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-spring").trim();
    before.forEach((was, gid) => {
      const el = document.getElementById(gid);
      if (!el || !was) return;
      const now = el.getBoundingClientRect();
      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: dur, easing: ease || "ease-out" }).finished.then(() => guardTop(), () => {});
    });
  }

  function anchorNearest(id) {
    const el = document.getElementById(id);
    if (!el || !el.getClientRects().length) return;
    const r = canvasRect(el);
    const l = edgeVar("--edge-l", 0), rr = edgeVar("--edge-r", SW);
    const t = edgeVar("--edge-t", 0), b = edgeVar("--edge-b", SH);
    const cx = (r.left + r.width / 2 - l) / Math.max(1, rr - l);
    const cy = (r.top + r.height / 2 - t) / Math.max(1, b - t);
    const px = cx < 0.34 ? "l" : cx > 0.66 ? "r" : "";
    let py = cy < 0.34 ? "t" : cy > 0.66 ? "b" : "";
    if (id === "homeTodos" && py !== "b") py = "t";
    if (px || py) pinStore()[id] = [px, py];
    else delete pinStore()[id];
    setSpot(id, spotFromRect(id, r, spotOf(id)));
    place(el, spotOf(id));
  }

  function canvasRect(el) {
    const b = el.getBoundingClientRect();
    const s = stage().getBoundingClientRect();
    return {
      left: (b.left - s.left) / zoomNow,
      top: (b.top - s.top) / zoomNow,
      width: b.width / zoomNow,
      height: b.height / zoomNow,
    };
  }

  function placeAt(id, rect) {
    const root = stage();
    if (!root || !byId(id) || !rect?.width) return;
    const s = root.getBoundingClientRect();
    const left = (rect.left - s.left) / zoomNow;
    const top = (rect.top - s.top) / zoomNow;
    const width = rect.width / zoomNow;
    const height = rect.height / zoomNow;
    delete pinStore()[id];
    setSpot(id, {
      ...spotOf(id),
      x: clamp((left + width * textAnchor(id)) / SW, LO, HI),
      y: clamp((top + height / 2) / SH, LO, HI),
    });
    save();
    apply();
  }

  function nudgeSpot(id, dx, dy) {
    const [px, py] = pinOf(id);
    const sp = spotOf(id);
    sp.x = px === "l" ? sp.x + dx / REF_W : px === "r" ? sp.x - dx / REF_W : sp.x + dx / SW;
    sp.y = py === "t" ? sp.y + dy / REF_H : py === "b" ? sp.y - dy / REF_H : sp.y + dy / SH;
    setSpot(id, sp);
  }

  function tidy(anchorId = "") {
    if (stage()?.classList.contains("is-stack") || LAYOUTS[S().homeLayout]?.stack) return false;
    const gap = 12;
    const bounds = { l: 12, t: 64, r: window.innerWidth - 12, b: window.innerHeight - 12 };
    const items = ITEMS.map(({ id }) => document.getElementById(id))
      .filter((el) => el && getComputedStyle(el).display !== "none")
      .map((el) => ({ id: el.id, r: el.getBoundingClientRect(), dx: 0, dy: 0 }))
      .filter((it) => it.r.width && it.r.height);
    if (items.length < 2) return false;
    const box = (it) => ({ l: it.r.left + it.dx, t: it.r.top + it.dy, r: it.r.right + it.dx, b: it.r.bottom + it.dy });
    const sep = (a, b) => Math.max(a.l - b.r, b.l - a.r, a.t - b.b, b.t - a.b);
    const first = items.map((it) => ({ l: it.r.left, t: it.r.top, r: it.r.right, b: it.r.bottom }));
    const gaps = first.map((a) => first.map((b) => Math.max(gap, Math.min(40, sep(a, b)))));
    const overlap = (a, b, g) => {
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l) + g;
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t) + g;
      if (w <= 0 || h <= 0) return 0;
      return w * h + 40 * Math.min(w, h, a.r - b.l + g, b.r - a.l + g, a.b - b.t + g, b.b - a.t + g);
    };
    const outside = (a) =>
      (Math.max(0, bounds.l - a.l) + Math.max(0, a.r - bounds.r)) * (a.b - a.t) +
      (Math.max(0, bounds.t - a.t) + Math.max(0, a.b - bounds.b)) * (a.r - a.l);
    const cost = () => {
      let c = 0;
      const boxes = items.map(box);
      for (let i = 0; i < items.length; i++) {
        c += outside(boxes[i]) * 4;
        c += (items[i].dx ** 2 + items[i].dy ** 2) * (items[i].id === anchorId ? 2 : 0.15);
        for (let j = i + 1; j < items.length; j++) c += overlap(boxes[i], boxes[j], gaps[i][j]) * 6;
      }
      return c;
    };
    let best = cost();
    const start = best;
    const all = { all: true };
    for (let step = 32; step >= 1; step /= 2) {
      let improved = true;
      for (let round = 0; improved && round < 60; round++) {
        improved = false;
        for (const it of [...items, all]) {
          if (it === all) {
            for (const my of [step, -step]) {
              items.forEach((x) => (x.dy += my));
              const c = cost();
              if (c < best - 0.5) {
                best = c;
                improved = true;
              } else items.forEach((x) => (x.dy -= my));
            }
            continue;
          }
          for (const [mx, my] of [[0, step], [0, -step], [step, 0], [-step, 0]]) {
            it.dx += mx;
            it.dy += my;
            const c = cost();
            if (c < best - 0.5) {
              best = c;
              improved = true;
            } else {
              it.dx -= mx;
              it.dy -= my;
            }
          }
        }
      }
    }
    if (best >= start - 0.5) return false;
    items.forEach((it) => {
      if (it.dx || it.dy) nudgeSpot(it.id, it.dx / zoomNow, it.dy / zoomNow);
    });
    save();
    apply();
    return true;
  }

  function tidyLayout() {
    const stacked = stage()?.classList.contains("is-stack");
    if (stacked) return false;
    mark();
    const moved = tidy();
    if (!moved) undoStack.pop();
    return moved;
  }

  function keepTop(id, before) {
    const el = document.getElementById(id);
    if (!el || !before?.height || stage()?.classList.contains("is-stack") || LAYOUTS[S().homeLayout]?.stack) return;
    const after = el.getBoundingClientRect();
    nudgeSpot(id, 0, (before.top - after.top) / zoomNow);
    apply();
    const r = el.getBoundingClientRect();
    ITEMS.forEach(({ id: other }) => {
      const o = document.getElementById(other);
      if (!o || o === el || getComputedStyle(o).display === "none") return;
      const q = o.getBoundingClientRect();
      if (!q.height || q.top < before.bottom - 2 || q.left >= r.right || r.left >= q.right) return;
      if (q.top < r.bottom + 12) nudgeSpot(other, 0, (r.bottom + 12 - q.top) / zoomNow);
    });
    apply();
    tidy(id);
    save();
  }

  function apply() {
    const root = stage();
    if (!root) return;

    root.classList.add("et-grid-stage");
    view()?.classList.add("et-grid-on");
    const stacked = stackPreset();
    root.classList.toggle("is-stack", !!stacked);
    const live = LAYOUTS[S().homeLayout];
    if (live?.flow) layFlow(live);
    if (stacked) {
      const col = stacked.stack.width?.navSearchBar;
      if (col) root.style.setProperty("--stack-col", `${Math.round(col * REF_W)}px`);
    }
    const corner = live?.corner || "";
    ["tl", "tr", "bl", "br"].forEach((c) =>
      document.body.classList.toggle(`home-corner-${c}`, c === corner),
    );
    if (stacked) {
      const lift = Math.max(0, (0.5 - stacked.stack.centre) * 2 * SH);
      root.style.setProperty("--stack-lift", `${Math.round(lift * 10) / 10}px`);
    }
    const onHome = document.body.classList.contains("view-home");
    const now = onHome && !zoomed;
    if (now) applyZoom();
    else if (onHome) queueZoomOnly();

    const wrap = document.getElementById("homeWidgets");
    if (wrap) wrap.hidden = true;

    ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.parentElement !== root) root.appendChild(el);
      el.classList.add("et-grid-item");
      el.dataset.gridItem = id;
      el.dataset.align = alignOf(id);
      el.style.removeProperty("align-items");
      el.style.removeProperty("text-align");
      place(el, spotOf(id));
    });

    paintChrome();
    if (now) guardTop();
  }

  function place(el, sp) {
    el.style.setProperty("--w-rotation", `${clamp(Number(S().homeRotation?.[el.id]) || 0, -180, 180)}deg`);
    el.style.opacity = String(clamp(Number(S().widgetOpacity?.[el.id] ?? 100), 0, 100) / 100);
    const [px, py] = pinOf(el.id);
    el.style.left =
      px === "l"
        ? `calc(var(--edge-l, 0px) + ${sp.x * REF_W}px)`
        : px === "r"
          ? `calc(var(--edge-r, ${SW}px) - ${sp.x * REF_W}px)`
          : `${sp.x * 100}%`;
    el.style.top =
      py === "t"
        ? `calc(var(--edge-t, 0px) + ${sp.y * REF_H}px)`
        : py === "b"
          ? `calc(var(--edge-b, ${SH}px) - ${sp.y * REF_H}px)`
          : `${sp.y * 100}%`;
    if (py) el.style.setProperty("--w-vanchor", py === "b" ? "1" : "0");
    else el.style.removeProperty("--w-vanchor");
    el.style.setProperty("--w-scale", String(sp.s));
    el.style.setProperty("--w-anchor", String(anchorFor(el.id)));
    if (WIDE.has(el.id) && sp.w) {
      el.style.setProperty("--w-width", `${Math.round(sp.w * REF_W)}px`);
      el.style.setProperty("--w-frac", String(sp.w));
    } else {
      el.style.removeProperty("--w-width");
      el.style.removeProperty("--w-frac");
    }
  }

  const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

  function paintChrome() {
    ITEMS.forEach(({ id, label }) => {
      const el = document.getElementById(id);
      if (!el) return;
      let chrome = el.querySelector(":scope > .et-grid-chrome");
      if (!editing) {
        chrome?.remove();
        el.classList.remove("is-selected", "is-dragging");
        el.removeAttribute("tabindex");
        el.removeAttribute("role");
        el.removeAttribute("aria-label");
        return;
      }
      if (!chrome) {
        chrome = document.createElement("div");
        chrome.className = "et-grid-chrome";
        setSafeHTML(
          chrome,
          HANDLES.map(
            (h) =>
              `<span class="et-grid-handle et-grid-${h}" data-resize="${h}" aria-hidden="true"></span>`,
          ).join(""),
        );
        el.appendChild(chrome);
      }
      el.tabIndex = 0;
      el.setAttribute("role", "application");
      el.setAttribute(
        "aria-label",
        `${label}. Drag to move, corners resize. Arrow keys nudge, shift and arrows resize.`,
      );
      el.classList.toggle("is-selected", selected === id || picked.has(id));
      el.classList.toggle("is-lead", selected === id);
    });
    paintGroupBox();
  }

  function columnField(show) {
    const root = stage();
    let field = root?.querySelector(":scope > .et-grid-columns");
    if (!show || !root) {
      field?.remove();
      return;
    }
    if (!field) {
      field = document.createElement("div");
      field.id = "gridColumns";
      field.className = "et-grid-columns";
      field.setAttribute("aria-hidden", "true");
      field.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
      field.style.setProperty("--grid-rows", String(ROWS));
      setSafeHTML(
        field,
        "<i></i>".repeat(COLS) + '<u class="et-grid-rowline"></u>'.repeat(ROWS),
      );
      root.prepend(field);
    }
  }

  function guides(lines) {
    const root = stage();
    let layer = root?.querySelector(":scope > .et-grid-guides");
    if (!lines || !lines.length || !root) {
      layer?.remove();
      return;
    }
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "gridGuides";
      layer.className = "et-grid-guides";
      layer.setAttribute("aria-hidden", "true");
      root.appendChild(layer);
    }
    setSafeHTML(
      layer,
      lines
        .map((l) =>
          l.x !== undefined
            ? `<i class="et-grid-guide is-v" style="left:${l.x}px"></i>`
            : `<i class="et-grid-guide is-h" style="top:${l.y}px"></i>`,
        )
        .join(""),
    );
  }

  function marquee(rect) {
    const root = stage();
    let box = root?.querySelector(":scope > .et-grid-marquee");
    if (!rect || !root) {
      box?.remove();
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "gridBand";
      box.className = "et-grid-marquee";
      box.setAttribute("aria-hidden", "true");
      root.appendChild(box);
    }
    box.style.left = `${rect.left}px`;
    box.style.top = `${rect.top}px`;
    box.style.width = `${rect.right - rect.left}px`;
    box.style.height = `${rect.bottom - rect.top}px`;
  }

  const hits = (rect, el) => {
    const b = canvasRect(el);
    return (
      b.left < rect.right &&
      rect.left < b.left + b.width &&
      b.top < rect.bottom &&
      rect.top < b.top + b.height
    );
  };

  const PIN_FLOWS = [
    { cols: 0, label: "Rows", dots: [3, 2] },
    { cols: 1, label: "One column", dots: [1, 4] },
  ];

  function dotGlyph(shape) {
    const [c, r] = shape.dots;
    return `<i class="et-rail-dots" style="--dot-cols:${c}">${"<b></b>".repeat(c * r)}</i>`;
  }

  function optionsRail(show) {
    let rail = document.getElementById("gridRail");
    const owner =
      show && selected === "homePinned" && picked.size < 2
        ? document.getElementById("homePinned")
        : null;
    if (!owner) {
      rail?.remove();
      return;
    }
    if (!rail) {
      rail = document.createElement("div");
      rail.id = "gridRail";
      rail.className = "et-grid-rail";
      rail.setAttribute("role", "radiogroup");
      rail.setAttribute("aria-label", "How pinned links flow");
      rail.addEventListener("pointerdown", (e) => e.stopPropagation());
      rail.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-cols]");
        if (!btn) return;
        e.stopPropagation();
        S().pinsColumns = Number(btn.dataset.cols) === 1 ? 1 : 0;
        save();
        HomeRenderer.render();
        WidgetsRenderer.applyWidgetVisibility();
        apply();
        optionsRail(true);
        window.ControlDock?.refresh();
      });
      document.body.appendChild(rail);
    }
    const cur = Number(S().pinsColumns) === 1 ? 1 : 0;
    setSafeHTML(
      rail,
      PIN_FLOWS.map(
        (shape) =>
          `<button type="button" class="et-rail-btn${shape.cols === cur ? " is-on" : ""}" role="radio" aria-checked="${shape.cols === cur}" data-cols="${shape.cols}" title="${escapeHtml(shape.label)}" aria-label="${escapeHtml(shape.label)}">${dotGlyph(shape)}</button>`,
      ).join(""),
    );
    const b = owner.getBoundingClientRect();
    const left = Math.min(window.innerWidth - 66, b.right + 16);
    const top = Math.max(
      10,
      Math.min(
        window.innerHeight - rail.offsetHeight - 10,
        b.top + b.height / 2 - rail.offsetHeight / 2,
      ),
    );
    rail.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  function setEditing(on) {
    const blocked =
      !document.getElementById("welcomeScreen")?.hidden ||
      !document.body.classList.contains("view-home");
    const want = !!on && !S().layoutLocked && !blocked;
    if (want === editing) {
      if (!want) cancelDrag();
      return;
    }
    cancelDrag();
    editing = want;
    try {
      if (editing) sessionStorage.setItem("et-arranging", "1");
    } catch {}
    view()?.classList.toggle("is-arranging", editing);
    document.body.classList.toggle("grid-arranging", editing);
    if (!editing) {
      selected = "";
      picked = new Set();
      band = null;
      undoStack = [];
      redoStack = [];
      marquee(null);
      guides(null);
      stage()?.classList.remove("has-drag");
    } else {
      selected = selected || liveItems()[0]?.id || "";
      picked = new Set(selected ? [selected] : []);
    }
    paintChrome();
    columnField(editing);
    optionsRail(editing);
  }

  const inkCtx = document.createElement("canvas").getContext("2d");

  const shown = (el) =>
    !!el &&
    getComputedStyle(el).display !== "none" &&
    !el.closest(".is-off") &&
    el.getBoundingClientRect().height > 0;

  const isShown = (el) =>
    !!el && getComputedStyle(el).display !== "none" && el.offsetHeight > 0;

  function layFlow(preset) {
    const f = preset?.flow;
    if (!f) return;
    const heightOf = (id) =>
      document.getElementById(id).offsetHeight * (spotOf(id)?.s ?? 1);

    const group =
      f.edge === "top"
        ? ["homeDate", "homeWeather", "clockWidget", "greetingWidget"]
        : ["greetingWidget", "clockWidget", "homeWeather", "homeDate"];
    let off = f.start;
    group.forEach((id) => {
      if (!isShown(document.getElementById(id))) return;
      setSpot(id, { ...spotOf(id), y: off / REF_H });
      off += heightOf(id) + f.gap;
    });

    const col = ["navSearchBar", "homePinned", "homeTodos"].filter((id) =>
      isShown(document.getElementById(id)),
    );
    if (!col.length) return;
    const hs = col.map(heightOf);
    const TODO_CAP = 120;
    const total = col.reduce((a, id, i) => a + (id === "homeTodos" ? Math.min(hs[i], TODO_CAP) : hs[i]), 0) + f.column.gap * (col.length - 1);
    let y = f.column.centre * SH - total / 2;
    col.forEach((id, i) => {
      setSpot(id, { ...spotOf(id), y: (y + hs[i] / 2) / SH });
      y += hs[i] + f.column.gap;
    });
  }

  const stackPreset = () => {
    const p = LAYOUTS[S().homeLayout];
    return p && p.stack ? p : null;
  };

  function contentSpan(id) {
    const el = document.getElementById(id);
    const sr = stage().getBoundingClientRect();
    let rects = [];
    if (id === "clockWidget") {
      rects = ["#clockMeta", "#clockTime"]
        .map((q) => el.querySelector(q))
        .filter((n) => n && getComputedStyle(n).display !== "none")
        .map((n) => n.getBoundingClientRect());
    } else if (id === "greetingWidget") {
      const text = el.querySelector("#clockGreeting") || el;
      const range = document.createRange();
      range.selectNodeContents(text);
      rects = [range.getBoundingClientRect()];
    }
    rects = rects.filter((b) => b.width > 0);
    if (!rects.length) return null;
    return {
      left: (Math.min(...rects.map((b) => b.left)) - sr.left) / zoomNow,
      right: (Math.max(...rects.map((b) => b.right)) - sr.left) / zoomNow,
    };
  }

  function freezeStack() {
    const root = stage();
    if (!root) return false;
    const stacked = root.classList.contains("is-stack");
    const pinned = Object.keys(pinStore());
    if (!stacked && !pinned.length) return false;

    const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    const seen = new Map();
    ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el || getComputedStyle(el).display === "none") return;
      const r = canvasRect(el);
      if (!r.height) return;
      const ink = stacked ? contentSpan(id) : null;
      const c = centre(r);
      if (ink) c.x = (ink.left + ink.right) / 2;
      seen.set(id, c);
    });
    pinned.forEach((id) => {
      if (seen.has(id)) return;
      const [px, py] = pinOf(id);
      const sp = spotOf(id);
      const x = px === "l" ? edgeVar("--edge-l", 0) + sp.x * REF_W
        : px === "r" ? edgeVar("--edge-r", SW) - sp.x * REF_W : sp.x * SW;
      const y = py === "t" ? edgeVar("--edge-t", 0) + sp.y * REF_H
        : py === "b" ? edgeVar("--edge-b", SH) - sp.y * REF_H : sp.y * SH;
      setSpot(id, { ...sp, x: clamp(x / SW, LO, HI), y: clamp(y / SH, LO, HI) });
    });

    store().pins = {};
    S().homeLayout = "";
    root.classList.remove("is-stack");
    seen.forEach((c, id) => {
      const el = document.getElementById(id);
      el?.style.removeProperty("--w-push");
      el?.style.removeProperty("--w-shift");
      setSpot(id, { ...spotOf(id), x: clamp(c.x / SW, LO, HI), y: clamp(c.y / SH, LO, HI) });
    });
    apply();
    seen.forEach((c, id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.removeProperty("--w-push");
      el.style.removeProperty("--w-shift");
      const r = canvasRect(el);
      const now = centre(r);
      const fix = { ...r, left: r.left + (c.x - now.x), top: r.top + (c.y - now.y) };
      const sp = spotFromRect(id, fix, spotOf(id));
      setSpot(id, sp);
      place(el, sp);
    });
    return true;
  }

  function reflow() {
    if (drag || !document.body.classList.contains("view-home")) return;
    if (LAYOUTS[S().homeLayout]?.flow) apply();
    else guardTop();
  }

  function setLayout(name, { silent = false } = {}) {
    const preset = LAYOUTS[name];
    if (!preset) return;
    if (!silent) mark();
    S().homeLayout = name;
    store().pins = JSON.parse(JSON.stringify(preset.pins || {}));
    Object.entries(preset.spots).forEach(([id, v]) =>
      setSpot(id, { x: v[0], y: v[1], s: v[2], w: v[3] ?? null }),
    );
    const al = alignStore();
    ITEMS.forEach(({ id }) => {
      const want = preset.aligns?.[id];
      al[id] = ALIGNS.includes(want) ? want : "center";
    });
    if (preset.stack) {
      Object.entries(STACK_PREVIEW).forEach(([id, v]) =>
        setSpot(id, { x: v[0], y: v[1], s: v[2], w: preset.stack.width?.[id] ?? v[3] ?? null }),
      );
      if (!preset.spots.homeTodos) setSpot("homeTodos", { x: 0.5, y: 0.72, s: 1 });
    }
    save();
    apply();
    optionsRail(editing);
  }

  const STACK_PREVIEW = {
    clockWidget: [0.5, 0.315, 1],
    greetingWidget: [0.5, 0.413, 1],
    navSearchBar: [0.5, 0.497, 1, 0.4963],
    homePinned: [0.5, 0.608, 1],
  };

  function previewSpots(l) {
    const spots = l.stack ? { ...STACK_PREVIEW, ...l.spots } : { ...l.spots };
    Object.entries(l.pins || {}).forEach(([id, [px, py]]) => {
      const v = spots[id];
      if (!v) return;
      const [, sh] = shapeOf(id);
      const h = sh * (v[2] || 1);
      const x = px === "r" ? 1 - v[0] : v[0];
      const y = py === "b" ? 1 - v[1] - h / 2 : py === "t" ? v[1] + h / 2 : v[1];
      spots[id] = [x, y, v[2], v[3]];
    });
    return spots;
  }

  const layoutList = () =>
    Object.entries(LAYOUTS).map(([id, l]) => ({
      id,
      label: l.label,
      hint: l.hint,
      spots: previewSpots(l),
      aligns: l.aligns || {},
      pins: l.pins || {},
    }));

  const SHAPES = {
    clockWidget: [0.3, 0.17],
    greetingWidget: [0.22, 0.06],
    homeWeather: [0.1, 0.05],
    homeDate: [0.14, 0.05],
    navSearchBar: [0.42, 0.07],
    homePinned: [0.34, 0.08],
    homeTodos: [0.26, 0.08],
  };
  const shapeOf = (id) => SHAPES[id] || [0.2, 0.07];
  const anchorOf = (id, pins) => {
    const px = pins?.[id]?.[0];
    return px === "l" ? 0 : px === "r" ? 1 : 0.5;
  };

  const groupIds = () =>
    picked.size > 1 && picked.has(selected) ? [...picked] : [selected];

  const metrics = () => ({
    w: SW,
    h: SH,
    pitchX: SW / COLS,
    pitchY: SH / ROWS,
  });

  function snapLines(exceptIds) {
    const m = metrics();
    const xs = [m.w / 2];
    const ys = [m.h / 2];
    for (let c = 0; c <= COLS; c++) xs.push(c * m.pitchX);
    for (let r = 0; r <= ROWS; r++) ys.push(r * m.pitchY);
    liveItems().forEach((i) => {
      if (exceptIds.includes(i.id)) return;
      const el = document.getElementById(i.id);
      if (!el) return;
      const b = canvasRect(el);
      xs.push(b.left, b.left + b.width / 2, b.left + b.width);
      ys.push(b.top, b.top + b.height / 2, b.top + b.height);
    });
    return { xs, ys };
  }

  function edgeVar(name, fallback) {
    if (drag?.edges && name in drag.edges) return drag.edges[name] || fallback;
    return parseFloat(getComputedStyle(stage()).getPropertyValue(name)) || fallback;
  }

  function barRects() {
    if (drag?.bar) return drag.bar;
    const bar = document.querySelector(".et-topbar");
    const vh = window.innerHeight;
    return bar ? [...bar.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width && r.height && r.top < vh / 2) : [];
  }

  function safeTop(rect) {
    const root = stage();
    if (!root) return -Infinity;
    const sr = drag?.stageRect || root.getBoundingClientRect();
    const left = sr.left + rect.left * zoomNow;
    const right = left + rect.width * zoomNow;
    const over = barRects().filter((r) => r.left < right && left < r.right);
    if (!over.length) return -Infinity;
    return (Math.max(...over.map((r) => r.bottom)) + TOP_CLEARANCE - sr.top) / zoomNow;
  }

  function spotFromRect(id, rect, base) {
    const [px, py] = pinOf(id);
    const X = rect.left + rect.width * anchorFor(id);
    const Y = rect.top + rect.height * (py === "t" ? 0 : py === "b" ? 1 : 0.5);
    const x = px === "l" ? (X - edgeVar("--edge-l", 0)) / REF_W
      : px === "r" ? (edgeVar("--edge-r", SW) - X) / REF_W : X / SW;
    const y = py === "t" ? (Y - edgeVar("--edge-t", 0)) / REF_H
      : py === "b" ? (edgeVar("--edge-b", SH) - Y) / REF_H : Y / SH;
    return { ...base, x: clamp(x, LO, HI), y: clamp(y, LO, HI) };
  }

  let tipEl = null;
  function sizeTip(text, clientX, clientY) {
    if (!text) {
      tipEl?.remove();
      tipEl = null;
      return;
    }
    if (!tipEl) {
      tipEl = document.createElement("div");
      tipEl.className = "et-grid-tip";
      document.body.appendChild(tipEl);
    }
    tipEl.textContent = text;
    tipEl.style.transform = `translate(${Math.round(clientX + 16)}px, ${Math.round(clientY + 18)}px)`;
  }

  function unionBox(boxes) {
    const l = Math.min(...boxes.map((b) => b.left));
    const t = Math.min(...boxes.map((b) => b.top));
    const r = Math.max(...boxes.map((b) => b.left + b.width));
    const btm = Math.max(...boxes.map((b) => b.top + b.height));
    return { left: l, top: t, width: r - l, height: btm - t };
  }

  function measureDrag() {
    const css = getComputedStyle(stage());
    drag.edges = Object.fromEntries(["--edge-l", "--edge-r", "--edge-t", "--edge-b"].map((k) => [k, parseFloat(css.getPropertyValue(k)) || 0]));
    drag.stageRect = stage().getBoundingClientRect();
    drag.bar = null;
    drag.bar = barRects();
    drag.from = Object.fromEntries(drag.ids.map((gid) => [gid, spotOf(gid)]));
    drag.boxes = Object.fromEntries(drag.ids.map((gid) => [gid, canvasRect(document.getElementById(gid))]));
    drag.box = drag.boxes[drag.id];
    drag.union = unionBox(Object.values(drag.boxes));
  }

  function startDrag(e, mode, id) {
    if (S().layoutLocked) return;
    const el = document.getElementById(id);
    if (!el) return;
    const group = groupIds().filter(Boolean);
    const ids = mode === "move" || (group.length > 1 && group.includes(id)) ? group : [id];
    drag = { id, mode, ids, m: metrics(), start: toCanvas(e.clientX, e.clientY), moved: false, result: null };
    measureDrag();
    ids.forEach((gid) => document.getElementById(gid)?.classList.add("is-dragging"));
    stage()?.classList.add("has-drag");
    document.body.dataset.dragMode = mode;
    try {
      e.target.setPointerCapture?.(e.pointerId);
    } catch {}
  }

  let dragEvent = null;
  let dragRaf = 0;
  function moveDrag(e) {
    if (!drag) return;
    dragEvent = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
    if (!dragRaf) dragRaf = requestAnimationFrame(flushDrag);
  }

  function snapTo(value, offsets, candidates) {
    let best = null;
    offsets.forEach((off) => candidates.forEach((c) => {
      const d = Math.abs(c - (value + off));
      if (d <= SNAP / zoomNow && (!best || d < best.d)) best = { d, at: c - off, line: c };
    }));
    return best;
  }

  function flushDrag() {
    dragRaf = 0;
    const e = dragEvent;
    if (!drag || !e) return;
    const at = toCanvas(e.clientX, e.clientY);
    let dx = at.x - drag.start.x;
    let dy = at.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) * zoomNow < 3) return;
    if (!drag.moved) {
      if (freezeStack()) measureDrag();
      drag.ids.forEach((gid) => {
        const node = document.getElementById(gid);
        node?.style.removeProperty("--w-push");
        node?.style.removeProperty("--w-shift");
      });
    }
    drag.moved = true;
    const { mode, ids, boxes, union } = drag;
    const result = {};

    if (mode === "move") {
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      const shown = [];
      const m = drag.m;
      if (e.ctrlKey || e.metaKey) {
        dx = Math.round((union.left + dx) / m.pitchX) * m.pitchX - union.left;
        dy = Math.round((union.top + dy) / m.pitchY) * m.pitchY - union.top;
      } else if (!e.altKey) {
        const lines = snapLines(ids);
        const sx = snapTo(union.left + dx, [0, union.width / 2, union.width], lines.xs);
        const sy = snapTo(union.top + dy, [0, union.height / 2, union.height], lines.ys);
        if (sx) {
          dx = sx.at - union.left;
          shown.push({ x: sx.line });
        }
        if (sy) {
          dy = sy.at - union.top;
          shown.push({ y: sy.line });
        }
      }
      const L = edgeVar("--edge-l", 0), R = edgeVar("--edge-r", SW);
      const T = edgeVar("--edge-t", 0), B = edgeVar("--edge-b", SH);
      let minDy = T - union.top;
      ids.forEach((gid) => {
        const b = boxes[gid];
        minDy = Math.max(minDy, safeTop({ ...b, left: b.left + dx }) - b.top);
      });
      const minDx = L - union.left, maxDx = R - union.width - union.left;
      const maxDy = B - union.height - union.top;
      const restDx = minDx <= maxDx ? clamp(dx, minDx, maxDx) : dx;
      const restDy = minDy <= maxDy ? clamp(dy, minDy, maxDy) : Math.max(dy, minDy);
      const rub = (over, dim) => (1 - 1 / ((over * 0.55) / dim + 1)) * dim;
      const vdx = dx < restDx ? restDx - rub(restDx - dx, R - L) : dx > restDx ? restDx + rub(dx - restDx, R - L) : dx;
      const vdy = dy < restDy ? restDy - rub(restDy - dy, B - T) : dy > restDy ? restDy + rub(dy - restDy, B - T) : dy;
      guides(shown);
      drag.rest = {};
      ids.forEach((gid) => {
        const b = boxes[gid];
        result[gid] = spotFromRect(gid, { ...b, left: b.left + vdx, top: b.top + vdy }, drag.from[gid]);
        drag.rest[gid] = vdx === restDx && vdy === restDy ? result[gid] : spotFromRect(gid, { ...b, left: b.left + restDx, top: b.top + restDy }, drag.from[gid]);
      });
      sizeTip("", 0, 0);
    } else if ((mode === "e" || mode === "w") && WIDE.has(drag.id) && ids.length === 1) {
      drag.rest = null;
      const b = boxes[drag.id];
      const sp = drag.from[drag.id];
      const fixed = e.altKey ? b.left + b.width / 2 : mode === "e" ? b.left : b.left + b.width;
      let edge = b.left + (mode === "e" ? b.width : 0) + dx;
      const hit = snapTo(edge, [0], snapLines(ids).xs);
      guides(hit ? [{ x: hit.line }] : null);
      if (hit) edge = hit.at;
      const w0 = sp.w || b.width / (REF_W * sp.s);
      const width = clamp(Math.abs(edge - fixed) * (e.altKey ? 2 : 1), b.width * (MIN_W / w0), b.width * (MAX_W / w0));
      const left = e.altKey ? fixed - width / 2 : mode === "e" ? fixed : fixed - width;
      const w = clamp(w0 * (width / b.width), MIN_W, MAX_W);
      result[drag.id] = spotFromRect(drag.id, { ...b, left, width }, { ...sp, w });
      sizeTip(`${Math.round(width)} px wide`, e.clientX, e.clientY);
    } else {
      const ox = mode.includes("e") ? 1 : mode.includes("w") ? -1 : 0;
      const oy = mode.includes("s") ? 1 : mode.includes("n") ? -1 : 0;
      const cx = union.left + union.width / 2;
      const cy = union.top + union.height / 2;
      const F = e.altKey
        ? { x: cx, y: cy }
        : {
            x: ox ? (ox > 0 ? union.left : union.left + union.width) : cx,
            y: oy ? (oy > 0 ? union.top : union.top + union.height) : cy,
          };
      const v = { x: ox ? drag.start.x - F.x : 0, y: oy ? drag.start.y - F.y : 0 };
      const len2 = v.x * v.x + v.y * v.y || 1;
      let r = ((at.x - F.x) * v.x + (at.y - F.y) * v.y) / len2;
      const edgeX = ox > 0 ? union.left + union.width : union.left;
      const edgeY = oy > 0 ? union.top + union.height : union.top;
      if (!(e.ctrlKey || e.metaKey)) {
        const lines = snapLines(ids);
        const hits = [];
        if (ox && Math.abs(edgeX - F.x) > 1) {
          const sx = snapTo(F.x + (edgeX - F.x) * r, [0], lines.xs);
          if (sx) hits.push({ r: (sx.line - F.x) / (edgeX - F.x), g: { x: sx.line }, d: sx.d });
        }
        if (oy && Math.abs(edgeY - F.y) > 1) {
          const sy = snapTo(F.y + (edgeY - F.y) * r, [0], lines.ys);
          if (sy) hits.push({ r: (sy.line - F.y) / (edgeY - F.y), g: { y: sy.line }, d: sy.d });
        }
        hits.sort((a, b) => a.d - b.d);
        if (hits[0]) r = hits[0].r;
        guides(hits[0] ? [hits[0].g] : null);
      } else guides(null);
      const lead = drag.from[drag.id];
      const raw = lead.s * r;
      let s = clamp(raw, MIN_S, MAX_S);
      if (e.ctrlKey || e.metaKey) s = Math.round(s * 10) / 10;
      const over = raw - s;
      const span = MAX_S - MIN_S;
      const shown = over ? s + Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / span + 1)) * span * 0.25 : s;
      const build = (target, loose) => {
        const ratio = target / lead.s;
        const scaledBoxes = Object.fromEntries(ids.map((gid) => {
          const b = boxes[gid];
          return [gid, { left: F.x + (b.left - F.x) * ratio, top: F.y + (b.top - F.y) * ratio, width: b.width * ratio, height: b.height * ratio }];
        }));
        const lift = Math.max(0, ...Object.values(scaledBoxes).map((b) => safeTop(b) - b.top));
        const out = {};
        ids.forEach((gid) => {
          const sp = drag.from[gid];
          const b = scaledBoxes[gid];
          const sc = sp.s * ratio;
          out[gid] = spotFromRect(gid, { ...b, top: b.top + lift }, { ...sp, s: loose ? sc : clamp(sc, MIN_S, MAX_S) });
        });
        return out;
      };
      Object.assign(result, build(shown, true));
      drag.rest = over ? build(s, false) : null;
      sizeTip(`${Math.round(s * 100)}%`, e.clientX, e.clientY);
    }

    drag.result = result;
    Object.entries(result).forEach(([gid, sp]) => {
      const node = document.getElementById(gid);
      if (node) place(node, sp);
    });
    if (picked.size > 1) paintGroupBox();
  }

  function endDrag(commit) {
    if (!drag) return;
    if (dragRaf) {
      cancelAnimationFrame(dragRaf);
      dragRaf = 0;
      if (commit) flushDrag();
    }
    const d = drag;
    drag = null;
    dragEvent = null;
    d.ids.forEach((gid) => document.getElementById(gid)?.classList.remove("is-dragging"));
    stage()?.classList.remove("has-drag");
    delete document.body.dataset.dragMode;
    guides(null);
    sizeTip("", 0, 0);

    if (commit && d.moved && d.result) {
      mark();
      S().homeLayout = "";
      const before = new Map(d.ids.map((gid) => [gid, document.getElementById(gid)?.getBoundingClientRect()]));
      if (d.rest && d.mode !== "move") {
        d.ids.forEach((gid) => document.getElementById(gid)?.classList.add("is-settling"));
        setTimeout(() => d.ids.forEach((gid) => document.getElementById(gid)?.classList.remove("is-settling")), 360);
      }
      Object.entries(d.rest || d.result).forEach(([gid, sp]) => setSpot(gid, sp));
      d.ids.forEach((gid) => {
        const el = document.getElementById(gid);
        if (el) place(el, spotOf(gid));
      });
      d.ids.forEach(anchorNearest);
      save();
      d.glide = before;
    } else {
      d.ids.forEach((gid) => {
        const el = document.getElementById(gid);
        if (el && d.from[gid]) place(el, d.from[gid]);
      });
    }

    selected = d.id;
    paintChrome();
    guardTop();
    if (d.glide) glideFrom(d.glide);
    optionsRail(editing);
  }

  const cancelDrag = () => endDrag(false);

  function paintGroupBox() {
    const root = stage();
    if (!root) return;
    let box = document.getElementById("gridGroupBox");
    const ids = editing && picked.size > 1 ? [...picked].filter((id) => document.getElementById(id)) : [];
    root.classList.toggle("has-group", ids.length > 1);
    if (ids.length < 2) {
      box?.remove();
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "gridGroupBox";
      box.className = "et-grid-group";
      setSafeHTML(box, HANDLES.map((h) => `<span class="et-grid-handle et-grid-${h}" data-resize="${h}" aria-hidden="true"></span>`).join(""));
      root.appendChild(box);
    }
    const rs = ids.map((id) => canvasRect(document.getElementById(id)));
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
    const r = Math.max(...rs.map((x) => x.left + x.width)), b = Math.max(...rs.map((x) => x.top + x.height));
    Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
  }

  function paintPicked() {
    stage()
      ?.querySelectorAll("[data-grid-item]")
      .forEach((el) => {
        el.classList.toggle(
          "is-selected",
          el.dataset.gridItem === selected || picked.has(el.dataset.gridItem),
        );
        el.classList.toggle("is-lead", el.dataset.gridItem === selected);
      });
    paintGroupBox();
  }

  function nudge(ids, dx, dy, resize) {
    const m = metrics();
    mark();
    freezeStack();
    S().homeLayout = "";
    ids.filter(Boolean).forEach((id) => {
      const sp = spotOf(id);
      if (!sp) return;
      if (resize)
        setSpot(id, {
          ...sp,
          s: clamp(sp.s + (dx + dy) * 0.05, MIN_S, MAX_S),
        });
      else
        setSpot(id, {
          ...sp,
          x: clamp(sp.x + (dx * m.pitchX) / m.w, LO, HI),
          y: clamp(sp.y + (dy * m.pitchY) / m.h, LO, HI),
        });
    });
    save();
    apply();
    optionsRail(editing);
  }

  function onWidgetsChanged() {
    const live = S().homeLayout;
    if (live && LAYOUTS[live]) {
      setLayout(live, { silent: true });
      return;
    }
    liveItems().forEach((item) => {
      if (!store().spots[item.id])
        setSpot(item.id, { x: item.def[0], y: item.def[1], s: item.def[2] });
    });
    save();
    apply();
  }

  function migrate() {
    const g = store();
    const s = S();
    if (Number(s.pinsColumns) > 1) {
      s.pinsColumns = 0;
      save();
    }
    if ((Number(g.v) || 0) < LAYOUT_VERSION) {
      g.v = LAYOUT_VERSION;
      if (!LAYOUTS[s.homeLayout]) s.homeLayout = "centre";
      save();
      return true;
    }
    return false;
  }

  function reveal() {
    const html = document.documentElement;
    const done = () => {
      html.classList.remove("grid-booting");
      ["tl", "tr", "bl", "br"].forEach((c) => html.classList.remove(`boot-corner-${c}`));
    };
    if (!html.classList.contains("grid-booting")) return done();
    const fonts = document.fonts?.ready || Promise.resolve();
    Promise.race([fonts, new Promise((r) => setTimeout(r, 1200))]).then(() => {
      apply();
      const started = performance.now();
      let last = "";
      let still = 0;
      const geometry = () =>
        ITEMS.map(({ id }) => {
          const el = document.getElementById(id);
          if (!el || getComputedStyle(el).display === "none") return "-";
          const b = el.getBoundingClientRect();
          return `${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)},${Math.round(b.height)}`;
        }).join("|");
      const check = () => {
        const now = geometry();
        still = now === last ? still + 1 : 0;
        last = now;
        if (still >= 3 || performance.now() - started > 1500) return done();
        setTimeout(check, 40);
      };
      check();
    });
  }

  function init() {
    const root = stage();
    if (!root) return;
    const fresh = migrate();

    root.addEventListener("pointerdown", (e) => {
      if (!editing || e.button !== 0) return;
      const host = e.target.closest("[data-grid-item]");

      const groupHandle = e.target.closest("#gridGroupBox [data-resize]");
      if (groupHandle && selected) {
        e.preventDefault();
        startDrag(e, groupHandle.dataset.resize, selected);
        return;
      }
      if (!host) {
        e.preventDefault();
        const at = toCanvas(e.clientX, e.clientY);
        band = { x: at.x, y: at.y, add: e.shiftKey || e.ctrlKey || e.metaKey };
        if (!band.add) {
          picked = new Set();
          selected = "";
          paintPicked();
        }
        try {
          root.setPointerCapture(e.pointerId);
        } catch {}
        return;
      }

      e.preventDefault();
      const id = host.dataset.gridItem;
      const handle = e.target.closest("[data-resize]");

      if (!handle && (e.shiftKey || e.ctrlKey || e.metaKey)) {
        if (picked.has(id)) picked.delete(id);
        else picked.add(id);
        selected = id;
        paintChrome();
        paintPicked();
        optionsRail(true);
        return;
      }

      if (!picked.has(id)) picked = new Set([id]);
      selected = id;
      paintChrome();
      paintPicked();
      optionsRail(true);
      startDrag(e, handle ? handle.dataset.resize : "move", id);
    });

    root.addEventListener("pointermove", (e) => {
      if (band) {
        const at = toCanvas(e.clientX, e.clientY);
        const rect = {
          left: Math.min(band.x, at.x),
          right: Math.max(band.x, at.x),
          top: Math.min(band.y, at.y),
          bottom: Math.max(band.y, at.y),
        };
        if (rect.right - rect.left < 4 && rect.bottom - rect.top < 4) return;
        marquee(rect);
        const next = new Set(band.add ? picked : []);
        liveItems().forEach((it) => {
          const el = document.getElementById(it.id);
          if (el && hits(rect, el)) next.add(it.id);
        });
        picked = next;
        if (picked.size && !picked.has(selected)) selected = [...picked][0];
        paintPicked();
        return;
      }
      moveDrag(e);
    });

    const endBand = () => {
      if (!band) return false;
      band = null;
      marquee(null);
      paintChrome();
      paintPicked();
      optionsRail(true);
      return true;
    };

    const finish = (commit) => {
      if (endBand()) return;
      endDrag(commit);
    };
    root.addEventListener("pointerup", () => finish(true));
    root.addEventListener("pointercancel", () => finish(false));
    root.addEventListener("lostpointercapture", () => finish(true));

    root.addEventListener("keydown", (e) => {
      if (!editing) return;
      const host = e.target.closest("[data-grid-item]");
      if (!host) return;
      const map = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const step = map[e.key];
      if (!step) return;
      e.preventDefault();
      const ids = groupIds().filter(Boolean);
      nudge(ids.length ? ids : [host.dataset.gridItem], step[0], step[1], e.shiftKey);
      requestAnimationFrame(() =>
        document
          .getElementById(host.dataset.gridItem)
          ?.focus({ preventScroll: true }),
      );
    });

    root.addEventListener("contextmenu", (e) => {
      const host = e.target.closest("[data-grid-item]");
      const onWeather = !!e.target.closest("#weatherWidget") && !!S().weatherCity;
      if (!editing && !onWeather && !(host?.dataset.gridItem === "homePinned" && !e.target.closest(".dock-pin-wrap, .dock-pin-boards, .dock-pin-add, a, button"))) return;
      if (!host || typeof ContextMenu === "undefined") return;
      const id = host.dataset.gridItem;
      const item = byId(id);
      if (!item) return;
      e.preventDefault();
      e.stopPropagation();
      if (editing) {
        selected = id;
        picked = new Set([id]);
        paintChrome();
        optionsRail(true);
      }
      const icon = (d) =>
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
      const hints = {
        clockWidget: "Style, font, colour and size",
        greetingWidget: "Name, size and colour",
        homeWeather: "City, units and style",
        homeDate: "Colour and placement",
        navSearchBar: "Search engines",
        homePinned: "Layout, titles and opacity",
        homeTodos: "What shows on Home",
      };
      const s = S();
      const dateOn = s.widgets?.date === true;
      const weatherOn = s.widgets?.weather === true;
      const dateJoined = dateOn && s.dateWithClock !== false;
      const weatherJoined = weatherOn && s.weatherWithDate !== false;
      const splitIcon = icon('<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3M12 4v16"/>');
      const join = [];
      if (id === "clockWidget" && dateOn) join.push({ label: dateJoined ? "Separate the date" : "Join the date to the clock", icon: splitIcon, onClick: () => window.ControlDock?.setJoined("date", !dateJoined) });
      if ((id === "clockWidget" && dateJoined) || id === "homeDate" || id === "homeWeather") {
        if (weatherOn) join.push({ label: weatherJoined ? "Separate the weather" : "Join the weather to the date", icon: splitIcon, onClick: () => window.ControlDock?.setJoined("weather", !weatherJoined) });
      }
      if (id === "homeDate" && dateOn) join.push({ label: "Join the date to the clock", icon: splitIcon, onClick: () => window.ControlDock?.setJoined("date", true) });
      if (id === "homePinned") {
        const col = Number(s.pinsColumns) === 1;
        const per = [2, 3].includes(Number(s.pinsPer)) ? Number(s.pinsPer) : 0;
        const tick = (on) => (on ? icon('<path d="M20 6 9 17l-5-5"/>') : icon(""));
        const set = (k, v) => () => window.ControlDock?.setPinLayout(k, v);
        join.push(
          { label: "In a row", icon: tick(!col), onClick: set("flow", "row") },
          { label: "In a column", icon: tick(col), onClick: set("flow", "column") },
          { separator: true },
          { label: "Fit automatically", icon: tick(!per), onClick: set("per", 0) },
          { label: col ? "2 per column" : "2 per row", icon: tick(per === 2), onClick: set("per", 2) },
          { label: col ? "3 per column" : "3 per row", icon: tick(per === 3), onClick: set("per", 3) },
          { separator: true },
          { label: s.pinTitles === "show" ? "Hide titles" : "Show titles", icon: icon('<path d="M4 7V5h16v2M9 19h6M12 5v14"/>'), onClick: set("titles", s.pinTitles === "show" ? "hide" : "show") },
        );
      }
      if (onWeather)
        join.unshift(
          { label: "Change city", icon: icon('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'), onClick: () => WidgetsRenderer.changeCity() },
          ...(join.length ? [{ separator: true }] : []),
        );
      ContextMenu.openList(e.clientX, e.clientY, [
        ...join,
        ...(join.length ? [{ separator: true }] : []),
        {
          label: "Settings",
          hint: hints[id] || "Options for this widget",
          icon: icon(
            '<path d="M14 17H5M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
          ),
          onClick: () => window.ControlDock?.openWidget(id),
        },
        { separator: true },
        {
          label: "Remove",
          hint: "Hide it from Home. You can undo.",
          danger: true,
          icon: icon(
            '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
          ),
          onClick: () => window.ControlDock?.removeWidget(id),
        },
      ], { variant: "widget", title: item.label });
    });

    root.addEventListener(
      "click",
      (e) => {
        if (!editing) return;
        if (!e.target.closest("[data-grid-item]")) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );

    let modal = null;
    let lastPointer = { x: innerWidth / 2, y: innerHeight / 2 };
    document.addEventListener("pointermove", (e) => {
      lastPointer = { x: e.clientX, y: e.clientY };
      if (!modal) return;
      const { cx, cy, ids, from, startAngle, startDist, kind } = modal;
      if (kind === "r") {
        let delta = (Math.atan2(e.clientY - cy, e.clientX - cx) - startAngle) * (180 / Math.PI);
        if (e.ctrlKey || e.metaKey) delta = Math.round(delta / 15) * 15;
        ids.forEach((id) => {
          const deg = Math.round(((from[id].rot + delta + 540) % 360) - 180);
          S().homeRotation[id] = deg;
          const el = document.getElementById(id);
          if (el) place(el, spotOf(id));
        });
      } else {
        const ratio = Math.hypot(e.clientX - cx, e.clientY - cy) / startDist;
        ids.forEach((id) => {
          const el = document.getElementById(id);
          if (el) place(el, { ...from[id].sp, s: clamp(from[id].sp.s * ratio, MIN_S, MAX_S) });
          modal.ratio = ratio;
        });
      }
    }, { passive: true });

    const endModal = (commit) => {
      if (!modal) return;
      const m = modal;
      modal = null;
      document.body.classList.remove("grid-transforming");
      if (commit) {
        mark();
        if (m.kind === "s" && m.ratio)
          m.ids.forEach((id) => setSpot(id, { ...m.from[id].sp, s: clamp(m.from[id].sp.s * m.ratio, MIN_S, MAX_S) }));
        S().homeLayout = "";
        save();
      } else {
        m.ids.forEach((id) => {
          S().homeRotation[id] = m.from[id].rot;
          const el = document.getElementById(id);
          if (el) place(el, m.from[id].sp);
        });
      }
      StorageManager.saveSettings();
      paintChrome();
    };

    document.addEventListener("pointerdown", (e) => {
      if (!modal) return;
      e.preventDefault();
      e.stopPropagation();
      endModal(e.button === 0);
    }, true);

    document.addEventListener("keydown", (e) => {
      if (!editing) return;

      const key = (e.key || "").toLowerCase();
      const typingHere = e.target.closest?.("input, textarea, select, [contenteditable='true'], .et-set-panel");
      if (modal) {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endModal(false); }
        else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); endModal(true); }
        return;
      }
      if (!typingHere && !drag && selected && (key === "r" || key === "s") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        freezeStack();
        const ids = groupIds().filter(Boolean);
        if (!S().homeRotation) S().homeRotation = {};
        const boxes = ids.map((id) => document.getElementById(id)?.getBoundingClientRect()).filter(Boolean);
        if (!boxes.length) return;
        const cx = (Math.min(...boxes.map((b) => b.left)) + Math.max(...boxes.map((b) => b.right))) / 2;
        const cy = (Math.min(...boxes.map((b) => b.top)) + Math.max(...boxes.map((b) => b.bottom))) / 2;
        const p = lastPointer;
        modal = {
          kind: key,
          ids,
          cx,
          cy,
          startAngle: Math.atan2(p.y - cy, p.x - cx),
          startDist: Math.max(24, Math.hypot(p.x - cx, p.y - cy)),
          from: Object.fromEntries(ids.map((id) => [id, { sp: { ...spotOf(id) }, rot: Number(S().homeRotation[id]) || 0 }])),
        };
        document.body.classList.add("grid-transforming");
        ToastSystem?.info?.(key === "r" ? "Rotate: move the mouse, click to apply, Esc to cancel" : "Scale: move the mouse, click to apply, Esc to cancel", 2500);
        return;
      }
      if (!typingHere && !drag && selected && e.key.startsWith("Arrow") && !e.target.closest?.("[data-grid-item]")) {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (step) {
          e.preventDefault();
          nudge(groupIds().filter(Boolean), step[0], step[1], e.shiftKey);
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
        const wantRedo = key === "y" || e.shiftKey;
        e.preventDefault();
        e.stopPropagation();
        const done = wantRedo ? redo() : undo();
        ToastSystem?.info?.(
          done
            ? wantRedo
              ? "Redid that"
              : "Undid that"
            : wantRedo
              ? "Nothing to redo"
              : "Nothing to undo",
          1600,
        );
        return;
      }

      const typing = e.target.closest?.("input, textarea, select, [contenteditable='true']");
      if (!typing && !drag && (e.key === "Delete" || e.key === "Backspace") && selected) {
        e.preventDefault();
        const ids = groupIds().filter(Boolean);
        (ids.length ? ids : [selected]).forEach((id) => window.ControlDock?.removeWidget?.(id));
        selected = liveItems().find((i) => !ids.includes(i.id))?.id || "";
        picked = new Set(selected ? [selected] : []);
        paintChrome();
        return;
      }
      if (!typing && e.key === "Enter" && !e.target.closest?.("button, a")) {
        e.preventDefault();
        window.ControlDock?.stopArranging?.();
        return;
      }
      if (!typing && e.key === "Tab" && !e.target.closest?.(".et-set-panel")) {
        const live = liveItems().map((i) => i.id);
        if (live.length) {
          e.preventDefault();
          const at = live.indexOf(selected);
          selected = live[(at + (e.shiftKey ? -1 : 1) + live.length) % live.length];
          picked = new Set([selected]);
          paintChrome();
          document.getElementById(selected)?.focus?.({ preventScroll: true });
        }
        return;
      }

      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (drag) cancelDrag();
      else if (band) {
        band = null;
        marquee(null);
      } else if (picked.size > 1) {
        picked = new Set(selected ? [selected] : []);
        paintPicked();
      } else if (window.ControlDock?.stopArranging) window.ControlDock.stopArranging();
      else setEditing(false);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) cancelDrag();
    });
    window.addEventListener("blur", cancelDrag);

    if (typeof ResizeObserver === "function" && view())
      new ResizeObserver(() => queueZoom()).observe(view());

    window.addEventListener("resize", () => {
      cancelDrag();
      applyZoom();
      if (editing && isCompact()) setEditing(false);
      else if (editing) optionsRail(true);
    });
    new MutationObserver(() => {
      if (!document.body.classList.contains("view-home") && editing)
        setEditing(false);
      else queueZoom();
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("et:theme-applied", queueZoom);
    window.addEventListener("pageshow", queueZoom);
    document.fonts?.ready?.then(() => {
      reflow();
      guardTop();
      setTimeout(() => {
        const g = store();
        if (g.anchored || S().homeLayout || drag || editing || !document.body.classList.contains("view-home")) return;
        ITEMS.forEach(({ id }) => {
          const el = document.getElementById(id);
          if (el && isShown(el) && !(parseFloat(el.style.getPropertyValue("--w-push")) || 0)) anchorNearest(id);
        });
        g.anchored = 1;
        save();
      }, 1200);
    });
    document.fonts?.addEventListener?.("loadingdone", () => {
      reflow();
      guardTop();
    });

    if (typeof ResizeObserver === "function") {
      const heights = new Map();
      let queued = false;
      const run = () => {
        if (!queued) return;
        queued = false;
        reflow();
      };
      const watch = new ResizeObserver((entries) => {
        let moved = false;
        entries.forEach((en) => {
          const h = Math.round(en.contentRect.height * 2) / 2;
          const was = heights.get(en.target);
          if (was !== h) moved = true;
          heights.set(en.target, h);
          if (en.target.id === "homeTodos") en.target.style.marginBottom = stackPreset() ? `${-Math.max(0, h - 120)}px` : "";
        });
        if (!moved || queued) return;
        queued = true;
        requestAnimationFrame(run);
        setTimeout(run, 50);
      });
      ["clockWidget", "greetingWidget", "navSearchBar", "homePinned", "homeTodos"]
        .map((id) => document.getElementById(id))
        .filter(Boolean)
        .forEach((el) => watch.observe(el));
    }

    window.addEventListener("focus", queueZoom);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) queueZoom();
    });

    apply();
    if (fresh) setLayout(S().homeLayout, { silent: true });
    reveal();

    const resume = () => {
      let here = false;
      try {
        here = sessionStorage.getItem("et-arranging") === "1";
      } catch {}
      if (here && !S().layoutLocked && !editing) setEditing(true);
    };
    const welcome = document.getElementById("welcomeScreen");
    if (welcome)
      new MutationObserver(() => welcome.hidden && resume()).observe(welcome, {
        attributes: true,
        attributeFilter: ["hidden"],
      });
    document.addEventListener("et:view-changed", (e) => {
      if (e.detail?.tab === "home") requestAnimationFrame(resume);
    });
    resume();
    requestAnimationFrame(resume);
  }

  function setPlacement(id, prop, value) {
    if (!byId(id) || !["x", "y", "s", "w"].includes(prop) || !Number.isFinite(value)) return;
    if (prop === "x" || prop === "y") {
      freezeStack();
      S().homeLayout = "";
      delete pinStore()[id];
    }
    const sp = spotOf(id);
    sp[prop] = value;
    setSpot(id, sp);
    save();
    apply();
  }

  return {
    init,
    spotOf,
    setPlacement,
    apply,
    setLayout,
    setEditing,
    onWidgetsChanged,
    reflow,
    alignOf,
    setAlign,
    placeAt,
    keepTop,
    tidyLayout,
    layoutList,
    shapeOf,
    anchorOf,
  };
})();
