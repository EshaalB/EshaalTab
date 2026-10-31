"use strict";

var $ = window.$ || ((id) => document.getElementById(id));

function collectBoards(d) {
  if (!d) return [];
  if (Array.isArray(d.boards))
    return d.boards.filter((b) => (b.type || "links") === "links");
  if (Array.isArray(d.pages)) {
    const out = [];
    d.pages.forEach((p) =>
      (p.boards || []).forEach((b) => {
        if ((b.type || "links") === "links") out.push(b);
      }),
    );
    return out;
  }
  return [];
}

function applyPopupTheme(settings) {
  const s = settings || {};
  const root = document.documentElement.style;
  const raw = String(s.accentColor || "");
  const accent = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)
    ? raw
    : /^#[0-9a-f]{8}$/i.test(raw)
      ? raw.slice(0, 7)
      : DEFAULT_ACCENT;
  let live = null;
  try {
    live = JSON.parse(localStorage.getItem("et_popup_theme") || "null");
  } catch {}
  const light =
    typeof live?.light === "boolean"
      ? live.light
      : s.mode === "light" ||
        (s.mode === "system" &&
          !window.matchMedia("(prefers-color-scheme: dark)").matches);

  document.documentElement.style.colorScheme = light ? "light" : "dark";

  root.setProperty("--accent-color", accent);
  root.setProperty("--accent-contrast", Contrast.ink(accent));
  root.setProperty("--accent-fill", accent);
  root.setProperty("--accent-ink", Contrast.readable(accent, light ? "#ffffff" : "#161b22"));
  if (live?.accent) {
    root.setProperty("--accent-color", live.accent);
    if (live.contrast) root.setProperty("--accent-contrast", live.contrast);
    if (live.ink) root.setProperty("--accent-ink", live.ink);
    root.setProperty("--accent-fill", live.fill || live.accent);
  }
  const shape = cornerStyle(s.cornerRadius || "8px");
  Object.entries(shape.vars).forEach(([k, v]) => root.setProperty(k, v));
  root.setProperty("--radius", shape.vars["--r-sm"]);
  root.setProperty("--ok", light ? "#15803d" : "#4ade80");
  root.setProperty("--bad", light ? "#b91c1c" : "#f87171");
  root.setProperty("--bg", light ? "#f8fafc" : "#0b0f17");
  root.setProperty("--page-bg", light ? "#f8fafc" : "#0b0f17");
  root.setProperty("--surface-base", light ? "#ffffff" : "#111827");
  root.setProperty("--surface-card", light ? "#ffffff" : "#111827");
  root.setProperty("--surface-2", light ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.06)");
  root.setProperty("--surface-3", light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)");
  root.setProperty("--border-soft", light ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.12)");
  root.setProperty("--border-strong", light ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.22)");
  root.setProperty("--text", light ? "#0d1117" : "#ffffff");
  root.setProperty(
    "--text-dim",
    light ? "rgba(13,17,23,0.6)" : "rgba(255,255,255,0.6)",
  );
  root.setProperty(
    "--line",
    light ? "rgba(13,17,23,0.07)" : "rgba(255,255,255,0.07)",
  );
  root.setProperty(
    "--field",
    light ? "rgba(13,17,23,0.04)" : "rgba(255,255,255,0.07)",
  );
  root.setProperty(
    "--field-line",
    light ? "rgba(13,17,23,0.14)" : "rgba(255,255,255,0.14)",
  );

  const panelRgb = light ? "255, 255, 255" : "22, 27, 34";
  const menuLine = light ? "rgba(13,17,23,0.12)" : "rgba(255,255,255,0.12)";
  root.setProperty("--panel-rgb", panelRgb);
  root.setProperty("--panel-solid", `rgb(${panelRgb})`);
  root.setProperty("--panel-border", menuLine);
  root.setProperty("--menu-bg", `rgb(${panelRgb})`);
  root.setProperty("--menu-border", menuLine);
  root.setProperty(
    "--menu-hover",
    light ? "rgba(13,17,23,0.06)" : "rgba(255,255,255,0.08)",
  );
  root.setProperty(
    "--e3",
    light
      ? "0 12px 28px -8px rgba(15,23,42,0.18)"
      : "0 12px 28px -8px rgba(0,0,0,0.6)",
  );
  if (s.cornerRadius) {
    root.setProperty(
      "--radius",
      s.cornerRadius === "9999px" ? "999px" : s.cornerRadius,
    );
  } else {
    root.setProperty("--radius", "8px");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const tabTitleEl = $("tabTitle");
  const tabUrlEl = $("tabUrl");
  const tabFaviconEl = $("tabFavicon");
  const boardSelectContainer = $("boardSelectContainer");
  const saveBtn = $("saveBtn");
  const successMsg = $("successMsg");

  let activeTab = null;

  const manualFields = $("manualFields");
  const manualTitle = $("manualTitle");
  const manualUrl = $("manualUrl");
  const enableManual = (why, prefillTitle, prefillUrl) => {
    manualFields.style.display = "block";
    tabTitleEl.textContent = why;
    tabUrlEl.textContent = "Enter the page details below";
    if (prefillTitle) manualTitle.value = prefillTitle;
    if (prefillUrl && /^https?:\/\//i.test(prefillUrl))
      manualUrl.value = prefillUrl;
  };

  if (HAS_EXT && EXT.tabs) {
    try {
      const [tab] = await EXT.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        enableManual("No active tab found");
      } else if (!/^https?:\/\//i.test(tab.url || "")) {
        enableManual(
          "This page can’t be saved automatically",
          tab.title || "",
          "",
        );
      } else {
        activeTab = tab;
        tabTitleEl.textContent = tab.title || tab.url;
        tabUrlEl.textContent = tab.url || "";

        const { src, fallbacks } = faviconSrcSet(tab.url || "");
        const primary = tab.favIconUrl || src;
        const allFallbacks = tab.favIconUrl ? [src, ...fallbacks] : fallbacks;
        tabFaviconEl.src = primary;
        tabFaviconEl.style.display = "";
        tabFaviconEl.setAttribute("data-fav", "");
        tabFaviconEl.setAttribute("data-fav-url", tab.url || "");
        tabFaviconEl.setAttribute(
          "data-fav-fallbacks",
          allFallbacks.filter((f) => f !== primary).join("|"),
        );
        wireFavicons(tabFaviconEl);
      }
    } catch (e) {
      enableManual("Couldn’t read the current tab");
    }
  } else {
    enableManual("Tab access unavailable");
  }

  let localData = null,
    localSettings = null,
    localStashes = null;
  if (HAS_EXT && EXT.storage) {
    const raw = await EXT.storage.local.get(["data", "settings", "tabStashes", POPUP_QUEUE_KEY]);
    localData = raw.data;
    localSettings = raw.settings;
    if (localData && typeof localData === "object") applyPopupOps(localData, raw[POPUP_QUEUE_KEY]);

    localStashes = Array.isArray(raw.data?.sessions)
      ? raw.data.sessions
      : raw.tabStashes;
  } else {
    try {
      localData = JSON.parse(localStorage.getItem("markmez_data"));
    } catch {}
    try {
      localSettings = JSON.parse(localStorage.getItem("markmez_settings"));
    } catch {}
    try {
      localStashes = JSON.parse(localStorage.getItem("markmez_tab_stashes"));
    } catch {}
  }
  applyPopupTheme(localSettings);

  if (!localData || typeof localData !== "object") localData = { boards: [] };
  if (!Array.isArray(localStashes)) {
    localStashes = Array.isArray(localData.tabStashes)
      ? localData.tabStashes
      : [];
  }

  const boards = collectBoards(localData);
  const options = boards.length
    ? boards.map((b) => ({ value: b.id, label: b.name }))
    : [{ value: "new", label: "Create Inbox Board" }];

  const lastBoardId = localSettings?.lastSavedBoardId;
  const guess = activeTab ? BoardGuess.best(boards, activeTab.url, activeTab.title) : null;
  const saved = activeTab ? BoardGuess.findUrl(boards, activeTab.url) : null;
  const defaultValue =
    saved && options.some((o) => o.value === saved.board.id)
      ? saved.board.id
      : guess && options.some((o) => o.value === guess.id)
        ? guess.id
        : lastBoardId && options.some((o) => o.value === lastBoardId)
          ? lastBoardId
          : options[0].value;

  if (boardSelectContainer) {
    setSafeHTML(
      boardSelectContainer,
      CustomSelect.render({
        id: "boardSelect",
        value: defaultValue,
        options,
      }),
    );
    CustomSelect.init(boardSelectContainer);
  }

  const errorMsg = $("errorMsg");
  if (saved && errorMsg) {
    errorMsg.classList.add("qs-info");
    errorMsg.textContent = `Already saved in ${saved.board.name}.`;
    errorMsg.style.display = "block";
  }
  const fail = (msg) => {
    saving = false;
    saveBtn.disabled = false;
    saveBtn.textContent = "Save";
    errorMsg.classList.remove("qs-info");
    errorMsg.textContent = msg;
    errorMsg.style.display = "block";
  };

  const MAX_STASHES = 20;
  const stashList = $("stashList");

  function fmtStamp(ts) {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function renderStashes() {
    const stashes = localStashes;
    stashList.closest(".qs-stash-section")?.toggleAttribute("hidden", !stashes.length);
    if (!stashes.length) {
      stashList.replaceChildren();
      return;
    }

    const ordered = [...stashes].sort((a, b) => b.ts - a.ts);
    setSafeHTML(
      stashList,
      ordered
        .map((s) => {
          const names = (s.tabs || [])
            .map((t) => t.title || t.url)
            .filter(Boolean);
          const preview =
            names.slice(0, 3).join(", ") +
            (names.length > 3 ? `, +${names.length - 3} more` : "");
          return `
        <div class="qs-stash-item" data-id="${escapeHtml(s.id)}">
          <div class="qs-stash-info">
            <div class="qs-stash-time">${escapeHtml(s.name || fmtStamp(s.ts))} · ${s.tabs.length} tab${s.tabs.length === 1 ? "" : "s"}</div>
            <div class="qs-stash-tabs" title="${escapeHtml(preview)}">${escapeHtml(preview)}</div>
          </div>
          <div class="qs-stash-actions">
            <button class="qs-stash-icon-btn qs-restore-btn" title="Reopen these tabs" aria-label="Reopen these tabs">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><polyline points="21 3 21 9 15 9"/></svg>
            </button>
            <button class="qs-stash-icon-btn qs-del-btn" title="Delete this stash" aria-label="Delete this stash">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
            </button>
          </div>
        </div>`;
        })
        .join(""),
    );
  }

  async function enqueue(op) {
    if (!(HAS_EXT && EXT.storage)) {
      applyPopupOps(localData, [op]);
      localStorage.setItem("markmez_data", JSON.stringify(localData));
      return;
    }
    const bag = await EXT.storage.local.get(POPUP_QUEUE_KEY);
    const queue = Array.isArray(bag[POPUP_QUEUE_KEY]) ? bag[POPUP_QUEUE_KEY] : [];
    queue.push({ ...op, ts: Date.now() });
    await EXT.storage.local.set({ [POPUP_QUEUE_KEY]: queue.slice(-200) });
  }

  stashList?.addEventListener("click", async (e) => {
    const item = e.target.closest(".qs-stash-item");
    if (!item) return;
    const id = item.dataset.id;
    const stashes = localStashes;
    const stash = stashes.find((s) => s.id === id);
    if (!stash) return;

    if (e.target.closest(".qs-restore-btn")) {
      if (!(HAS_EXT && EXT.tabs)) {
        fail("Reopening tabs needs the installed extension.");
        return;
      }
      const btn = e.target.closest(".qs-restore-btn");
      btn.disabled = true;
      try {
        for (const t of stash.tabs) {
          try {
            await EXT.tabs.create({ url: t.url, active: false });
          } catch {}
        }
      } finally {
        btn.disabled = false;
      }
    } else if (e.target.closest(".qs-del-btn")) {
      localStashes = stashes.filter((s) => s.id !== id);
      await enqueue({ type: "unstash", id });
      renderStashes();
    }
  });

  const readLaterBtn = $("readLaterBtn");
  readLaterBtn?.addEventListener("click", async () => {
    const url = activeTab?.url || manualUrl.value.trim();
    const title = activeTab?.title || manualTitle.value.trim() || url;

    if (!/^https?:\/\//i.test(url || "")) {
      fail("This page can’t be saved to read later.");
      return;
    }
    if (!(HAS_EXT && EXT.storage)) {
      fail("Read later needs the installed extension.");
      return;
    }

    readLaterBtn.disabled = true;
    readLaterBtn.textContent = "Saving…";
    try {
      const existing = (localData.readLater || []).some((i) => i && i.url === url);
      await enqueue({ type: "readLater", url, title });
      readLaterBtn.textContent = existing ? "Moved to top ✓" : "Saved ✓";
      setTimeout(() => window.close(), 700);
      return;
    } catch {
      fail("Could not save this page.");
    } finally {
      readLaterBtn.disabled = false;
      if (readLaterBtn.textContent === "Saving…")
        readLaterBtn.textContent = "Read later";
    }
  });

  const stashBtn = $("stashBtn");
  stashBtn?.addEventListener("click", async () => {
    if (!(HAS_EXT && EXT.tabs)) {
      fail("Tab stashing needs the installed extension.");
      return;
    }
    let granted = false;
    try {
      granted = await EXT.permissions.request({ permissions: ["tabs"] });
    } catch {}
    if (!granted) {
      fail("Allow tab access to stash every tab in this window.");
      return;
    }
    stashBtn.disabled = true;
    stashBtn.textContent = "Stashing…";
    try {
      const tabs = (await EXT.tabs.query({ currentWindow: true })).filter(
        (t) => t.url && /^https?:\/\//i.test(t.url) && !t.pinned,
      );
      if (!tabs.length) {
        fail("No web pages are open");
        return;
      }

      const normalize = (u) =>
        String(u || "")
          .trim()
          .toLowerCase()
          .replace(/\/+$/, "");
      const savedUrls = new Set();
      (localData.boards || []).forEach((b) =>
        (b.bookmarks || []).forEach((bm) => savedUrls.add(normalize(bm.url))),
      );
      const dupeCount = tabs.filter((t) =>
        savedUrls.has(normalize(t.url)),
      ).length;

      const entry = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        name: "",
        ts: Date.now(),
        tabs: tabs.map((t) => ({ title: t.title || t.url, url: t.url })),
      };
      localStashes.unshift(entry);
      if (localStashes.length > MAX_STASHES) localStashes.length = MAX_STASHES;
      await enqueue({ type: "stash", session: entry });
      renderStashes();

      const ids = tabs.map((t) => t.id).filter((id) => id != null);
      try {
        if (ids.length) await EXT.tabs.remove(ids);
      } catch {}

      if (dupeCount > 0) {
        errorMsg.classList.add("qs-info");
        errorMsg.textContent = `Stashed ${tabs.length} tab${tabs.length === 1 ? "" : "s"}; ${dupeCount} ${dupeCount === 1 ? "is" : "are"} already saved as bookmark${dupeCount === 1 ? "" : "s"}.`;
        errorMsg.style.display = "block";
      }
    } catch (e) {
      fail("Could not stash tabs.");
    } finally {
      stashBtn.disabled = false;
      stashBtn.textContent = "Stash tabs";
    }
  });

  renderStashes();

  let saving = false;
  saveBtn.addEventListener("click", async () => {
    if (saving) return;
    saving = true;
    const manual = manualFields.style.display !== "none";
    let title, url;

    if (manual) {
      title = manualTitle.value.trim();
      url = manualUrl.value.trim();
      if (!url) {
        fail("Enter a URL to save.");
        return;
      }
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      if (!/^https?:\/\/[^\s.]+\.[^\s]+/i.test(url)) {
        fail("That doesn’t look like a valid URL.");
        return;
      }
      if (!title) title = url;
    } else {
      if (!activeTab || !activeTab.url) {
        fail("No active tab to save.");
        return;
      }
      if (!/^https?:\/\//i.test(activeTab.url)) {
        fail("Only http(s) pages can be saved.");
        return;
      }
      title = activeTab.title || activeTab.url;
      url = activeTab.url;
    }

    errorMsg.classList.remove("qs-info");
    errorMsg.style.display = "none";
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving…";

    const boardSelect = $("boardSelect");
    const boardId = boardSelect ? boardSelect.value : "new";
    const dupe = BoardGuess.findUrl(boards.filter((b) => b.id === boardId), url);
    if (dupe) {
      fail(`Already saved in ${dupe.board.name}.`);
      return;
    }
    const newBookmark = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title,
      url,
    };

    try {
      await enqueue({ type: "bookmark", boardId, bookmark: newBookmark });
    } catch (e) {
      fail("Could not save. Your storage may be full.");
      return;
    }

    saveBtn.style.display = "none";
    successMsg.style.display = "block";
    setTimeout(() => window.close(), 1200);
  });
});
