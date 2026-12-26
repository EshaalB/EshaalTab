"use strict";

if (typeof window.$ === "undefined") {
  window.$ = (id) => document.getElementById(id);
}
if (typeof window.$$ === "undefined") {
  window.$$ = (sel) => document.querySelectorAll(sel);
}

const isWeb = (u) => typeof u === "string" && /^https?:\/\//i.test(u);

const POPUP_QUEUE_KEY = "popupQueue";

function applyPopupOps(data, ops) {
  let changed = 0;
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  for (const op of Array.isArray(ops) ? ops : []) {
    if (!op || typeof op !== "object") continue;
    if (op.type === "bookmark" && op.bookmark?.url) {
      if (!Array.isArray(data.boards)) data.boards = [];
      let board = data.boards.find((b) => b.id === op.boardId) || data.boards.find((b) => b.name === "Inbox");
      if (!board) {
        board = { id: newId(), name: "Inbox", color: null, col: null, order: data.boards.length, bookmarks: [] };
        data.boards.push(board);
      }
      if (!Array.isArray(board.bookmarks)) board.bookmarks = [];
      const sameUrl = (u) => String(u || "").trim().toLowerCase().replace(/\/+$/, "");
      if (board.bookmarks.some((b) => b.id === op.bookmark.id || sameUrl(b.url) === sameUrl(op.bookmark.url))) continue;
      board.bookmarks.push({ ...op.bookmark, order: board.bookmarks.length });
      changed++;
    } else if (op.type === "readLater" && op.url) {
      if (!Array.isArray(data.readLater)) data.readLater = [];
      const title = String(op.title || op.url).slice(0, 300);
      const existing = data.readLater.find((i) => i && i.url === op.url);
      if (existing) Object.assign(existing, { addedAt: op.ts || Date.now(), read: false, title });
      else data.readLater.unshift({ id: newId(), url: String(op.url).slice(0, 2000), title, addedAt: op.ts || Date.now(), read: false });
      if (data.readLater.length > 200) data.readLater.length = 200;
      changed++;
    } else if (op.type === "stash" && op.session?.id) {
      if (!Array.isArray(data.sessions)) data.sessions = [];
      if (data.sessions.some((x) => x.id === op.session.id)) continue;
      data.sessions.unshift(op.session);
      if (data.sessions.length > 30) data.sessions.length = 30;
      changed++;
    } else if (op.type === "unstash" && op.id) {
      const before = (data.sessions || []).length;
      data.sessions = (data.sessions || []).filter((x) => x.id !== op.id);
      changed += before !== data.sessions.length ? 1 : 0;
    }
  }
  return changed;
}

const DEFAULT_ACCENT = "#ffa1bd";

const CORNER_STYLES = [
  {
    value: "16px",
    label: "Round",
    cls: ["tiles-circle", "radius-round"],
    vars: {
      "--r-xs": "6px",
      "--r-sm": "10px",
      "--r-md": "14px",
      "--r-lg": "16px",
      "--r-pill": "9999px",
    },
  },
  {
    value: "8px",
    label: "Soft",
    cls: [],
    vars: {
      "--r-xs": "4px",
      "--r-sm": "6px",
      "--r-md": "8px",
      "--r-lg": "10px",
      "--r-pill": "12px",
    },
  },
  {
    value: "0px",
    label: "Sharp",
    cls: ["radius-sharp"],
    vars: {
      "--r-xs": "2px",
      "--r-sm": "2px",
      "--r-md": "3px",
      "--r-lg": "4px",
      "--r-pill": "4px",
    },
  },
];

const APP_FONTS = [
  { value: "helvetica", label: "Helvetica", stack: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
  { value: "legible", label: "Hyperlegible", stack: "'Atkinson Hyperlegible Next', system-ui, sans-serif" },
  { value: "lexend", label: "Calm (Lexend)", preview: 14, stack: "'Lexend', system-ui, sans-serif" },
  { value: "grotesk", label: "Quirky (Bricolage)", stack: "'Bricolage Grotesque', system-ui, sans-serif" },
  { value: "rounded", label: "Rounded (Nunito)", preview: 14, stack: "'Nunito', system-ui, sans-serif" },
  { value: "serif", label: "Bookish (Newsreader)", preview: 16, stack: "'Newsreader', Georgia, serif" },
  { value: "typewriter", label: "Typewriter", stack: "'Courier Prime', 'Courier New', monospace" },
  { value: "monospace", label: "Code (JetBrains Mono)", preview: 13, stack: "'JetBrains Mono', monospace" },
  {
    value: "handwriting",
    label: "Handwritten (Caveat)",
    preview: 18,
    stack: "'Caveat', ui-rounded, cursive",
    cls: "font-handwriting",
  },
];

const CORNER_RADII = CORNER_STYLES.map((c) => c.value);
const APP_FONT_VALUES = APP_FONTS.map((f) => f.value);

const CLOCK_FONTS = [
  { value: "app", label: "Match app font", stack: "var(--font-app, var(--font-default, 'Helvetica Neue', Helvetica, Arial, sans-serif))", weight: 500, spacing: "-0.02em" },
  { value: "system", label: "System", stack: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", weight: 400, spacing: "-0.03em" },
  { value: "lexend", label: "Calm (Lexend)", stack: "'Lexend', system-ui, sans-serif", weight: 300, spacing: "-0.03em" },
  { value: "default", label: "Digital (Orbitron)", stack: "'Orbitron', var(--font-app, sans-serif)", weight: 700, spacing: "0.02em" },
  { value: "condensed", label: "Tall (Bebas Neue)", stack: "'Bebas Neue', Impact, sans-serif", weight: 400, spacing: "0.02em" },
  { value: "grotesk", label: "Quirky (Bricolage)", stack: "'Bricolage Grotesque', system-ui, sans-serif", weight: 600, spacing: "-0.03em" },
  { value: "rounded", label: "Rounded (Nunito)", stack: "'Nunito', system-ui, sans-serif", weight: 800, spacing: "-0.02em" },
  { value: "display", label: "Chunky serif (Young Serif)", stack: "'Young Serif', Georgia, serif", weight: 400, spacing: "-0.02em" },
  { value: "serif", label: "Editorial serif (Newsreader)", stack: "'Newsreader', Georgia, serif", weight: 400, spacing: "-0.02em" },
  { value: "typewriter", label: "Typewriter", stack: "'Courier Prime', 'Courier New', monospace", weight: 400, spacing: "-0.04em" },
  { value: "mono", label: "Monospace", stack: "'JetBrains Mono', ui-monospace, Consolas, monospace", weight: 400, spacing: "-0.03em" },
  { value: "handwriting", label: "Handwriting", stack: "'Caveat', cursive", weight: 700, spacing: "normal" },
];
const clockFont = (v) => CLOCK_FONTS.find((f) => f.value === v) || CLOCK_FONTS[0];

const cornerStyle = (v) =>
  CORNER_STYLES.find((c) => c.value === v) || CORNER_STYLES[0];
const appFont = (v) => APP_FONTS.find((f) => f.value === v) || APP_FONTS[0];

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const SAFE_URL_SCHEME =
  /^(?:https?:|mailto:|chrome-extension:|blob:|data:image\/|data:video\/)/i;
const URL_ATTRS = new Set(["href", "src", "xlink:href", "action", "formaction"]);

const isSafeUrlValue = (raw) => {
  const v = String(raw || "").trim();
  if (!v) return true;

  const bare = v.replace(/[\s\u0000-\u001f\u007f]/g, "");
  if (!URL_SCHEME.test(bare)) return true;
  return SAFE_URL_SCHEME.test(bare);
};

function sanitizeFragment(root) {
  root.querySelectorAll("*").forEach((node) => {
    const tag = node.tagName.toLowerCase();
    if (tag === "script" || tag === "iframe" || tag === "object" || tag === "embed") {
      node.remove();
      return;
    }

    for (const attr of [...node.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        node.removeAttribute(attr.name);
        continue;
      }
      if (URL_ATTRS.has(name) && !isSafeUrlValue(attr.value)) {
        node.removeAttribute(attr.name);
      }
    }
  });
  return root;
}

function setSafeHTML(el, html) {
  if (!el) return;
  const parsed = new DOMParser().parseFromString(
    "<!doctype html><html><body>" + (html || "") + "</body></html>",
    "text/html",
  );
  sanitizeFragment(parsed.body);
  el.replaceChildren(
    ...Array.from(parsed.body.childNodes, (node) =>
      document.importNode(node, true),
    ),
  );
}

const HREF_ALLOWED = /^(?:https?:|about:|file:|chrome:|chrome-extension:|edge:|mailto:)/i;

function safeHref(url) {
  if (!url) return "#";
  const s = String(url).trim();
  if (s.startsWith("//")) return "https:" + s;
  if (HREF_ALLOWED.test(s)) return s;

  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return "https://" + s;
  return "#";
}

let gestureOrigin = null;
document.addEventListener(
  "pointerdown",
  (e) => {
    gestureOrigin = e.target;
  },
  true,
);
["pointerup", "pointercancel"].forEach((evt) =>
  document.addEventListener(
    evt,
    () => {
      setTimeout(() => {
        gestureOrigin = null;
      }, 0);
    },
    true,
  ),
);

function visibleInterval(fn, ms, opts = {}) {
  const leading = opts.leading !== false;
  let id = null;

  const run = () => {
    try {
      fn();
    } catch {}
  };

  const startTimer = () => {
    if (id !== null) return;
    id = setInterval(run, ms);
  };

  const stopTimer = () => {
    if (id === null) return;
    clearInterval(id);
    id = null;
  };

  const sync = () => {
    if (document.visibilityState === "visible") {
      run();
      startTimer();
    } else {
      stopTimer();
    }
  };

  document.addEventListener("visibilitychange", sync);
  if (document.visibilityState === "visible") {
    if (leading) run();
    startTimer();
  }

  return () => {
    document.removeEventListener("visibilitychange", sync);
    stopTimer();
  };
}

function gestureStartedIn(el) {
  return !!(el && gestureOrigin && el.contains(gestureOrigin));
}

function keepOpenFor(el, event) {
  return !!(el && (el.contains(event.target) || gestureStartedIn(el)));
}

const IS_EXT_PROTOCOL =
  typeof location !== "undefined" &&
  (location.protocol === "chrome-extension:" ||
    location.protocol === "moz-extension:");

const EXT = (() => {
  if (!IS_EXT_PROTOCOL) return null;
  try {
    if (typeof browser !== "undefined" && browser.runtime && browser.runtime.id)
      return browser;
  } catch {}
  try {
    if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id)
      return chrome;
  } catch {}
  return null;
})();

const HAS_EXT = (() => {
  try {
    return !!(EXT && EXT.storage && EXT.storage.local);
  } catch {
    return false;
  }
})();

const DataConsent = (() => {
  const gated = IS_EXT_PROTOCOL && location.protocol === "moz-extension:";
  let granted = new Set();
  let known = !gated;
  const api = () => (HAS_EXT ? EXT.permissions : null);
  async function load() {
    if (!gated) return true;
    try {
      const all = await api()?.getAll?.();
      if (!all || !Array.isArray(all.data_collection)) {
        known = true;
        granted = null;
      } else {
        granted = new Set(all.data_collection);
        known = true;
      }
    } catch {
      known = true;
      granted = null;
    }
    return true;
  }
  const has = (type) => !gated || (known && (granted === null || granted.has(type)));
  function ask(type) {
    if (has(type)) return Promise.resolve(true);
    try {
      return Promise.resolve(api().request({ data_collection: [type] }))
        .then((ok) => {
          if (ok) granted?.add(type);
          return !!ok;
        })
        .catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }
  if (gated) {
    const sync = () =>
      load().then(() => {
        if (typeof refreshFavicons === "function") refreshFavicons(document);
        document.dispatchEvent(new CustomEvent("et:icons-allowed"));
      });
    try {
      api()?.onAdded?.addListener(sync);
      api()?.onRemoved?.addListener(sync);
    } catch {}
  }
  return { gated, load, has, ask };
})();

function enableWebIcons() {
  return DataConsent.ask("bookmarksInfo").then((ok) => {
    if (!ok) return false;
    const s = StorageManager.getSettings();
    s.remoteFavicons = true;
    s.remoteFaviconsChoice = true;
    StorageManager.saveSettings();
    refreshFavicons(document);
    document.dispatchEvent(new CustomEvent("et:icons-allowed"));
    return true;
  });
}

let faviconApiState = "unknown";
function probeFaviconApi() {
  if (faviconApiState !== "unknown") return;
  if (!(HAS_EXT && EXT.runtime && EXT.runtime.getURL)) {
    faviconApiState = "unavailable";
    return;
  }

  const settle = (ok) => {
    const next = ok ? "ok" : "unavailable";
    if (faviconApiState === next) return;
    faviconApiState = next;
    if (typeof refreshFavicons === "function") refreshFavicons();
  };

  try {
    if (EXT.permissions && EXT.permissions.contains) {
      Promise.resolve(EXT.permissions.contains({ permissions: ["favicon"] }))
        .then((ok) => settle(!!ok))
        .catch(() => settle(false));
      return;
    }
  } catch {}
  settle(false);
}

function refreshFavicons(root) {
  const scope = root || document;
  scope.querySelectorAll("img[data-fav]").forEach((img) => {
    const url = img.getAttribute("data-fav-url");
    if (!url) return;
    const { src, fallbacks } = faviconSrcSet(url);
    img.classList.remove("is-fallback");
    img.parentElement?.classList.remove("is-fallback");
    img.setAttribute("data-fav-fallbacks", fallbacks.join("|"));
    img.__faviconWired = false;
    img.src = src || FAVICON_FALLBACK;
    if (!src) {
      img.classList.add("is-fallback");
      img.parentElement?.classList.add("is-fallback");
    } else wireFavicons(img);
  });
}

function retryFallbackFavicons() {
  if (!document.querySelector("img[data-fav]:is(.is-fallback, [data-fav-soft])")) return;
  refreshFavicons(document);
}

if (typeof window !== "undefined") {
  window.addEventListener("online", retryFallbackFavicons);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && navigator.onLine)
      retryFallbackFavicons();
  });
}

const FAVICON_PX = (() => {
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  return dpr > 1.25 ? 64 : 32;
})();

function extFaviconUrl(pageUrl) {
  if (faviconApiState === "unavailable") return "";
  try {
    if (HAS_EXT && EXT.runtime && EXT.runtime.getURL) {
      return (
        EXT.runtime.getURL("_favicon/") +
        "?pageUrl=" +
        encodeURIComponent(pageUrl) +
        "&size=" +
        FAVICON_PX
      );
    }
  } catch {}
  return "";
}
function remoteFaviconsAllowed() {
  try {
    return (
      typeof StorageManager !== "undefined" &&
      StorageManager.getSettings &&
      StorageManager.getSettings().remoteFavicons === true &&
      DataConsent.has("bookmarksInfo")
    );
  } catch {
    return false;
  }
}

const FAV_MEMO_KEY = "et-fav-memo";
let favMemo = null;
const isLocalFavicon = (src) => /\/_favicon\/|^data:/.test(src || "");
const isGuessedFavicon = (src) => /^https:\/\/icons\.duckduckgo\.com\//.test(src || "");
function favMemoGet(domain) {
  if (!favMemo) {
    try {
      favMemo = JSON.parse(localStorage.getItem(FAV_MEMO_KEY) || "{}");
    } catch {
      favMemo = {};
    }
    const stale = Object.keys(favMemo).filter((d) => isLocalFavicon(favMemo[d]) || isGuessedFavicon(favMemo[d]));
    if (stale.length) {
      stale.forEach((d) => delete favMemo[d]);
      try {
        localStorage.setItem(FAV_MEMO_KEY, JSON.stringify(favMemo));
      } catch {}
    }
  }
  return favMemo[domain] || "";
}
function favMemoSet(domain, src) {
  if (!domain || isLocalFavicon(src) || isGuessedFavicon(src) || favMemoGet(domain) === src) return;
  favMemo[domain] = src;
  try {
    localStorage.setItem(FAV_MEMO_KEY, JSON.stringify(favMemo));
  } catch {}
}
function favDomain(url) {
  try {
    return new URL(url.startsWith("http") ? url : "https://" + url).hostname;
  } catch {
    return "";
  }
}

function faviconSrcSet(url) {
  let origin = "",
    domain = "";
  try {
    const u = new URL(url.startsWith("http") ? url : "https://" + url);
    origin = u.origin;
    domain = u.hostname;
  } catch {}

  const chain = [];
  const bundledIcons = {
    "github.com": "icons/favicons/github.svg",
    "youtube.com": "icons/favicons/youtube.svg",
    "www.youtube.com": "icons/favicons/youtube.svg",
    "mail.google.com": "icons/google-apps/gmail.png",
    "calendar.google.com": "icons/google-apps/calendar.png",
    "drive.google.com": "icons/google-apps/drive.png",
    "docs.google.com": "icons/google-apps/docs.png",
    "classroom.google.com": "icons/google-apps/classroom.png",
    "scholar.google.com": "icons/google-apps/scholar.png",
    "translate.google.com": "icons/google-apps/translate.png",
    "gemini.google.com": "icons/google-apps/gemini.png",
    "aistudio.google.com": "icons/google-apps/ai-studio.png",
    "notebooklm.google.com": "icons/google-apps/notebooklm.png",
    "keep.google.com": "icons/google-apps/keep.png",
    "meet.google.com": "icons/google-apps/meet.png",
    "photos.google.com": "icons/google-apps/photos.png",
  };
  if (bundledIcons[domain]) {
    try {
      chain.push(
        HAS_EXT && EXT.runtime?.getURL
          ? EXT.runtime.getURL(bundledIcons[domain])
          : bundledIcons[domain],
      );
    } catch {
      chain.push(bundledIcons[domain]);
    }
  }
  chain.push(favMemoGet(domain));
  const allowRemote = remoteFaviconsAllowed();
  if (domain && allowRemote) {
    chain.push(
      `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(url)}&sz=${FAVICON_PX <= 32 ? 64 : 128}`,
    );
  }
  if (origin && allowRemote && /^https?:$/.test(new URL(origin).protocol)) {
    chain.push(origin + "/favicon.ico");
  }
  if (domain && allowRemote) chain.push(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
  const ext = extFaviconUrl(url);
  if (ext) chain.push(ext);
  const uniq = [...new Set(chain.filter(Boolean))];
  return { src: uniq[0] || "", fallbacks: uniq.slice(1) };
}
const warmedFavicons = [];
function warmFavicons(urls) {
  try {
    const last = Number(localStorage.getItem("et_fav_warm") || 0);
    if (Date.now() - last < 864e5) return;
    localStorage.setItem("et_fav_warm", String(Date.now()));
  } catch {}
  const srcs = new Set(urls.map((u) => faviconSrcSet(u).src).filter((s) => /^https?:/.test(s)));
  srcs.forEach((src) => {
    const img = new Image();
    img.referrerPolicy = "no-referrer";
    img.src = src;
    warmedFavicons.push(img);
  });
}
function faviconAttr(url) {
  const { src, fallbacks } = faviconSrcSet(url);
  return (
    `src="${src}" data-fav data-fav-url="${String(url).replace(/"/g, "&quot;")}" ` +
    `referrerpolicy="no-referrer" decoding="async" loading="lazy" ` +
    `data-fav-fallbacks="${fallbacks.join("|")}"`
  );
}

const FAVICON_FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
      'stroke="#888" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/>' +
      '<path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/></svg>',
  );

function wireFavicons(root) {
  if (!root) return;
  const imgs = [];
  if (root.matches && root.matches("img[data-fav]")) imgs.push(root);
  if (root.querySelectorAll)
    root.querySelectorAll("img[data-fav]").forEach((i) => imgs.push(i));

  const markFallback = (img) => {
    img.classList.add("is-fallback");
    img.parentElement?.classList.add("is-fallback");
  };

  const clearFallback = (img) => {
    img.classList.remove("is-fallback");
    img.parentElement?.classList.remove("is-fallback");
  };

  imgs.forEach((img) => {
    if (img.__faviconWired) return;
    img.__faviconWired = true;

    const fbs = (img.getAttribute("data-fav-fallbacks") || "")
      .split("|")
      .filter(Boolean);
    const triedUrls = new Set([img.src]);
    const domain = favDomain(img.getAttribute("data-fav-url") || "");
    const remembered = favMemoGet(domain);
    let fbIndex = 0;
    let attempts = 0;

    let smallButReal = null;

    const tryNextFallback = () => {
      attempts++;
      if (img.src === FAVICON_FALLBACK || attempts > 10) {
        if (img.src !== FAVICON_FALLBACK) img.src = FAVICON_FALLBACK;
        markFallback(img);
        return;
      }

      while (fbIndex < fbs.length) {
        const nextUrl = fbs[fbIndex++];
        if (smallButReal && isGuessedFavicon(nextUrl)) continue;
        if (nextUrl && !triedUrls.has(nextUrl)) {
          triedUrls.add(nextUrl);
          img.src = nextUrl;
          return;
        }
      }

      if (smallButReal) {
        const best = smallButReal;
        smallButReal = null;
        fbIndex = fbs.length;
        if (img.src === best) handleLoad();
        else img.src = best;
        return;
      }

      img.src = FAVICON_FALLBACK;
      markFallback(img);
    };

    const handleLoad = () => {
      if (img.src === FAVICON_FALLBACK) {
        markFallback(img);
        return;
      }

      const natural = Math.max(img.naturalWidth || 0, img.naturalHeight || 0);
      const bundled = /\/icons\/(favicons|google-apps)\//.test(img.src);
      if (!bundled && natural > 0 && natural < 32 && fbIndex < fbs.length && img.src !== remembered) {
        smallButReal = img.src;
        tryNextFallback();
        return;
      }
      clearFallback(img);
      if (isLocalFavicon(img.src) && fbs.some((u) => /^https?:/.test(u))) img.dataset.favSoft = "1";
      else delete img.dataset.favSoft;
      favMemoSet(domain, img.src);
    };

    const handleError = () => {
      tryNextFallback();
    };

    img.addEventListener("load", handleLoad, { passive: true });
    img.addEventListener("error", handleError, { passive: true });

    const currentSrc = img.getAttribute("src");
    if (!currentSrc || currentSrc === "") {
      tryNextFallback();
    }
  });
}

const CustomTooltip = (() => {
  let tooltipEl = null;
  let showTimeout = null;
  let activeTarget = null;

  let pendingTarget = null;

  let suppressedTarget = null;

  function ensureTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement("div");
      tooltipEl.className = "et-custom-tooltip";
      tooltipEl.setAttribute("role", "tooltip");
      const parent = document.body || document.documentElement;
      if (parent) parent.appendChild(tooltipEl);
    }
  }

  function formatTooltipText(text) {
    if (!text) return "";
    const compact = text.length > 48 ? text.slice(0, 47).trimEnd() + "…" : text;
    return escapeHtml(compact).replace(/\(([^)]+)\)$/, "<kbd>$1</kbd>");
  }

  function isIconOnly(el) {
    if (el.hasAttribute("data-no-tooltip")) return false;
    const text = (el.textContent || "").replace(/\s+/g, "");
    return text.length <= 2;
  }

  function show(target) {
    if (!isIconOnly(target)) {
      if (target.hasAttribute("title")) {
        if (!target.hasAttribute("aria-label") && !(target.textContent || "").trim())
          target.setAttribute("aria-label", target.getAttribute("title"));
        target.removeAttribute("title");
      }
      hide();
      return;
    }

    ensureTooltip();
    if (!tooltipEl || !tooltipEl.parentNode) {
      const parent = document.body || document.documentElement;
      if (parent && tooltipEl) parent.appendChild(tooltipEl);
    }

    if (target.hasAttribute("title")) {
      const titleText = target.getAttribute("title");
      if (titleText) {
        target.setAttribute("data-tooltip", titleText);
        target.removeAttribute("title");
      }
    }

    const text = target.getAttribute("data-tooltip");
    if (!text) {
      hide();
      return;
    }

    activeTarget = target;
    pendingTarget = null;
    setSafeHTML(tooltipEl, formatTooltipText(text));
    tooltipEl.classList.add("visible");

    const rect = target.getBoundingClientRect();
    const tooltipRect = tooltipEl.getBoundingClientRect();

    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;

    let top;

    if (spaceBelow >= tooltipRect.height + 12 && spaceAbove < 90) {
      top = rect.bottom + 8;
    } else if (spaceAbove >= tooltipRect.height + 12) {
      top = rect.top - tooltipRect.height - 8;
    } else {
      top = rect.bottom + 8;
    }

    let left = rect.left + rect.width / 2 - tooltipRect.width / 2;

    if (rect.left < 80) {
      left = Math.max(12, rect.left);
    } else if (rect.right > window.innerWidth - 80) {
      left = Math.min(window.innerWidth - tooltipRect.width - 12, rect.right - tooltipRect.width);
    }

    left = Math.max(
      10,
      Math.min(left, window.innerWidth - tooltipRect.width - 10),
    );
    top = Math.max(
      8,
      Math.min(top, window.innerHeight - tooltipRect.height - 8),
    );

    tooltipEl.style.top = `${top}px`;
    tooltipEl.style.left = `${left}px`;
  }

  function hide() {
    activeTarget = null;
    pendingTarget = null;

    if (showTimeout) clearTimeout(showTimeout);
    showTimeout = null;
    if (tooltipEl) {
      tooltipEl.classList.remove("visible");
    }
  }

  function init() {
    const handleOver = (e) => {
      const target =
        e.target && e.target.closest
          ? e.target.closest("[data-tooltip], [title]")
          : null;
      if (!target) return;
      if (!isIconOnly(target)) {
        hide();
        return;
      }

      if (activeTarget === target) return;
      if (suppressedTarget === target) return;

      if (showTimeout) clearTimeout(showTimeout);
      pendingTarget = target;
      showTimeout = setTimeout(() => {
        if (pendingTarget !== target) return;
        if (!target.isConnected) {
          pendingTarget = null;
          return;
        }
        let stillWanted = true;
        try {
          stillWanted =
            target.matches(":hover") || target.matches(":focus-visible");
        } catch {
          stillWanted = true;
        }
        if (!stillWanted) {
          pendingTarget = null;
          return;
        }
        show(target);
      }, 250);
    };

    const handleOut = (e) => {
      if (
        suppressedTarget &&
        !(e.relatedTarget && suppressedTarget.contains(e.relatedTarget))
      ) {
        suppressedTarget = null;
      }

      const leaving = activeTarget || pendingTarget;
      if (!leaving) return;
      if (e.relatedTarget && leaving.contains(e.relatedTarget)) {
        return;
      }
      hide();
    };

    const handleDown = (e) => {
      const target =
        e.target && e.target.closest
          ? e.target.closest("[data-tooltip], [title]")
          : null;
      suppressedTarget = target || null;
      hide();
    };

    document.addEventListener("pointerover", handleOver, { passive: true });
    document.addEventListener("focusin", handleOver, { passive: true });

    document.addEventListener("pointerout", handleOut, { passive: true });
    document.addEventListener("focusout", hide, { passive: true });

    document.addEventListener("pointerdown", handleDown, { passive: true });
    window.addEventListener("scroll", hide, { passive: true });

    document.addEventListener("pointerleave", hide, { passive: true });
    window.addEventListener("blur", hide, { passive: true });
    document.addEventListener("visibilitychange", hide, { passive: true });
  }

  return { init, show, hide };
})();

function slideHeight(body, open, animatingClass = "is-animating", knownFrom = null) {
  if (!body) return;

  const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  const rootStyle = getComputedStyle(document.documentElement);
  const dur = parseFloat(rootStyle.getPropertyValue("--dur-spring-sm")) || 0;
  const springEase = rootStyle.getPropertyValue("--ease-spring").trim() || "cubic-bezier(0.16, 1, 0.3, 1)";

  const live = body.__slide ? body.getBoundingClientRect().height : null;
  body.__slideStop?.();

  let guard = null;
  let anim = null;
  const settle = () => {
    clearTimeout(guard);

    if (anim) {
      try {
        anim.cancel();
      } catch {}
      anim = null;
    }
    body.classList.remove(animatingClass);
    body.style.height = "";
    body.style.overflow = "";
    body.__slide = null;
  };

  if (!motionOk || dur <= 0) {
    settle();
    return;
  }

  const from =
    live ?? (typeof knownFrom === "number" ? knownFrom : body.getBoundingClientRect().height);

  body.classList.add(animatingClass);
  body.style.height = "auto";
  const to = open ? body.getBoundingClientRect().height : 0;
  body.style.height = `${from}px`;

  if (Math.abs(to - from) < 1) {
    settle();
    return;
  }

  anim = body.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    duration: dur,

    easing: springEase,
    fill: "forwards",
  });

  const thisAnim = anim;
  body.__slide = thisAnim;
  body.__slideStop = () => {
    clearTimeout(guard);
    anim = null;
    body.__slide = null;
    body.__slideStop = null;
    thisAnim.cancel();
  };

  guard = setTimeout(settle, dur + 120);

  thisAnim.addEventListener("finish", () => {
    settle();
  });
}

const CustomSelect = (() => {
  function render({
    id = "",
    name = "",
    value = "",
    options = [],
    className = "",
    style = "",
  }) {
    const normOptions = options.map((o) =>
      typeof o === "object" && o !== null ? o : { value: o, label: String(o) },
    );
    const selectedOpt = normOptions.find(
      (o) => String(o.value) === String(value),
    ) ||
      normOptions[0] || { value: "", label: "" };
    const selectedLabel = selectedOpt.label;
    const selectedValue = selectedOpt.value;

    const showSearch = normOptions.length > 15;
    const searchHtml = showSearch
      ? `<div class="et-select-search-wrap"><input type="text" class="et-select-search" placeholder="Search options…" autocomplete="off" /></div>`
      : "";

    const optsHtml = normOptions
      .map((o) => {
        const isSel = String(o.value) === String(selectedValue);
        return `<div class="et-select-option${isSel ? " selected" : ""}" data-value="${escapeHtml(o.value)}" role="option" aria-selected="${isSel}"><span>${escapeHtml(o.label)}</span></div>`;
      })
      .join("");

    return `
      <div class="et-custom-select ${className}" ${id ? `id="${id}"` : ""} ${name ? `data-name="${name}"` : ""} data-value="${escapeHtml(selectedValue)}" ${style ? `style="${style}"` : ""}>
        <button type="button" class="et-select-trigger" aria-haspopup="listbox" aria-expanded="false">
          <span class="et-select-value">${escapeHtml(selectedLabel)}</span>
          <svg class="et-select-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>
        <div class="et-select-menu" role="listbox">
          ${searchHtml}
          <div class="et-select-options-list">${optsHtml}</div>
        </div>
      </div>
    `;
  }

  function init(container) {
    if (!container) return;
    const root =
      typeof container === "string"
        ? document.querySelector(container)
        : container;
    if (!root) return;

    const selects =
      root.classList && root.classList.contains("et-custom-select")
        ? [root]
        : root.querySelectorAll(".et-custom-select");

    selects.forEach((select) => {
      if (select._csInitialized) return;
      select._csInitialized = true;

      const trigger = select.querySelector(".et-select-trigger");
      const menu = select.querySelector(".et-select-menu");
      if (!trigger || !menu) return;

      const searchInput = select.querySelector(".et-select-search");
      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          const q = e.target.value.toLowerCase().trim();
          const opts = select.querySelectorAll(".et-select-option");
          opts.forEach((opt) => {
            const txt = opt.textContent.toLowerCase();
            opt.style.display = txt.includes(q) ? "" : "none";
          });
        });
        searchInput.addEventListener("click", (e) => e.stopPropagation());
        searchInput.addEventListener("keydown", (e) => e.stopPropagation());
      }

      if (!Object.getOwnPropertyDescriptor(select, "value")) {
        Object.defineProperty(select, "value", {
          get() {
            return select.dataset.value || "";
          },
          set(val) {
            setValue(select, val, false);
          },
          configurable: true,
          enumerable: true,
        });
      }

      trigger.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wasOpen = select.classList.contains("open");
        closeAll();
        if (!wasOpen) {
          select.classList.add("open");
          trigger.setAttribute("aria-expanded", "true");
          requestAnimationFrame(() => {
            if (!select.classList.contains("open")) return;
            if (searchInput) {
              searchInput.value = "";
              select.querySelectorAll(".et-select-option").forEach((opt) => {
                opt.style.display = "";
              });
              searchInput.focus();
            }
            select.classList.remove("open-up");
            const menuRect = menu.getBoundingClientRect();
            const triggerRect = trigger.getBoundingClientRect();
            const scrollHost = select.closest(".et-set-body");
            const hostRect = scrollHost?.getBoundingClientRect();
            const topLimit = hostRect?.top ?? 0;
            const bottomLimit = hostRect?.bottom ?? window.innerHeight;
            const below = bottomLimit - triggerRect.bottom;
            const above = triggerRect.top - topLimit;
            if (menuRect.height > below && above > below) {
              select.classList.add("open-up");
            }
          });
        }
      });

      menu.addEventListener("click", (e) => {
        const option = e.target.closest(".et-select-option");
        if (!option) return;
        e.stopPropagation();
        const val = option.dataset.value;
        setValue(select, val, true);
        closeAll();
      });
    });
  }

  function initAll(parent = document) {
    init(parent);
  }

  function setValue(select, val, triggerEvent = true) {
    select.dataset.value = val;
    const options = select.querySelectorAll(".et-select-option");
    let foundLabel = "";
    options.forEach((opt) => {
      const match = String(opt.dataset.value) === String(val);
      opt.classList.toggle("selected", match);
      opt.setAttribute("aria-selected", match ? "true" : "false");
      if (match) {
        foundLabel = opt.textContent.trim();
      }
    });

    const label = select.querySelector(".et-select-value");
    if (label && foundLabel) label.textContent = foundLabel;

    if (triggerEvent) {
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function closeAll() {
    document.querySelectorAll(".et-custom-select.open").forEach((s) => {
      s.classList.remove("open");
      s.classList.remove("open-up");
      const t = s.querySelector(".et-select-trigger");
      if (t) t.setAttribute("aria-expanded", "false");
    });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".et-custom-select")) {
        closeAll();
      }
    });

    document.addEventListener("keydown", (e) => {
      const openSelect = document.querySelector(".et-custom-select.open");
      if (e.key !== "Escape" || !openSelect) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      closeAll();
      openSelect.querySelector(".et-select-trigger")?.focus();
    }, true);

    document.addEventListener("keydown", (e) => {
      const openSelect = document.querySelector(".et-custom-select.open");
      if (!openSelect) return;
      if (e.key === "Escape") {
        closeAll();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const options = Array.from(
          openSelect.querySelectorAll(".et-select-option"),
        );
        const currentIdx = options.findIndex((o) =>
          o.classList.contains("selected"),
        );
        let nextIdx = currentIdx;
        if (e.key === "ArrowDown") nextIdx = (currentIdx + 1) % options.length;
        if (e.key === "ArrowUp")
          nextIdx = (currentIdx - 1 + options.length) % options.length;
        if (options[nextIdx]) {
          setValue(openSelect, options[nextIdx].dataset.value, true);
          try {
            options[nextIdx].scrollIntoView({ block: "nearest" });
          } catch {}
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        closeAll();
      }
    });
  }

  return { render, init, initAll, setValue, closeAll };
})();

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    CustomTooltip.init();
    probeFaviconApi();
  });
} else {
  CustomTooltip.init();
  probeFaviconApi();
}

const PopoverRegistry = (() => {
  const entries = [];
  let listening = false;

  function register(name, el, close) {
    if (entries.some((e) => e.name === name)) return;
    entries.push({ name, el, close });

    if (listening) return;
    listening = true;
    document.addEventListener("click", (event) => {
      entries.forEach((entry) => {
        const node = entry.el();
        if (!node || !node.classList.contains("open")) return;
        if (keepOpenFor(node, event)) return;
        if (event.target.closest?.(`[data-popover-trigger="${entry.name}"]`))
          return;
        entry.close();
      });
    });
  }

  function position(pop, btn, opts = {}) {
    const { width = 340, align = "left" } = opts;
    const r = btn.getBoundingClientRect();

    if (align === "right") {
      pop.style.left = "auto";
      pop.style.right = `${Math.max(16, window.innerWidth - r.right)}px`;
    } else {
      pop.style.right = "auto";
      pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - width))}px`;
    }

    if (r.top > window.innerHeight / 2) {
      pop.style.top = "auto";
      pop.style.bottom = `${Math.max(8, window.innerHeight - r.top + 8)}px`;
    } else {
      pop.style.bottom = "auto";
      pop.style.top = `${r.bottom + 8}px`;
    }
  }

  function closeAll(except) {
    entries.forEach((entry) => {
      if (entry.name === except) return;
      if (entry.el()?.classList.contains("open")) entry.close();
    });
  }

  function closeTop() {
    const open = entries.filter((e) => e.el()?.classList.contains("open"));
    if (!open.length) return false;
    open[open.length - 1].close();
    return true;
  }

  const anchor = (id) => {
    const btn = document.getElementById(id);
    return btn?.offsetWidth ? btn : document.getElementById("barMenuBtn") || btn;
  };

  return { register, position, closeAll, closeTop, anchor };
})();

const Contrast = (() => {
  const C = {
    scale: 1.14,
    loConOffset: 0.027,
    loClip: 0.001,
    Ntx: 0.57,
    Nbg: 0.56,
    Rtx: 0.62,
    Rbg: 0.65,
    blkThrs: 0.022,
    blkClmp: 1.414,
    deltaYmin: 0.0005,
  };

  const INK_DARK = "#14151a";
  const INK_LIGHT = "#ffffff";

  function toRgb(color) {
    let c = String(color || "").trim();
    const m = c.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
      const [r, g, b] = m[1].split(",").map((v) => parseFloat(v));
      return { r: r || 0, g: g || 0, b: b || 0 };
    }
    c = c.replace("#", "");
    if (c.length === 3)
      c = c
        .split("")
        .map((x) => x + x)
        .join("");
    const n = parseInt(c.slice(0, 6), 16);
    return Number.isNaN(n)
      ? { r: 0, g: 0, b: 0 }
      : { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  const toHex = ({ r, g, b }) =>
    "#" +
    ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b))
      .toString(16)
      .slice(1);

  function lum(color) {
    const { r, g, b } = toRgb(color);
    const p = (v) => Math.pow(v / 255, 2.4);
    return 0.2126729 * p(r) + 0.7151522 * p(g) + 0.072175 * p(b);
  }

  function lc(textColor, bgColor) {
    const soft = (y) =>
      y < C.blkThrs ? y + Math.pow(C.blkThrs - y, C.blkClmp) : y;
    const txt = soft(lum(textColor));
    const bg = soft(lum(bgColor));
    if (Math.abs(bg - txt) < C.deltaYmin) return 0;

    let out;
    if (bg > txt) {
      out = (Math.pow(bg, C.Nbg) - Math.pow(txt, C.Ntx)) * C.scale;
      out = out < C.loClip ? 0 : out - C.loConOffset;
    } else {
      out = (Math.pow(bg, C.Rbg) - Math.pow(txt, C.Rtx)) * C.scale;
      out = out > -C.loClip ? 0 : out + C.loConOffset;
    }
    return out * 100;
  }

  function ink(bg) {
    return Math.abs(lc(INK_DARK, bg)) >= Math.abs(lc(INK_LIGHT, bg))
      ? INK_DARK
      : INK_LIGHT;
  }

  const isLight = (bg) => ink(bg) === INK_DARK;

  const linear = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const gamma = (v) =>
    255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

  function ratio(a, b) {
    const y = (color) => {
      const { r, g, b: blue } = toRgb(color);
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(blue);
    };
    const [hi, lo] = [y(a), y(b)].sort((m, n) => n - m);
    return (hi + 0.05) / (lo + 0.05);
  }

  function toOklch(color) {
    const { r, g, b } = toRgb(color);
    const R = linear(r),
      G = linear(g),
      B = linear(b);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L, C: Math.hypot(A, Bb), h: Math.atan2(Bb, A) };
  }

  function oklchToLinear(L, C, h) {
    const A = C * Math.cos(h),
      Bb = C * Math.sin(h);
    const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * Bb, 3);
    const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * Bb, 3);
    const s = Math.pow(L - 0.0894841775 * A - 1.291485548 * Bb, 3);
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }

  function fromOklch(L, C, h) {
    let c = C;
    for (let i = 0; i < 30; i++) {
      const rgb = oklchToLinear(L, c, h);
      if (rgb.every((v) => v >= -0.001 && v <= 1.001) || c < 0.002) {
        const [r, g, b] = rgb.map((v) => gamma(Math.min(1, Math.max(0, v))));
        return toHex({ r, g, b });
      }
      c *= 0.9;
    }
    const [r, g, b] = oklchToLinear(L, 0, h).map((v) =>
      gamma(Math.min(1, Math.max(0, v))),
    );
    return toHex({ r, g, b });
  }

  function readable(color, bg, minLc = 60) {
    if (Math.abs(lc(color, bg)) >= minLc) return toHex(toRgb(color));

    const { L, C, h } = toOklch(color);
    const targetL = ink(bg) === INK_DARK ? 0 : 1;
    let best = toHex(toRgb(color));
    let bestLc = Math.abs(lc(color, bg));

    for (let step = 1; step <= 40; step++) {
      const candidate = fromOklch(L + (targetL - L) * (step / 40), C, h);
      const got = Math.abs(lc(candidate, bg));
      if (got > bestLc) {
        bestLc = got;
        best = candidate;
      }
      if (got >= minLc) return candidate;
    }

    return best;
  }

  function toHsl(color) {
    const { r, g, b } = toRgb(color);
    const rn = r / 255,
      gn = g / 255,
      bn = b / 255;
    const mx = Math.max(rn, gn, bn),
      mn = Math.min(rn, gn, bn);
    const l = (mx + mn) / 2;
    const d = mx - mn;
    let h = 0,
      s = 0;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (mx === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return { h, s, l };
  }

  function fromHsl({ h, s, l }) {
    if (!s) {
      const v = Math.round(l * 255);
      return toHex({ r: v, g: v, b: v });
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const chan = (t) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const hn = h / 360;
    return toHex({
      r: chan(hn + 1 / 3) * 255,
      g: chan(hn) * 255,
      b: chan(hn - 1 / 3) * 255,
    });
  }

  const TINT = {
    dark: { chroma: 0.58, lo: 0.5, hi: 0.66 },
    light: { chroma: 0.52, lo: 0.4, hi: 0.55 },
  };

  function tint(color, mode = "dark") {
    const band = TINT[mode] || TINT.dark;
    const { h, s, l } = toHsl(color);
    return fromHsl({
      h,
      s: Math.min(s, band.chroma),
      l: Math.min(band.hi, Math.max(band.lo, l)),
    });
  }

  return {
    lc,
    lum,
    ink,
    isLight,
    readable,
    ratio,
    tint,
    toRgb,
    toHex,
    toHsl,
    fromHsl,
    INK_DARK,
    INK_LIGHT,
  };
})();

const Rank = (() => {
  const words = (text) =>
    String(text || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);

  function typos(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        row[j] = v;
        best = Math.min(best, v);
      }
      if (best > max) return max + 1;
      prev2 = prev;
      prev = row;
    }
    return prev[b.length];
  }

  const prepared = new Map();
  function prep(text) {
    const key = String(text || "");
    let p = prepared.get(key);
    if (!p) {
      const ws = words(key);
      p = { lower: key.toLowerCase(), ws, initials: ws.map((w) => w[0]).join("") };
      if (prepared.size > 20000) prepared.delete(prepared.keys().next().value);
      prepared.set(key, p);
    }
    return p;
  }

  function score(query, text) {
    const q = String(query || "").toLowerCase().trim();
    if (!q || !text) return 0;
    const { lower: t, ws, initials } = prep(text);
    if (!t) return 0;
    if (t === q) return 120;
    if (t.startsWith(q)) return 100 - Math.min(20, t.length - q.length);
    if (ws.some((w) => w.startsWith(q))) return 85;
    if (q.length >= 2 && initials.startsWith(q)) return 80;
    const at = t.indexOf(q);
    if (at >= 0) return 65 - Math.min(15, at);
    if (q.length >= 3 && ws.some((w) => w[0] === q[0] || w[1] === q[0] || w[0] === q[1])) {
      const max = q.length >= 6 ? 2 : 1;
      const hit = ws.some((w) => typos(q, w.slice(0, q.length + 1), max) <= max || typos(q, w, max) <= max);
      if (hit) return 45;
    }
    let i = 0;
    let gaps = 0;
    for (let j = 0; j < t.length && i < q.length; j++) {
      if (t[j] === q[i]) i++;
      else if (i) gaps++;
    }
    if (i === q.length && q.length >= 2) return Math.max(10, 35 - gaps) + (ws.some((w) => w[0] === q[0]) ? 20 : 0);
    return 0;
  }

  const memo = (fn, cap = 5000) => {
    const cache = new Map();
    return (key) => {
      if (cache.has(key)) return cache.get(key);
      const value = fn(key);
      if (cache.size >= cap) cache.delete(cache.keys().next().value);
      cache.set(key, value);
      return value;
    };
  };

  const host = memo((url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return String(url || "");
    }
  });

  return { score, host, words, memo };
})();

const LinkUsage = (() => {
  const KEY = "et-usage";
  const MAX = 600;
  const DAY = 86400000;
  let opens = null;

  const norm = Rank.memo((url) => {
    try {
      const u = new URL(url);
      return (u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/+$/, "") + u.search).toLowerCase();
    } catch {
      return "";
    }
  });

  function load() {
    if (opens) return opens;
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      opens = Array.isArray(raw) ? raw.filter((o) => Array.isArray(o) && typeof o[0] === "string" && Number.isFinite(o[1])) : [];
    } catch {
      opens = [];
    }
    return opens;
  }

  function record(url) {
    const key = norm(url);
    if (!key || !/^https?:/i.test(String(url))) return;
    const list = load();
    list.push([key, Date.now()]);
    if (list.length > MAX) list.splice(0, list.length - MAX);
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {}
  }

  let cache = null;
  function frecency(url) {
    const now = Date.now();
    if (!cache || now - cache.at > 60000 || cache.n !== load().length) {
      const map = new Map();
      load().forEach(([k, t]) => map.set(k, (map.get(k) || 0) + Math.exp(-(now - t) / (14 * DAY))));
      cache = { at: now, n: load().length, map };
    }
    return cache.map.get(norm(url)) || 0;
  }

  function suggest(limit = 5, when = new Date()) {
    const now = when.getTime();
    const hour = when.getHours() + when.getMinutes() / 60;
    const weekend = (d) => d === 0 || d === 6;
    const today = weekend(when.getDay());
    const votes = new Map();
    const counts = new Map();
    load().forEach(([k, t]) => {
      const d = new Date(t);
      const dh = Math.abs(d.getHours() + d.getMinutes() / 60 - hour);
      const gap = Math.min(dh, 24 - dh);
      const w = Math.exp(-(gap * gap) / 8) * (weekend(d.getDay()) === today ? 1 : 0.4) * Math.exp(-(now - t) / (30 * DAY));
      votes.set(k, (votes.get(k) || 0) + w);
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return [...votes]
      .filter(([k, v]) => counts.get(k) >= 3 && v >= 0.8)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([k]) => k);
  }

  return { record, frecency, suggest, norm };
})();

["click", "auxclick"].forEach((type) =>
  document.addEventListener(
    type,
    (e) => {
      if (type === "auxclick" && e.button !== 1) return;
      const a = e.target.closest?.("a.dock-pin[href], a.et-pb-link[href]");
      if (a) LinkUsage.record(a.href);
    },
    true,
  ),
);

const TopbarFit = (() => {
  let queued = 0;
  function fit() {
    queued = 0;
    const bar = document.querySelector(".et-topbar");
    if (!bar) return;
    bar.style.removeProperty("--ui-scale");
    const base = parseFloat(getComputedStyle(bar).getPropertyValue("--ui-scale")) || 1;
    const k = Math.max(0.75, Math.min(1, window.innerWidth / 1100, window.innerHeight / 720));
    if (k < 1) bar.style.setProperty("--ui-scale", String(Math.round(base * k * 1000) / 1000));
    document.documentElement.style.setProperty("--topbar-fit", String(Math.round(k * 1000) / 1000));
  }
  const queue = () => {
    if (!queued) queued = requestAnimationFrame(fit);
  };
  window.addEventListener("resize", queue, { passive: true });
  document.addEventListener("DOMContentLoaded", queue);
  return { fit: queue };
})();

const BoardGuess = (() => {
  const SKIP = new Set(["www", "com", "org", "net", "co", "io", "app", "the", "and", "for", "with", "your", "you", "home", "page", "http", "https", "html", "index"]);
  const cached = Rank.memo((key) => {
    const cut = key.indexOf("\n");
    return build(key.slice(0, cut), key.slice(cut + 1));
  });
  const tokens = (url, title) => cached(`${url || ""}\n${title || ""}`);
  function build(url, title) {
    const out = new Set();
    let host = "";
    try {
      const u = new URL(url);
      host = u.hostname.replace(/^www\./, "");
      host.split(".").forEach((p) => p.length > 1 && !SKIP.has(p) && out.add(p));
      u.pathname.toLowerCase().split(/[^a-z0-9]+/).forEach((p) => p.length > 2 && !SKIP.has(p) && out.add(p));
    } catch {}
    Rank.words(title).forEach((w) => w.length > 2 && !SKIP.has(w) && out.add(w));
    return { host, set: out };
  }

  function similarity(a, b) {
    if (a.host && a.host === b.host) return 1;
    let shared = 0;
    a.set.forEach((t) => b.set.has(t) && shared++);
    if (!shared) return 0;
    return shared / (a.set.size + b.set.size - shared);
  }

  function best(boards, url, title, k = 3) {
    const item = tokens(url, title);
    if (!item.set.size) return null;
    const near = [];
    (boards || []).forEach((board) =>
      (board.bookmarks || []).forEach((bm) => {
        const s = similarity(item, tokens(bm.url, bm.title));
        if (s > 0) near.push([s, board.id]);
      }),
    );
    if (!near.length) return null;
    near.sort((a, b) => b[0] - a[0]);
    const votes = new Map();
    near.slice(0, k).forEach(([s, id]) => votes.set(id, (votes.get(id) || 0) + s));
    const [id, score] = [...votes].sort((a, b) => b[1] - a[1])[0];
    return score >= 0.25 ? { id, score } : null;
  }

  function findUrl(boards, url) {
    const key = LinkUsage.norm(url);
    if (!key) return null;
    for (const board of boards || [])
      for (const bm of board.bookmarks || []) if (LinkUsage.norm(bm.url) === key) return { board, bm };
    return null;
  }

  return { best, findUrl, tokens };
})();

document.addEventListener("keydown", (e) => {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (document.body.classList.contains("grid-arranging")) return;
  const from = document.activeElement?.closest?.(".dock-pin, .et-board-tile-open, .et-board-chip");
  if (!from) return;
  const group = from.matches(".dock-pin") ? "#homePinned .dock-pin" : from.matches(".et-board-chip") ? ".et-board-chip" : ".et-board-tile-open";
  const a = from.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best = null;
  let bestScore = Infinity;
  document.querySelectorAll(group).forEach((el) => {
    if (el === from || !el.offsetParent) return;
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - ax;
    const dy = r.top + r.height / 2 - ay;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 1) return;
    const across = Math.abs(dir[0] ? dy : dx);
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  });
  if (!best) return;
  e.preventDefault();
  best.focus({ preventScroll: false });
  best.scrollIntoView({ block: "nearest", inline: "nearest" });
});
