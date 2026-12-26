"use strict";

const SearchRenderer = (() => {
  const overlay = $("searchOverlay");
  const input = $("searchInput");
  const resultsContainer = $("searchResults");
  const searchSideBtn = $("searchSideBtn");
  let selIndex = -1;

  function selectAt(items, index, scroll = true) {
    if (!items.length) return;
    selIndex = Math.max(0, Math.min(items.length - 1, index));
    items.forEach((it, i) => {
      const on = i === selIndex;
      it.classList.toggle("kb-active", on);
      it.setAttribute("aria-selected", String(on));
    });
    if (scroll) items[selIndex].scrollIntoView({ block: "nearest" });
  }

  function moveSel(items, dir) {
    if (!items.length) return;
    const next =
      selIndex < 0
        ? dir > 0
          ? 0
          : items.length - 1
        : (selIndex + dir + items.length) % items.length;
    selectAt(items, next);
  }

  function init() {
    let onInputKey = () => {};

    if (searchSideBtn) {
      searchSideBtn.addEventListener("click", open);
    }

    if (input) {
      let deb = null;
      input.addEventListener("input", () => {
        clearTimeout(deb);
        deb = setTimeout(() => performSearch(input.value), 80);
      });

      onInputKey = (e) => {
        const items = [
          ...resultsContainer.querySelectorAll(".search-result-item"),
        ];
        if (e.key === "ArrowDown") {
          e.preventDefault();
          moveSel(items, 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          moveSel(items, -1);
        } else if (e.key === "PageDown" || e.key === "PageUp") {
          e.preventDefault();
          if (items.length)
            selectAt(items, (selIndex < 0 ? 0 : selIndex) + (e.key === "PageDown" ? 5 : -5));
        } else if ((e.ctrlKey || e.metaKey) && (e.key === "Home" || e.key === "End")) {
          e.preventDefault();
          if (items.length) selectAt(items, e.key === "Home" ? 0 : items.length - 1);
        } else if (e.key === "Enter") {
          e.preventDefault();
          (items[selIndex] || items[0])?.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              ctrlKey: e.ctrlKey,
              metaKey: e.metaKey,
              shiftKey: e.shiftKey,
            }),
          );
        }
      };
      input.addEventListener("keydown", (e) => onInputKey(e));
    }

    if (overlay) {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay && !gestureStartedIn(overlay.firstElementChild))
          close();
      });
    }

    if (resultsContainer) {
      resultsContainer.addEventListener(
        "pointermove",
        (e) => {
          const row = e.target.closest?.(".search-result-item");
          if (!row) return;
          const items = [...resultsContainer.querySelectorAll(".search-result-item")];
          const i = items.indexOf(row);
          if (i >= 0 && i !== selIndex) selectAt(items, i, false);
        },
        { passive: true },
      );

      resultsContainer.addEventListener("auxclick", (e) => {
        if (e.button !== 1) return;
        const item = e.target.closest(".search-result-item[data-url]");
        if (!item) return;
        e.preventDefault();
        item.dispatchEvent(
          new MouseEvent("click", { bubbles: true, ctrlKey: true }),
        );
      });
    }

    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen()) close();
        else open(true);
      } else if (isOpen()) {
        if (
          input &&
          document.activeElement !== input &&
          ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Enter"].includes(e.key) &&
          !e.target.closest?.("button, a, input, textarea, select")
        ) {
          input.focus({ preventScroll: true });
          onInputKey(e);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        } else if (
          document.activeElement !== input &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.length === 1
        ) {
          if (input) {
            input.focus({ preventScroll: true });
          }
        }
      }
    });
  }

  function isOpen() {
    return (
      overlay &&
      (overlay.classList.contains("open") ||
        overlay.classList.contains("active"))
    );
  }

  function open(fromKey = false) {
    if (!overlay) return;
    overlay.classList.toggle("is-instant", fromKey === true);
    overlay.classList.add("open");
    overlay.classList.add("active");
    if (input) input.value = "";
    performSearch("");

    const doFocus = () => {
      if (input && isOpen()) {
        input.focus({ preventScroll: true });
      }
    };

    doFocus();
    requestAnimationFrame(doFocus);
    setTimeout(doFocus, 50);
  }

  function close() {
    if (overlay) {
      overlay.classList.remove("open");
      overlay.classList.remove("active");
    }
  }

  function performSearch(query) {
    if (!resultsContainer) return;
    selIndex = -1;

    const trimmed = query.trim();

    if (trimmed.startsWith("/")) {
      const COMMANDS = [
        {
          cmd: "/focus",
          label: "Start a focus session",
          desc: "Open the Pomodoro timer",
          action: () => {
            close();
            PomodoroMode.enter();
          },
        },
        {
          cmd: "/mode",
          label: "Switch colour mode",
          desc: "Toggle between light and dark",
          action: () => {
            close();
            const s = StorageManager.getSettings();
            const next = window.SettingsShared.resolveMode() === "light" ? "dark" : "light";
            SettingsRenderer.setMode(next);
            ToastSystem.success(`${next === "light" ? "Light" : "Dark"} mode`);
          },
        },
        {
          cmd: "/new",
          label: "Create a board",
          desc: "Add a bookmark board",
          action: () => {
            close();
            ViewController.show("boards");
            showPrompt("New board", "Board name", "Bookmarks", (val) => {
              if (val) BoardRenderer.addBoardAtRight(val);
            });
          },
        },
        {
          cmd: "/notes",
          label: "Open Notepad",
          desc: "Notes, tasks and snippets",
          action: () => {
            close();
            ViewController.show("notes");
          },
        },
        {
          cmd: "/stash",
          label: "Stash open tabs",
          desc: "Save this window’s tabs to a board, then close them",
          action: async () => {
            close();
            await TabStash.stashCurrentWindow(true);
          },
        },
        {
          cmd: "/wall",
          label: "Change wallpaper",
          desc: "Open the wallpaper controls",
          action: () => {
            close();
            SettingsRenderer.openSideSheet("wallpaper");
          },
        },
        {
          cmd: "/import",
          label: "Import bookmarks",
          desc: "Import from Chrome, CSV or JSON",
          action: () => {
            close();
            SettingsRenderer.openSideSheet("data");
          },
        },
        {
          cmd: "/widgets",
          label: "Manage widgets",
          desc: "Choose what appears on Home",
          action: () => {
            close();
            SettingsRenderer.openSideSheet("home");
          },
        },
        {
          cmd: "/settings",
          label: "Open settings",
          desc: "Theme, widgets, data and help",
          action: () => {
            close();
            SettingsRenderer.openSideSheet(null);
          },
        },
        {
          cmd: "/home",
          label: "Go to Home",
          desc: "Clock, pinned links and tasks",
          action: () => {
            close();
            ViewController.show("home");
          },
        },
        {
          cmd: "/boards",
          label: "Go to Boards",
          desc: "Every board you have made",
          action: () => {
            close();
            ViewController.show("boards");
          },
        },
        {
          cmd: "/sessions",
          label: "Saved sessions",
          desc: "Windows and workspaces you saved",
          action: () => {
            close();
            SessionsRenderer.open();
          },
        },
        {
          cmd: "/snapshot",
          label: "Workspace snapshots",
          desc: "Save the tabs open now under a name, or restore a set",
          action: () => {
            close();
            SessionsRenderer.open("workspaces");
            document.getElementById("workspaceName")?.focus();
          },
        },
        {
          cmd: "/tasks",
          label: "All tasks",
          desc: "Every open task, in your order",
          action: () => {
            close();
            HomeRenderer.openTodoModal();
          },
        },
        {
          cmd: "/pinned",
          label: "Pinned boards",
          desc: "Open the boards pinned to Home",
          action: () => {
            close();
            ViewController.show("home");
            PinnedBoards.open(true);
          },
        },
        {
          cmd: "/engines",
          label: "Search engines",
          desc: "Choose which engines the search bar offers",
          action: () => {
            close();
            SettingsRenderer.openSideSheet("search");
          },
        },
        {
          cmd: "/weather",
          label: "Set weather city",
          desc: "Show the weather on Home",
          action: () => {
            close();
            ViewController.show("home");
            document.getElementById("weatherWidget")?.click();
          },
        },
        {
          cmd: "/performance",
          label: "Toggle performance mode",
          desc: "Fewer effects on slower machines",
          action: () => {
            close();
            const s = StorageManager.getSettings();
            s.performanceMode = !s.performanceMode;
            StorageManager.saveSettings();
            SettingsRenderer.applyTheme();
            ToastSystem.success(`Performance mode ${s.performanceMode ? "on" : "off"}`);
          },
        },
        {
          cmd: "/export",
          label: "Export a backup",
          desc: "Save everything as a JSON file",
          action: async () => {
            close();
            await StorageManager.exportJSON();
          },
        },
        {
          cmd: "/keys",
          label: "Keyboard shortcuts",
          desc: "Every shortcut in one place",
          action: () => {
            close();
            SettingsRenderer.openSideSheet("help");
          },
        },
      ];

      const matchCmds = COMMANDS.filter(
        (c) =>
          c.cmd.toLowerCase().includes(trimmed.toLowerCase()) ||
          c.label.toLowerCase().includes(trimmed.toLowerCase()),
      );

      setSafeHTML(
        resultsContainer,
        matchCmds
          .map(
            (c) => `
        <div class="search-result-item command-item" data-cmd="${c.cmd}">
          <div class="sr-cmd-icon">/</div>
          <div class="sr-info">
            <div class="sr-title">${escapeHtml(c.label)}</div>
            <div class="sr-sub">${escapeHtml(c.desc)}</div>
          </div>
          <span class="sr-kbd">${c.cmd}</span>
        </div>
      `,
          )
          .join(""),
      );

      resultsContainer.querySelectorAll(".command-item").forEach((el, i) => {
        el.addEventListener("click", () => matchCmds[i].action());
      });
      const items = [
        ...resultsContainer.querySelectorAll(".search-result-item"),
      ];
      if (items.length) {
        selIndex = 0;
        items[0].classList.add("kb-active");
      }
      return;
    }

    if (trimmed === "#") {
      setSafeHTML(
        resultsContainer,
        `
        <div class="search-hint">
          Type a tag name after <strong class="cmd-chip">#</strong> to filter bookmarks.
        </div>
      `,
      );
      return;
    }

    if (!trimmed && LinkUsage.suggest(1).length) {
      renderMixed("", ++searchToken);
      return;
    }

    if (!trimmed) {
      setSafeHTML(
        resultsContainer,
        `
        <div class="search-hint">
          Type <strong class="cmd-chip">/</strong> for commands, <strong class="cmd-chip">@</strong> to search only your boards, or <strong class="cmd-chip">#</strong> for a tag.
        </div>
      `,
      );
      return;
    }

    const token = ++searchToken;

    if (trimmed.startsWith("@")) renderMixed(trimmed.slice(1).trim(), token, "boards");
    else renderMixed(trimmed, token);
  }

  let searchToken = 0;

  function rowHtml(it, kind) {
    const tabAttrs =
      kind === "tab"
        ? ` data-tabid="${it.tabId}" data-winid="${it.windowId}"`
        : "";
    const badge =
      kind === "tab"
        ? ""
        : kind === "history"
          ? ""
          : it.boardId
            ? `<button type="button" class="sr-badge sr-badge-dim sr-board-link" data-show-board="${escapeHtml(it.boardId)}" aria-label="Show on ${escapeHtml(it.boardName)} board" title="Show on board">${escapeHtml(it.boardName)}</button>`
            : "";
    return `
      <div class="search-result-item" data-act="${kind}" data-url="${escapeHtml(safeHref(it.url))}"${tabAttrs}>
        <img class="sr-favicon" ${faviconAttr(it.url)} alt="" />
        <div class="sr-info">
          <div class="sr-title">${escapeHtml(it.title)}</div>
          <div class="sr-sub">${escapeHtml(it.subtitle || it.url)}</div>
        </div>
        ${badge}
      </div>`;
  }

  function actionRowHtml(it) {
    const glyph =
      it.kind === "url"
        ? '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>'
        : '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>';
    const urlAttr = it.url ? ` data-url="${escapeHtml(safeHref(it.url))}"` : "";
    const sub = it.subtitle || it.url;
    return `
      <div class="search-result-item" data-act="${it.kind}"${urlAttr}>
        <span class="sr-action-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg></span>
        <div class="sr-info">
          <div class="sr-title">${escapeHtml(it.title)}</div>
          ${sub ? `<div class="sr-sub">${escapeHtml(sub)}</div>` : ""}
        </div>
      </div>`;
  }

  function noteRowHtml(it) {
    return `
      <div class="search-result-item" data-act="note" data-note-id="${escapeHtml(it.id || "")}">
        <span class="sr-action-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg></span>
        <div class="sr-info">
          <div class="sr-title">${escapeHtml(it.title || "Notepad")}</div>
          <div class="sr-sub">${it.snippet}</div>
        </div>
      </div>`;
  }
  function boardRowHtml(b) {
    const n = (b.bookmarks || []).length;
    const colour = /^#[0-9a-f]{6}$/i.test(b.color || "")
      ? b.color
      : "var(--accent-color)";
    return `
      <div class="search-result-item" data-act="board" data-board-id="${escapeHtml(b.id)}">
        <span class="sr-board-dot" style="background:${colour}" aria-hidden="true"></span>
        <div class="sr-info">
          <div class="sr-title">${escapeHtml(b.name)}</div>
          <div class="sr-sub">${n} link${n === 1 ? "" : "s"}</div>
        </div>
      </div>`;
  }

  function sessionRowHtml(it) {
    const n = it.tabs.length;
    return `
      <div class="search-result-item" data-act="session" data-session-id="${escapeHtml(it.id)}">
        <span class="sr-action-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/></svg></span>
        <div class="sr-info">
          <div class="sr-title">${escapeHtml(SessionManager.displayName(it))}</div>
          <div class="sr-sub">${n} tab${n === 1 ? "" : "s"} · ${escapeHtml(it.tabs.slice(0, 3).map((t) => t.title || t.url).join(", "))}</div>
        </div>
      </div>`;
  }
  function buildSnippet(text, term) {
    const idx = text.toLowerCase().indexOf(term.toLowerCase());
    if (idx < 0) return escapeHtml(text.slice(0, 80));
    const start = Math.max(0, idx - 30);
    const end = Math.min(text.length, idx + term.length + 30);
    const before = escapeHtml(text.slice(start, idx));
    const match = escapeHtml(text.slice(idx, idx + term.length));
    const after = escapeHtml(text.slice(idx + term.length, end));
    return `${start > 0 ? "…" : ""}${before}<strong>${match}</strong>${after}${end < text.length ? "…" : ""}`;
  }

  const itemKey = (el) => el.dataset.url || el.dataset.noteId || el.dataset.boardId || el.dataset.act || "";

  const noteTexts = new Map();
  function noteText(n) {
    const hit = noteTexts.get(n.id);
    if (hit && hit.at === n.updatedAt && hit.src === n.text) return hit.text;
    const text = NoteHTML.toText(n.text || "");
    noteTexts.set(n.id, { at: n.updatedAt, src: n.text, text });
    return text;
  }

  async function renderMixed(trimmed, token, scope = "all", remote = null) {
    const boardsOnly = scope === "boards";
    if (!remote && !boardsOnly && trimmed) {
      const pending = Promise.all([BrowserSearch.tabs(trimmed), BrowserSearch.history(trimmed)]);
      renderMixed(trimmed, token, scope, [[], []]);
      const got = await pending.catch(() => [[], []]);
      if (token === searchToken && isOpen() && (got[0].length || got[1].length)) renderMixed(trimmed, token, scope, got);
      return;
    }
    const [openTabs, hist] = remote || [[], []];
    if (token !== searchToken || !isOpen()) return;
    const prev = remote ? resultsContainer.querySelectorAll(".search-result-item")[selIndex] : null;
    const prevKey = prev ? itemKey(prev) : "";

    const bookmarks = trimmed ? BookmarkManager.searchAll(trimmed) : [];
    const q = trimmed.toLowerCase();
    const boardHits = BoardManager.getAll()
      .filter((b) => !q || b.name.toLowerCase().includes(q))
      .slice(0, boardsOnly ? 20 : 4);

    const seen = new Set([
      ...openTabs.map((t) => t.url),
      ...bookmarks.map((b) => b.url),
    ]);
    const history = hist.filter((h) => !seen.has(h.url));

    const looksLikeUrl =
      !/\s/.test(trimmed) &&
      (/^https?:\/\//i.test(trimmed) ||
        /^localhost(:\d+)?(\/.*)?$/i.test(trimmed) ||
        /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(trimmed));
    const goItems =
      !boardsOnly && looksLikeUrl
        ? [
            {
              kind: "url",
              title: `Open ${trimmed}`,
              url: /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
            },
          ]
        : [];
    const webItems =
      !boardsOnly && trimmed
        ? [
            {
              kind: "web",
              title: `Search the web for "${trimmed}"`,
              subtitle: `With ${WidgetsRenderer.engineName()}`,
            },
          ]
        : [];

    const noteHits =
      !boardsOnly && typeof NotesManager !== "undefined"
        ? NotesManager.list()
            .map((n) => {
              const body = noteText(n);
              const title = NotesManager.titleOf(n);
              const score = Math.max(Rank.score(trimmed, title) + 10, body.toLowerCase().includes(trimmed.toLowerCase()) ? 50 : 0);
              return { n, title, score };
            })
            .filter((h) => trimmed && h.score > 10)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map(({ n, title }) => ({
              id: n.id,
              title,
              snippet: buildSnippet(noteText(n), trimmed),
            }))
        : [];
    const suggested = [];
    if (!trimmed && !boardsOnly) {
      const byKey = new Map();
      BoardManager.getAll().forEach((b) => (b.bookmarks || []).forEach((bm) => {
        const k = LinkUsage.norm(bm.url);
        if (k && !byKey.has(k)) byKey.set(k, { bm, board: b });
      }));
      LinkUsage.suggest(5).forEach((k) => {
        const hit = byKey.get(k);
        if (hit) suggested.push({ title: hit.bm.title || Rank.host(hit.bm.url), url: hit.bm.url, subtitle: Rank.host(hit.bm.url), boardId: hit.board.id, boardName: hit.board.name });
      });
    }
    const sections = [
      { label: "Suggested now", kind: "bookmark", items: suggested },
      { label: "Go to", kind: "action", items: goItems },
      ...(boardsOnly ? [{ label: "Boards", kind: "board", items: boardHits }] : []),
      { label: "Open tabs", kind: "tab", items: openTabs },
      {
        label: "Links",
        kind: "bookmark",
        items: bookmarks.map((b) => ({
          title: b.title,
          url: b.url,
          boardId: b.boardId,
          boardName: b.boardName,
        })),
      },
      ...(boardsOnly ? [] : [{ label: "Boards", kind: "board", items: boardHits }]),
      {
        label: "Sessions",
        kind: "session",
        items:
          !boardsOnly && typeof SessionManager !== "undefined"
            ? SessionManager.search(trimmed)
            : [],
      },
      {
        label: "Notes",
        kind: "note",
        items: noteHits,
      },
      { label: "History", kind: "history", items: history },
      { label: "Web", kind: "action", items: webItems },
    ].filter((s) => s.items.length && (trimmed || s.items === suggested));

    if (!sections.length) {
      setSafeHTML(
        resultsContainer,
        `<div class="search-no-results">No results for "${escapeHtml(trimmed)}"</div>`,
      );
      return;
    }

    setSafeHTML(
      resultsContainer,
      sections
        .map(
          (sec) =>
            `<div class="search-section-label">${sec.label}</div>` +
            sec.items
              .map((it) =>
                sec.kind === "action"
                  ? actionRowHtml(it)
                  : sec.kind === "board"
                  ? boardRowHtml(it)
                  : sec.kind === "note"
                  ? noteRowHtml(it)
                  : sec.kind === "session"
                    ? sessionRowHtml(it)
                    : rowHtml(it, sec.kind),
              )
              .join(""),
        )
        .join(""),
    );

    const items = [...resultsContainer.querySelectorAll(".search-result-item")];
    const keep = prevKey ? items.findIndex((el) => itemKey(el) === prevKey) : -1;
    if (keep >= 0) selIndex = keep;

    if (items.length) selectAt(items, selIndex < 0 ? 0 : selIndex, false);
    else selIndex = -1;

    wireFavicons(resultsContainer);
    resultsContainer.querySelectorAll(".search-result-item").forEach((el) => {
      el.addEventListener("click", (e) => {
        const home = e.target.closest("[data-show-board]");
        if (home) {
          close();
          ViewController.show("boards");
          BoardRenderer.reveal(home.dataset.showBoard);
          return;
        }
        if (el.dataset.act === "tab" && HAS_EXT && EXT.tabs) {
          const tabId = parseInt(el.dataset.tabid),
            winId = parseInt(el.dataset.winid);
          try {
            EXT.tabs.update(tabId, { active: true });
            if (!isNaN(winId) && EXT.windows)
              EXT.windows.update(winId, { focused: true });
          } catch {
            window.location.assign(el.dataset.url);
          }
        } else if (el.dataset.act === "note") {
          close();
          ViewController.show("notes");
          const noteId = el.dataset.noteId;
          if (noteId && noteId !== NotesManager.getActiveId())
            NotesRenderer.switchTo(noteId);
          $("notesArea")?.focus();
          return;
        } else if (el.dataset.act === "board") {
          close();
          ViewController.show("boards");
          BoardRenderer.reveal(el.dataset.boardId);
          return;
        } else if (el.dataset.act === "session") {
          close();
          SessionsRenderer.open();
          return;
        } else if (el.dataset.act === "web") {
          close();
          WidgetsRenderer.searchWeb(trimmed, e.ctrlKey || e.metaKey || e.shiftKey);
          return;
        } else {
          LinkUsage.record(el.dataset.url);
          if (e.ctrlKey || e.metaKey || e.shiftKey)
            window.open(el.dataset.url, "_blank", "noopener");
          else window.location.assign(el.dataset.url);
        }
        close();
      });
    });
  }

  return { init, open, close, isOpen };
})();
