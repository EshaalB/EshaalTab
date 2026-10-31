"use strict";

const PinnedBoards = (() => {
  const MAX_PINNED = 2;
  const WARM_DELAY = 380;
  const WARM_GRACE = 600;
  let activeId = null;
  let bound = false;
  let anchor = null;
  let hoverTimer = null;
  let leaveTimer = null;
  let closedAt = 0;
  let hoverMuted = false;

  const panelEl = () => $("pinnedBoardsPanel");
  const pinned = () => BoardManager.getAll().filter((b) => b.pinnedToHome);
  const enabled = () =>
    StorageManager.getSettings().widgets?.pinnedBoards === true;

  const isPinned = (id) => !!BoardManager.find(id)?.pinnedToHome;

  const shown = () => pinned().slice(0, MAX_PINNED);

  function togglePin(id) {
    const board = BoardManager.find(id);
    if (!board) return null;
    if (!board.pinnedToHome && pinned().length >= MAX_PINNED) {
      ToastSystem.info(`You can pin up to ${MAX_PINNED} boards. Unpin one first.`);
      return null;
    }
    if (board.pinnedToHome) delete board.pinnedToHome;
    else {
      board.pinnedToHome = true;
      const s = StorageManager.getSettings();
      if (s.widgets.pinnedBoards !== true) {
        s.widgets.pinnedBoards = true;
        StorageManager.saveSettings();
      }
    }
    StorageManager.save();
    render();
    return !!board.pinnedToHome;
  }

  const isOpen = () => !!panelEl()?.classList.contains("open");

  function render() {
    if (!enabled()) {
      close();
      renderChips();
      return;
    }
    const list = shown();
    if (!list.some((b) => b.id === activeId)) activeId = list[0]?.id || null;
    renderChips();
    if (isOpen()) paint();
  }

  const LAST_KEY = "et-pb-last";
  const lastId = () => {
    try {
      return localStorage.getItem(LAST_KEY);
    } catch {
      return null;
    }
  };
  const remember = (id) => {
    try {
      localStorage.setItem(LAST_KEY, id);
    } catch {}
  };

  function renderChips() {
    const bar = $("boardChips");
    if (!bar) return;
    const list = enabled() ? shown() : [];
    if (!list.length) {
      bar.replaceChildren();
      bar.hidden = true;
      return;
    }
    const board = list.find((b) => b.id === lastId()) || list[0];
    const current = bar.querySelector(".et-board-chip");
    if (current && !bar.hidden && current.dataset.board === board.id && current.querySelector(".et-board-chip-name")?.textContent === board.name) {
      syncChips();
      return;
    }
    const label = list.length > 1 ? `Pinned boards: ${board.name} and ${list.length - 1} more` : `Pinned board: ${board.name}`;
    setSafeHTML(
      bar,
      `<button type="button" class="et-topbar-link et-board-chip" data-popover-trigger="pinned-boards" data-board="${escapeHtml(board.id)}" aria-haspopup="dialog" aria-controls="pinnedBoardsPanel" aria-expanded="false" aria-label="${escapeHtml(label)}"><span class="et-board-chip-name">${escapeHtml(board.name)}</span><svg class="et-board-chip-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`,
    );
    bar.hidden = false;
    syncChips();
  }

  function syncChips() {
    const open = isOpen();
    document.querySelectorAll(".et-board-chip").forEach((c) => {
      const on = open && c === anchor;
      c.classList.toggle("is-open", on);
      c.setAttribute("aria-expanded", String(on));
    });
  }

  function openFrom(chip, focusInside = false) {
    clearTimeout(hoverTimer);
    clearTimeout(leaveTimer);
    activeId = isOpen() ? activeId : lastId() && shown().some((b) => b.id === lastId()) ? lastId() : chip.dataset.board;
    anchor = chip;
    open(focusInside);
  }

  function paintEmpty(panel) {
    const boards = BoardManager.getAll();
    const rows = boards.length
      ? boards
          .map(
            (b) =>
              `<button type="button" class="et-pb-pick-row" data-act="pin" data-board="${escapeHtml(b.id)}"><span class="et-pb-pick-name">${escapeHtml(b.name)}</span><span class="et-pb-pick-meta">Pin</span></button>`,
          )
          .join("")
      : `<button type="button" class="et-pb-pick-row" data-act="go-boards"><span class="et-pb-pick-name">Go to Boards</span></button>`;
    setSafeHTML(
      panel,
      `
      <div class="et-pb-head"><div class="et-pb-title">Pin a board</div></div>
      <div class="et-pb-intro">${boards.length ? "Pinned boards open right here on Home." : "Make a board first, then pin it here."}</div>
      <div class="et-pb-pick">${rows}</div>`,
    );
  }

  function paint() {
    const panel = panelEl();
    const list = shown();
    if (!panel) return;
    if (!list.length) {
      paintEmpty(panel);
      return;
    }
    const board = list.find((b) => b.id === activeId) || list[0];
    activeId = board.id;

    const tabs = list
      .map((b) => {
        const on = b.id === board.id;
        return `<button type="button" class="et-pb-tab${on ? " is-active" : ""}" role="tab" id="pbTab-${escapeHtml(b.id)}" aria-selected="${on}" aria-controls="pbGrid" tabindex="${on ? 0 : -1}" data-board="${escapeHtml(b.id)}">${escapeHtml(b.name)}</button>`;
      })
      .join("");

    const links = board.bookmarks || [];
    const grid = links.length
      ? links
          .map(
            (bm) => `
        <a class="et-pb-link" href="${escapeHtml(safeHref(bm.url))}">
          <img class="et-pb-fav" ${faviconAttr(bm.url)} alt="" width="22" height="22" />
          <span class="et-pb-name">${escapeHtml(bm.title || bm.url)}</span>
        </a>`,
          )
          .join("")
      : `<div class="et-pb-empty">No links on this board yet.</div>`;

    setSafeHTML(
      panel,
      `
      <div class="et-pb-head">
        <div class="et-pb-tabs" role="tablist" aria-label="Pinned boards">${tabs}</div>
        <button type="button" class="et-pb-edit" data-act="edit" data-tooltip="Edit on Boards" aria-label="Edit ${escapeHtml(board.name)} on Boards">${icon("edit", 16)}</button>
      </div>
      <div class="et-pb-grid" id="pbGrid" role="tabpanel" aria-labelledby="pbTab-${escapeHtml(board.id)}">${grid}</div>`,
    );
    wireFavicons(panel);
  }

  function open(focusInside = false) {
    const panel = panelEl();
    if (!anchor?.isConnected) anchor = document.querySelector(".et-board-chip") || document.querySelector('.et-main-tab[data-tab="boards"]');
    if (!anchor || !panel) return;
    const warm = isOpen();
    PopoverRegistry.closeAll("pinned-boards");
    paint();
    panel.classList.toggle("is-instant", warm || Date.now() - closedAt < WARM_GRACE);
    panel.classList.add("open");
    const width = Math.min(480, window.innerWidth - 48);
    PopoverRegistry.position(panel, anchor, { width });
    const r = anchor.getBoundingClientRect();
    const left = r.left + r.width / 2 - width / 2;
    panel.style.left = `${Math.round(Math.max(8, Math.min(left, window.innerWidth - width - 8)))}px`;
    syncChips();
    if (focusInside)
      panel.querySelector(".et-pb-tab.is-active, .et-pb-pick-row")?.focus();
  }

  function close(returnFocus = false) {
    const panel = panelEl();
    clearTimeout(hoverTimer);
    clearTimeout(leaveTimer);
    if (!panel?.classList.contains("open")) return;
    panel.classList.remove("open");
    closedAt = Date.now();
    const refocus = returnFocus && anchor?.classList.contains("et-board-chip");
    renderChips();
    if (refocus) anchor = document.querySelector(".et-board-chip");
    if (returnFocus) anchor?.focus();
  }

  function toggle(focusInside = false) {
    if (isOpen()) close();
    else open(focusInside);
  }

  function bindChips() {
    const bar = $("boardChips");
    if (!bar) return;
    const hoverable = matchMedia("(hover: hover)");
    const scheduleClose = () => {
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => {
        if (!bar.matches(":hover") && !panelEl()?.matches(":hover, :focus-within")) close();
      }, 280);
    };
    bar.addEventListener("click", (e) => {
      const chip = e.target.closest(".et-board-chip");
      if (!chip) return;
      if (isOpen() && anchor === chip) {
        hoverMuted = true;
        close();
      } else openFrom(chip, e.detail === 0);
    });
    bar.addEventListener("pointerover", (e) => {
      const chip = e.target.closest(".et-board-chip");
      if (!chip || hoverMuted || !hoverable.matches || e.pointerType !== "mouse") return;
      clearTimeout(leaveTimer);
      if (isOpen() && anchor === chip) return;
      clearTimeout(hoverTimer);
      const warm = isOpen() || Date.now() - closedAt < WARM_GRACE;
      if (warm) openFrom(chip);
      else hoverTimer = setTimeout(() => openFrom(chip), WARM_DELAY);
    });
    bar.addEventListener("pointerleave", (e) => {
      hoverMuted = false;
      if (e.pointerType !== "mouse") return;
      clearTimeout(hoverTimer);
      if (isOpen()) scheduleClose();
    });
    panelEl()?.addEventListener("pointerenter", () => clearTimeout(leaveTimer));
    panelEl()?.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse" && isOpen()) scheduleClose();
    });
  }

  function selectTab(id) {
    activeId = id;
    remember(id);
    paint();
    panelEl()?.querySelector(".et-pb-tab.is-active")?.focus();
  }

  function init() {
    const panel = panelEl();
    if (bound || !panel) return;
    bound = true;

    window.addEventListener("resize", () => close(), { passive: true });

    panel.addEventListener("click", (e) => {
      if (e.target.closest(".et-pb-tab, .et-pb-pick-row")) e.stopPropagation();
      const pick = e.target.closest('[data-act="pin"]');
      if (pick) {
        if (togglePin(pick.dataset.board)) {
          activeId = pick.dataset.board;
          paint();
          panel.querySelector(".et-pb-tab.is-active")?.focus();
        }
        return;
      }
      if (e.target.closest('[data-act="go-boards"]')) {
        close();
        ViewController.show("boards");
        return;
      }
      const tab = e.target.closest(".et-pb-tab");
      if (tab) {
        selectTab(tab.dataset.board);
        return;
      }
      if (e.target.closest('[data-act="edit"]')) {
        const id = activeId;
        close();
        ViewController.show("boards");
        BoardRenderer.reveal(id);
        return;
      }

      if (e.target.closest(".et-pb-link")) close();
    });

    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(true);
        return;
      }
      const tab = e.target.closest?.(".et-pb-tab");
      if (tab && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const tabs = [...panel.querySelectorAll(".et-pb-tab")];
        const i = tabs.indexOf(tab);
        const n =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? tabs.length - 1
              : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        selectTab(tabs[n].dataset.board);
        return;
      }
      if (tab && e.key === "ArrowDown") {
        e.preventDefault();
        panel.querySelector(".et-pb-link")?.focus();
        return;
      }

      const link = e.target.closest?.(".et-pb-link");
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key];
      if (link && step) {
        e.preventDefault();
        const links = [...panel.querySelectorAll(".et-pb-link")];
        const next = links[links.indexOf(link) + step];
        if (next) next.focus();
        else if (step < 0) panel.querySelector(".et-pb-tab.is-active")?.focus();
      }
    });

    PopoverRegistry.register("pinned-boards", panelEl, () => close());
    bindChips();
    render();
  }

  return {
    init,
    render,
    open,
    close,
    toggle,
    togglePin,
    isPinned,
    isOpen,
    enabled,
    MAX_PINNED,
  };
})();
