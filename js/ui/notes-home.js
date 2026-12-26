"use strict";

const NotesRenderer = (() => {
  let bound = false;
  let tabsBound = false;

  let dirty = false;
  let lastEditAt = 0;

  let sessionStart = null;

  let historyIndex = -1;
  let draftBeforeHistory = null;

  function commitSessionToHistory() {
    if (sessionStart === null) return;
    const area = $("notesArea");
    if (area && sessionStart !== readEditor())
      NotesManager.pushHistory(sessionStart);
    sessionStart = null;
  }

  function flushPending() {
    const area = $("notesArea");
    if (!area || !bound || !dirty) return;
    const html = readEditor();
    if (html !== NotesManager.get()) NotesManager.set(html);
    dirty = false;
    commitSessionToHistory();
  }

  function caretOffset(area) {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !area.contains(sel.anchorNode)) return null;
    const probe = document.createRange();
    probe.selectNodeContents(area);
    probe.setEnd(sel.anchorNode, sel.anchorOffset);
    return probe.toString().length;
  }

  function restoreCaret(area, offset) {
    const range = document.createRange();
    const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
    let left = offset;
    let node;
    let placed = false;
    while ((node = walker.nextNode())) {
      if (left <= node.length) {
        range.setStart(node, left);
        placed = true;
        break;
      }
      left -= node.length;
    }
    if (!placed) range.selectNodeContents(area);
    range.collapse(placed);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function syncFromStore() {
    const area = $("notesArea");
    if (!area || !bound) return;
    renderTabs();
    const stored = NotesManager.get();
    if (readEditor() === stored) return;
    const caret = document.activeElement === area ? caretOffset(area) : null;
    writeEditor(stored);
    updateStats(stored);
    markSaved(true);
    dirty = false;
    historyIndex = -1;
    if (caret !== null) restoreCaret(area, caret);
  }

  let truncWarnedAt = 0;
  function warnTruncated() {
    if (Date.now() - truncWarnedAt < 10000) return;
    truncWarnedAt = Date.now();
    ToastSystem.info(
      `Note is full at ${NotesManager.MAX_CHARS.toLocaleString()} characters. The rest was not saved.`,
    );
  }

  function updateStats(stored) {
    const badge = $("notesStatsBadge");
    if (!badge) return;
    const text = NoteHTML.toText(NoteHTML.toEditor(stored)).trim();
    const words = text ? text.split(/\s+/).length : 0;
    badge.textContent = `${words} word${words === 1 ? "" : "s"}`;
  }

  function markSaved(saved) {
    $("notesSaveBtn")?.classList.toggle("is-saved", saved);
  }

  const FONT_MIN = 11;
  const FONT_MAX = 28;

  function fontSize() {
    const n = StorageManager.getSettings().notesFontSize;
    return Number.isFinite(n) ? Math.min(FONT_MAX, Math.max(FONT_MIN, n)) : 15;
  }

  function applyFontSize() {
    const px = fontSize();
    const area = $("notesArea");
    if (area) area.style.setProperty("--notes-font-size", `${px}px`);
    const val = $("notesFontVal");
    if (val) val.textContent = String(px);
  }

  function nudgeFont(delta) {
    const current = fontSize();
    const next = Math.min(FONT_MAX, Math.max(FONT_MIN, current + delta));
    if (next === current) return;
    StorageManager.getSettings().notesFontSize = next;
    StorageManager.saveSettings();
    applyFontSize();
  }

  function readEditor() {
    const area = $("notesArea");
    return area ? NoteHTML.clean(area.innerHTML) : "";
  }

  function writeEditor(stored) {
    const area = $("notesArea");
    if (!area) return;
    setSafeHTML(area, NoteHTML.toEditor(stored));
    repairHeadings(area);
    linkify(area);
    refreshEmpty();
  }

  const URL_SRC = String.raw`\b(?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)\]}'’]`;

  function linkify(root, keepCaret = false) {
    const sel = keepCaret ? getSelection() : null;
    const caretNode = sel?.rangeCount ? sel.focusNode : null;
    const caretOffset = sel?.rangeCount ? sel.focusOffset : 0;
    const probe = new RegExp(URL_SRC, "i");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.parentElement?.closest("a, code, pre") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    const nodes = [];
    while (walker.nextNode()) if (probe.test(walker.currentNode.data)) nodes.push(walker.currentNode);
    let changed = false;
    for (const node of nodes) {
      const text = node.data;
      const pieces = [];
      let last = 0;
      for (const m of text.matchAll(new RegExp(URL_SRC, "gi"))) {
        const end = m.index + m[0].length;
        if (node === caretNode && caretOffset === end) continue;
        if (m.index > last) pieces.push([document.createTextNode(text.slice(last, m.index)), last]);
        const a = document.createElement("a");
        a.href = /^www\./i.test(m[0]) ? `https://${m[0]}` : m[0];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = m[0];
        pieces.push([a, m.index]);
        last = end;
      }
      if (!pieces.length) continue;
      pieces.push([document.createTextNode(text.slice(last)), last]);
      changed = true;
      let restore = null;
      if (node === caretNode) {
        const [el, start] = pieces.filter(([, st]) => st <= caretOffset).pop();
        const target = el.nodeType === 3 ? el : el.firstChild;
        restore = [target, Math.min(caretOffset - start, target.length)];
      }
      node.replaceWith(...pieces.map(([el]) => el));
      if (restore) {
        const r = document.createRange();
        r.setStart(restore[0], restore[1]);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
      }
    }
    return changed;
  }

  function openNoteLink(a) {
    const href = a?.getAttribute("href");
    if (href && /^(https?:|mailto:)/i.test(href)) window.open(href, "_blank", "noopener,noreferrer");
  }

  function refreshEmpty() {
    const area = $("notesArea");
    if (!area) return;
    const blank = !area.textContent.trim() && !area.querySelector("li");
    area.classList.toggle("is-empty", blank);
  }

  let todoRefresh = null;

  function commitEdit(fromTyping = false) {
    const area = $("notesArea");
    if (!area) return;
    dirty = true;
    lastEditAt = Date.now();
    historyIndex = -1;
    refreshEmpty();

    const html = readEditor();
    updateStats(html);
    markSaved(false);
    NotesManager.set(html);

    if (NotesManager.lastWriteTruncated()) {
      writeEditor(NotesManager.get());
      updateStats(NotesManager.get());
      warnTruncated();
    }
    clearTimeout(todoRefresh);
    if (fromTyping) todoRefresh = setTimeout(() => HomeRenderer.renderTodos(), 400);
    else HomeRenderer.renderTodos();
  }

  function placeCaret(atEnd) {
    const area = $("notesArea");
    if (!area) return;
    const range = document.createRange();
    range.selectNodeContents(area);
    range.collapse(!atEnd);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function exec(command, value = null) {
    const area = $("notesArea");
    if (!area) return;
    area.focus();
    try {
      const sel = getSelection();
      const fromHeading = /^insert(Un)?orderedList$/.test(command) && selectionElement()?.closest("h1, h2, h3");
      let chars = -1;
      if (fromHeading && sel.isCollapsed) {
        const r = document.createRange();
        r.setStart(fromHeading, 0);
        r.setEnd(sel.focusNode, sel.focusOffset);
        chars = r.toString().length;
      }
      if (fromHeading) document.execCommand("formatBlock", false, "<div>");
      document.execCommand(command, false, value);
      const li = chars >= 0 && selectionElement()?.closest("li");
      if (li) {
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const n = walker.currentNode;
          if (chars <= n.length) {
            sel.collapse(n, chars);
            break;
          }
          chars -= n.length;
        }
      }
    } catch {}
    repairHeadings(area);
    commitEdit();
  }

  const COLOR_TOKENS = ["red", "orange", "yellow", "green", "blue", "purple", "grey"];

  const SENTINELS = {
    red: "rgb(254, 0, 1)",
    orange: "rgb(254, 106, 1)",
    yellow: "rgb(254, 200, 1)",
    green: "rgb(1, 176, 74)",
    blue: "rgb(1, 105, 254)",
    purple: "rgb(138, 1, 254)",
    grey: "rgb(110, 118, 129)",
    none: "rgb(1, 2, 3)",
  };

  const sentinelHex = (token) => {
    const [r, g, b] = SENTINELS[token].match(/\d+/g).map(Number);
    return "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  };

  function tokenForColor(value) {
    if (!value) return null;
    const v = String(value).trim().replace(/\s+/g, " ");
    for (const [token, rgb] of Object.entries(SENTINELS)) {
      if (v === rgb) return token;
    }
    return null;
  }

  const groupClass = (group, token) => `et-note-${group}-${token}`;

  function clearGroupClasses(el, group) {
    if (!el.classList.length) return;
    [...el.classList]
      .filter((c) => c.startsWith(`et-note-${group}-`))
      .forEach((c) => el.classList.remove(c));
    if (!el.classList.length) el.removeAttribute("class");
  }

  function absorbInlineColors(group) {
    const area = $("notesArea");
    if (!area) return;
    const prop = group === "fg" ? "color" : "backgroundColor";

    for (const el of [...area.querySelectorAll("[style], font, [color]")]) {
      const inline = el.style ? el.style[prop] : "";
      const legacy = group === "fg" ? el.getAttribute("color") : null;
      const token = tokenForColor(inline) || tokenForColor(legacy);

      if (token) {
        clearGroupClasses(el, group);
        el.classList.add(groupClass(group, token));
      }

      if (el.style) {
        el.style.removeProperty("color");
        el.style.removeProperty("background-color");
        if (!el.getAttribute("style")) el.removeAttribute("style");
      }
      el.removeAttribute("color");

      if (el.tagName === "FONT") {
        const span = document.createElement("span");
        if (el.getAttribute("class")) span.className = el.getAttribute("class");
        span.append(...el.childNodes);
        if (span.className) el.replaceWith(span);
        else el.replaceWith(...span.childNodes);
      }
    }
  }

  function applyNoteColor(group, token) {
    const area = $("notesArea");
    if (!area) return;

    area.focus();
    restoreSavedRange();

    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) {
      ToastSystem.info("Select text first");
      return;
    }

    const value = sentinelHex(token);
    try {
      document.execCommand("styleWithCSS", false, true);
      if (group === "fg") {
        document.execCommand("foreColor", false, value);
      } else if (!document.execCommand("hiliteColor", false, value)) {
        document.execCommand("backColor", false, value);
      }
    } catch {
    } finally {
      try {
        document.execCommand("styleWithCSS", false, false);
      } catch {}
    }

    absorbInlineColors(group);
    tidyRedundantNone(group);
    window.getSelection()?.collapseToEnd();
    commitEdit();
    updateSwatches();
  }

  function tidyRedundantNone(group) {
    const area = $("notesArea");
    if (!area) return;
    const noneClass = groupClass(group, "none");
    const prefix = `et-note-${group}-`;

    for (const el of [...area.querySelectorAll("." + noneClass)]) {
      let parent = el.parentElement;
      let overriding = false;
      while (parent && parent !== area) {
        if (
          [...parent.classList].some(
            (c) => c.startsWith(prefix) && c !== noneClass,
          )
        ) {
          overriding = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!overriding) clearGroupClasses(el, group);
    }
  }

  function clearFormatting() {
    const area = $("notesArea");
    if (!area) return;
    area.focus();
    const sel = window.getSelection();
    if (!sel?.rangeCount || !area.contains(sel.anchorNode)) return;
    const inArea = (n) => n && n !== area && area.contains(n);
    const el = (n) => (n?.nodeType === 1 ? n : n?.parentElement);
    const run = (cmd, val = null) => {
      try {
        document.execCommand(cmd, false, val);
      } catch {}
    };

    if (sel.isCollapsed) {
      let at = sel.anchorNode;
      if (at.nodeType === 1 && sel.anchorOffset > 0) {
        at = at.childNodes[sel.anchorOffset - 1];
        while (at?.lastChild) at = at.lastChild;
      }
      let outer = null;
      for (let n = el(at); inArea(n) && /^(B|STRONG|I|EM|U|S|SPAN|FONT|MARK|CODE)$/.test(n.tagName); n = n.parentElement) outer = n;
      if (outer) {
        const r = sel.getRangeAt(0).cloneRange();
        if (!outer.contains(r.startContainer)) r.setStartAfter(outer);
        r.setEndAfter(outer);
        const rest = r.extractContents();
        const gap = document.createTextNode("​");
        outer.after(gap);
        if (rest.textContent) gap.after(rest);
        const caret = document.createRange();
        caret.setStart(gap, 1);
        caret.collapse(true);
        sel.removeAllRanges();
        sel.addRange(caret);
      }
    } else {
      run("removeFormat");
      run("unlink");
      clearColorClassesInSelection();
    }

    const block = el(sel.anchorNode)?.closest("h1, h2, h3, h4, h5, h6, blockquote, pre");
    if (inArea(block)) run("formatBlock", "div");
    const list = el(sel.anchorNode)?.closest("ul, ol");
    if (inArea(list) && !list.classList.contains("et-note-checklist")) run(list.tagName === "OL" ? "insertOrderedList" : "insertUnorderedList");

    commitEdit();
    updateSwatches();
  }

  function clearColorClassesInSelection() {
    const area = $("notesArea");
    const sel = window.getSelection();
    if (!area || !sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);

    for (const el of [
      ...area.querySelectorAll('[class*="et-note-fg-"], [class*="et-note-bg-"]'),
    ]) {
      if (!range.intersectsNode(el)) continue;
      clearGroupClasses(el, "fg");
      clearGroupClasses(el, "bg");
    }
  }

  function activeColorToken(group) {
    const area = $("notesArea");
    const sel = window.getSelection();
    if (!area || !sel || !sel.rangeCount) return null;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    while (node && node !== area) {
      const hit = [...node.classList].find((c) =>
        c.startsWith(`et-note-${group}-`),
      );
      if (hit) {
        const token = hit.slice(`et-note-${group}-`.length);
        return token === "none" ? null : token;
      }
      node = node.parentElement;
    }
    return null;
  }

  function updateSwatches() {
    const fg = activeColorToken("fg");
    const bg = activeColorToken("bg");
    const fgBar = $("notesTextColorBar");
    const bgBar = $("notesHighlightBar");
    if (fgBar)
      fgBar.style.setProperty(
        "--swatch",
        fg ? `var(--note-fg-${fg})` : "var(--text)",
      );
    if (bgBar)
      bgBar.style.setProperty(
        "--swatch",
        bg ? `var(--note-bg-${bg})` : "transparent",
      );
  }

  let savedRange = null;

  function saveRange() {
    const sel = window.getSelection();
    savedRange =
      sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  }

  function restoreSavedRange() {
    if (!savedRange) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(savedRange);
  }

  function closeColorMenu(returnFocus = false) {
    const menu = $("notesColorMenu");
    if (!menu || menu.hidden) return;
    const group = menu.dataset.group;
    menu.hidden = true;
    ["notesTextColorBtn", "notesHighlightBtn"].forEach((id) =>
      $(id)?.setAttribute("aria-expanded", "false"),
    );

    if (returnFocus) {
      $(group === "bg" ? "notesHighlightBtn" : "notesTextColorBtn")?.focus();
    }
  }

  function bindColorMenuKeys() {
    const menu = $("notesColorMenu");
    if (!menu) return;
    const COLS = 4;

    menu.addEventListener("keydown", (e) => {
      const items = [...menu.querySelectorAll(".et-note-color-swatch")];
      if (!items.length) return;
      const i = items.indexOf(document.activeElement);
      if (i < 0) return;

      const go = (next) => {
        e.preventDefault();
        const target = items[(next + items.length) % items.length];
        items.forEach((el) => el.setAttribute("tabindex", "-1"));
        target.setAttribute("tabindex", "0");
        target.focus();
      };

      switch (e.key) {
        case "ArrowRight":
          return go(i + 1);
        case "ArrowLeft":
          return go(i - 1);
        case "ArrowDown":
          return go(i + COLS < items.length ? i + COLS : i % COLS);
        case "ArrowUp":
          return go(i - COLS >= 0 ? i - COLS : i);
        case "Home":
          return go(0);
        case "End":
          return go(items.length - 1);
        case "Escape":
          e.preventDefault();
          e.stopPropagation();
          closeColorMenu(true);
          return;
        case "Tab":

          closeColorMenu(false);
          return;
      }
    });
  }

  function openColorMenu(group, viaKeyboard = false) {
    const menu = $("notesColorMenu");
    const btn = $(group === "fg" ? "notesTextColorBtn" : "notesHighlightBtn");
    if (!menu || !btn) return;

    if (!menu.hidden && menu.dataset.group === group) {
      closeColorMenu(viaKeyboard);
      return;
    }

    saveRange();
    menu.dataset.group = group;
    menu.replaceChildren();

    const active = activeColorToken(group);
    const swatches = [...COLOR_TOKENS, "none"];

    for (const token of swatches) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "et-note-color-swatch";
      b.setAttribute("role", "menuitem");
      if (token === "none") {
        b.classList.add("is-none");
        b.title = group === "fg" ? "Default colour" : "No highlight";
        b.setAttribute("aria-label", b.title);
      } else {
        b.style.setProperty("--swatch", `var(--note-${group}-${token})`);
        b.title = token[0].toUpperCase() + token.slice(1);
        b.setAttribute("aria-label", b.title);
        if (token === active) b.classList.add("is-active");
      }
      b.addEventListener("click", () => {
        applyNoteColor(group, token);
        closeColorMenu();
      });
      menu.appendChild(b);
    }

    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");

    const r = btn.getBoundingClientRect();
    const m = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - m.width - 8))}px`;
    menu.style.top =
      r.bottom + m.height + 8 < window.innerHeight
        ? `${r.bottom + 6}px`
        : `${Math.max(8, r.top - m.height - 6)}px`;

    if (!viaKeyboard) return;

    const swatchEls = [...menu.querySelectorAll(".et-note-color-swatch")];
    const startAt = Math.max(
      0,
      swatchEls.findIndex((el) => el.classList.contains("is-active")),
    );
    swatchEls.forEach((el, i) =>
      el.setAttribute("tabindex", i === startAt ? "0" : "-1"),
    );
    swatchEls[startAt]?.focus({ preventScroll: true });
  }

  function currentBlock() {
    const area = $("notesArea");
    const sel = window.getSelection();
    if (!area || !sel || !sel.rangeCount) return null;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    while (node && node !== area && !/^(P|DIV|LI|H1|H2|H3)$/.test(node.tagName))
      node = node.parentElement;
    return node === area ? null : node;
  }

  function selectionElement() {
    const area = $("notesArea");
    const sel = window.getSelection();
    if (!area || !sel || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    let node = range.startContainer;
    if (node === area) {
      node = area.childNodes[range.startOffset] || area.childNodes[range.startOffset - 1] || null;
    }
    if (node && node.nodeType !== Node.ELEMENT_NODE) node = node.parentElement;
    return node && node !== area && area.contains(node) ? node : null;
  }

  const currentList = (tag = "ul") => selectionElement()?.closest(`${tag}`) || null;

  function clearChecklist(list) {
    list.classList.remove("et-note-checklist");
    if (!list.classList.length) list.removeAttribute("class");
    list.querySelectorAll("li").forEach((li) => li.removeAttribute("data-checked"));
  }

  function stripExecStyles() {
    const area = $("notesArea");
    if (!area) return;
    area.querySelectorAll("li [style], li[style]").forEach((el) => {
      el.style.removeProperty("color");
      el.style.removeProperty("font-family");
      if (!el.getAttribute("style")?.trim()) el.removeAttribute("style");
      if (el.tagName === "SPAN" && !el.attributes.length) el.replaceWith(...el.childNodes);
    });
  }

  function selectedLines(area) {
    const sel = getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return [];
    const range = sel.getRangeAt(0);
    return [...area.querySelectorAll("li, p, div, h1, h2, h3, blockquote")].filter((el) => {
      if (!range.intersectsNode(el)) return false;
      if (el.tagName === "LI") return true;
      if (el.closest("li")) return false;
      return !el.querySelector("li, p, div, h1, h2, h3, blockquote");
    });
  }

  function splitListAround(list, items) {
    const all = [...list.children].filter((c) => c.tagName === "LI");
    const first = all.indexOf(items[0]);
    const last = all.indexOf(items[items.length - 1]);
    const make = (lis) => {
      const l = document.createElement(list.tagName.toLowerCase());
      if (list.className) l.className = list.className;
      l.append(...lis);
      return l;
    };
    const before = all.slice(0, first);
    const middle = all.slice(first, last + 1);
    const after = all.slice(last + 1);
    const mid = make(middle);
    const parts = [before.length ? make(before) : null, mid, after.length ? make(after) : null].filter(Boolean);
    list.replaceWith(...parts);
    return mid;
  }

  function mergeChecklists(area) {
    area.querySelectorAll("ul.et-note-checklist").forEach((ul) => {
      let next = ul.nextElementSibling;
      while (next && next.matches("ul.et-note-checklist")) {
        ul.append(...next.children);
        next.remove();
        next = ul.nextElementSibling;
      }
    });
  }

  function convertLinesToChecklist(area, lines) {
    const off = lines.every((el) => el.tagName === "LI" && el.closest("ul.et-note-checklist"));
    const lists = new Map();
    const loose = [];
    lines.forEach((el) => {
      if (el.tagName === "LI") {
        const list = el.parentElement;
        if (!lists.has(list)) lists.set(list, []);
        lists.get(list).push(el);
      } else loose.push(el);
    });
    lists.forEach((items, list) => {
      const mid = splitListAround(list, items);
      if (off) {
        clearChecklist(mid);
        return;
      }
      let target = mid;
      if (mid.tagName === "OL") {
        target = document.createElement("ul");
        target.append(...mid.children);
        mid.replaceWith(target);
      }
      target.classList.add("et-note-checklist");
      target.querySelectorAll(":scope > li").forEach((li) => {
        if (!li.hasAttribute("data-checked")) li.setAttribute("data-checked", "false");
      });
    });
    if (!off)
      loose.forEach((el) => {
        if (!el.textContent.trim() && !el.querySelector("img")) return;
        const ul = document.createElement("ul");
        ul.className = "et-note-checklist";
        const li = document.createElement("li");
        li.setAttribute("data-checked", "false");
        li.append(...el.childNodes);
        ul.append(li);
        el.replaceWith(ul);
      });
    mergeChecklists(area);
  }

  function toggleChecklist() {
    const area = $("notesArea");
    if (!area) return;
    area.focus();
    const lines = selectedLines(area);
    if (lines.length > 1) {
      const tail = lines[lines.length - 1];
      const marker = document.createTextNode("");
      tail.append(marker);
      convertLinesToChecklist(area, lines);
      if (marker.isConnected) {
        const r = document.createRange();
        r.setStartAfter(marker);
        r.collapse(true);
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        marker.remove();
      }
      stripExecStyles();
      commitEdit();
      updateToolbarState();
      return;
    }
    const list = currentList("ul");

    if (list && list.classList.contains("et-note-checklist")) {
      clearChecklist(list);
      commitEdit();
      updateToolbarState();
      return;
    }

    const numbered = !list && currentList("ol");
    if (numbered) {
      convertLinesToChecklist(area, [...numbered.querySelectorAll(":scope > li")]);
      stripExecStyles();
      commitEdit();
      updateToolbarState();
      return;
    }
    if (!list) exec("insertUnorderedList");
    const made = currentList("ul");
    if (!made) return;
    made.classList.add("et-note-checklist");
    made.querySelectorAll("li").forEach((li) => {
      if (!li.hasAttribute("data-checked")) li.setAttribute("data-checked", "false");
    });
    stripExecStyles();
    commitEdit();
    updateToolbarState();
  }

  function toggleList(kind) {
    const area = $("notesArea");
    if (!area) return;
    area.focus();
    const checklist = currentList("ul");
    if (checklist?.classList.contains("et-note-checklist")) {
      clearChecklist(checklist);
      if (kind === "numbered") exec("insertOrderedList");
      stripExecStyles();
      commitEdit();
      updateToolbarState();
      return;
    }
    exec(kind === "numbered" ? "insertOrderedList" : "insertUnorderedList");
    stripExecStyles();
    commitEdit();
    updateToolbarState();
  }

  function bindChecklistClicks() {
    const area = $("notesArea");
    if (!area) return;
    area.addEventListener("click", (e) => {
      const li = e.target.closest("li[data-checked]");
      if (!li) return;

      const box = li.getBoundingClientRect();
      if (e.clientX - box.left > 22) return;
      e.preventDefault();
      li.setAttribute(
        "data-checked",
        li.getAttribute("data-checked") === "true" ? "false" : "true",
      );
      commitEdit();
    });
  }

  function repairHeadings(root) {
    if (!root) return;
    const sel = getSelection();
    const caret = sel?.rangeCount && root.contains(sel.focusNode) ? [sel.focusNode, sel.focusOffset] : null;
    root.querySelectorAll("h1, h2, h3").forEach((h) => {
      if (!h.isConnected) return;
      if (h.querySelector("h1, h2, h3, ul, ol, li, p, div")) h.replaceWith(...h.childNodes);
    });
    root.querySelectorAll("p").forEach((p) => {
      if (p.querySelector("ul, ol, h1, h2, h3")) p.replaceWith(...p.childNodes);
    });
    root.querySelectorAll('span[style*="font-family: inherit"]').forEach((span) => {
      span.style.removeProperty("font-family");
      if (/rgba?\(0, 0, 0, 0\.88\)|rgba?\(241, 245, 249/.test(span.style.color)) span.style.removeProperty("color");
      if (!span.getAttribute("style")?.trim()) span.replaceWith(...span.childNodes);
    });
    root.querySelectorAll("ul.et-note-checklist ul:not(.et-note-checklist)").forEach((ul) => {
      ul.classList.add("et-note-checklist");
      ul.querySelectorAll(":scope > li:not([data-checked])").forEach((li) => li.setAttribute("data-checked", "false"));
    });
    if (caret && caret[0].isConnected && (sel.focusNode !== caret[0] || sel.focusOffset !== caret[1])) {
      try {
        sel.collapse(caret[0], caret[1]);
      } catch {}
    }
  }

  function toggleHeading() {
    const area = $("notesArea");
    const node = window.getSelection()?.anchorNode;
    const el = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (!area || !el || !area.contains(el)) return;
    const heading = el.closest("h1, h2, h3");
    if (heading && area.contains(heading)) {
      exec("formatBlock", "<p>");
      repairHeadings(area);
      return;
    }
    const li = el.closest("li");
    if (li && area.contains(li)) {
      const list = li.closest("ul, ol");
      exec(list?.tagName === "OL" ? "insertOrderedList" : "insertUnorderedList");
    }
    exec("formatBlock", "<h3>");
    repairHeadings(area);
  }

  function deleteNote(id) {
    const note = NotesManager.list().find((n) => n.id === id);
    if (!note) return;

    const regular = NotesManager.list().filter((n) => !n.tasks);
    if (NotesManager.list().length < 2 || (!note.tasks && regular.length < 2)) {
      ToastSystem.info("You need at least one note. Add another note before deleting this one.");
      return;
    }

    const wasActive = id === NotesManager.getActiveId();
    if (wasActive) commitCurrent();
    const index = NotesManager.list().findIndex((n) => n.id === id);
    const removed = NotesManager.remove(id);
    if (!removed) return;
    const showActive = () => {
      const area = $("notesArea");
      if (area) {
        writeEditor(NotesManager.get());
        updateStats(NotesManager.get());
        markSaved(true);
        sessionStart = null;
      }
      renderTabs();
      HomeRenderer.renderTodos();
    };
    showActive();
    ToastSystem.action(`“${NotesManager.titleOf(removed)}” deleted`, "Undo", () => {
      if (NotesManager.restore(removed, index)) showActive();
    });
  }

  function createNote() {
    commitCurrent();
    if (!NotesManager.add()) {
      ToastSystem.info(`Notepad holds ${NotesManager.MAX_TABS} notes.`);
      return;
    }
    const area = $("notesArea");
    if (area) {
      writeEditor("");
      updateStats("");
      markSaved(true);
      area.focus();
    }
    sessionStart = null;
    renderTabs();
  }

  async function runCommand(cmd, viaKeyboard = false) {
    const area = $("notesArea");
    if (!area) return;

    switch (cmd) {
      case "bold":
        return exec("bold");
      case "italic":
        return exec("italic");
      case "underline":
        return exec("underline");
      case "heading":
        return toggleHeading();
      case "bullet":
        return toggleList("bullet");
      case "numbered":
        return toggleList("numbered");
      case "checklist":
        return toggleChecklist();
      case "clearFormat":
        clearFormatting();
        return;
      case "textColor":
        return openColorMenu("fg", viaKeyboard);
      case "highlight":
        return openColorMenu("bg", viaKeyboard);
      case "selectAll": {
        area.focus();
        const range = document.createRange();
        range.selectNodeContents(area);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      case "fontUp":
        return nudgeFont(1);
      case "fontDown":
        return nudgeFont(-1);
    }

    area.focus();
    const sel = window.getSelection();
    const selection = sel && !sel.isCollapsed ? sel.toString() : "";

    if (cmd === "copy") {
      const text =
        selection || NoteHTML.toText(NoteHTML.toEditor(readEditor()));
      if (!text.trim()) return;
      try {
        await navigator.clipboard.writeText(text);
        ToastSystem.success(selection ? "Copied" : "Note copied");
      } catch {
        ToastSystem.error("Clipboard access was blocked.");
      }
      return;
    }

    if (cmd === "cut") {
      if (!selection) {
        ToastSystem.info("Select text first");
        return;
      }
      try {
        await navigator.clipboard.writeText(selection);
      } catch {
        ToastSystem.error("Clipboard access was blocked.");
        return;
      }

      exec("delete");
      return;
    }

    if (cmd === "paste") {
      let text = "";
      try {
        text = await navigator.clipboard.readText();
      } catch {
        ToastSystem.info("Paste blocked. Press Ctrl+V instead.");
        return;
      }
      if (!text) return;
      exec("insertText", text.replace(/\r\n?/g, "\n"));
    }
  }

  const TOGGLE_COMMANDS = ["bold", "italic", "underline"];
  const LIST_COMMANDS = { bullet: "insertUnorderedList", numbered: "insertOrderedList" };

  function updateToolbarState() {
    const area = $("notesArea");
    const bar = $("notesToolbar");
    if (!area || !bar) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !area.contains(sel.anchorNode)) return;

    const setActive = (cmd, on) => {
      bar
        .querySelector(`[data-note-cmd="${cmd}"]`)
        ?.classList.toggle("is-active", !!on);
      bar
        .querySelector(`[data-note-cmd="${cmd}"]`)
        ?.setAttribute("aria-pressed", on ? "true" : "false");
    };

    TOGGLE_COMMANDS.forEach((cmd) => {
      let on = false;
      try {
        on = document.queryCommandState(cmd);
      } catch {}
      setActive(cmd, on);
    });
    const block = currentBlock();
    const isChecklist = !!currentList("ul")?.classList.contains("et-note-checklist");

    Object.entries(LIST_COMMANDS).forEach(([cmd, native]) => {
      let on = false;
      try {
        on = document.queryCommandState(native);
      } catch {}

      if (cmd === "bullet" && isChecklist) on = false;
      setActive(cmd, on);
    });

    setActive("heading", /^H[123]$/.test(block?.tagName || ""));
    setActive("checklist", isChecklist);
  }

  function clearToolbarState() {
    $("notesToolbar")
      ?.querySelectorAll("[data-note-cmd].is-active")
      .forEach((btn) => {
        btn.classList.remove("is-active");
        btn.setAttribute("aria-pressed", "false");
      });
  }

  function setMoreMenu(open) {
    const btn = $("notesMoreBtn");
    const menu = $("notesMoreMenu");
    if (!btn || !menu) return;
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  }

  function bindToolbar() {
    const bar = $("notesToolbar");
    const area = $("notesArea");
    if (!bar) return;
    bar.addEventListener("click", (e) => {
      if (e.target.closest("#notesMoreBtn")) {
        e.preventDefault();
        setMoreMenu($("notesMoreMenu")?.hidden !== false);
        return;
      }
      const btn = e.target.closest("[data-note-cmd]");
      if (!btn) return;
      e.preventDefault();
      if (btn.classList.contains("et-notes-menu-item")) setMoreMenu(false);

      runCommand(btn.dataset.noteCmd, e.detail === 0);
      updateToolbarState();
      updateSwatches();
    });

    $("notesColorMenu")?.addEventListener("mousedown", (e) =>
      e.preventDefault(),
    );
    bindColorMenuKeys();

    document.addEventListener("pointerdown", (e) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el && el.closest("#notesMoreMenu, #notesMoreBtn")) return;
      setMoreMenu(false);
    });

    document.addEventListener(
      "pointerdown",
      (e) => {
        const el = e.target instanceof Element ? e.target : null;
        if (
          el &&
          el.closest("#notesColorMenu, #notesTextColorBtn, #notesHighlightBtn")
        )
          return;
        closeColorMenu();
      },
      { passive: true },
    );
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;

      if ($("notesColorMenu")?.hidden === false) {
        e.stopPropagation();
        closeColorMenu(true);
        return;
      }
      if ($("notesMoreMenu")?.hidden === false) {
        e.stopPropagation();
        setMoreMenu(false);
      }
    });

    window.addEventListener("resize", closeColorMenu, { passive: true });
    window.addEventListener("scroll", closeColorMenu, {
      capture: true,
      passive: true,
    });

    bar.addEventListener("mousedown", (e) => {
      if (e.target.closest("[data-note-cmd]")) e.preventDefault();
    });

    const syncToolbar = () => {
      updateToolbarState();
      updateSwatches();
    };
    area?.addEventListener("keyup", syncToolbar);
    area?.addEventListener("mouseup", syncToolbar);
    area?.addEventListener("focus", syncToolbar);
    document.addEventListener("selectionchange", () => {
      if (document.activeElement === area) updateToolbarState();
    });
  }

  function commitCurrent() {
    const area = $("notesArea");
    if (!area || !bound) return;
    const html = readEditor();
    if (html !== NotesManager.get()) NotesManager.setImmediate(html);
    commitSessionToHistory();
  }

  function switchTo(id) {
    if (id === NotesManager.getActiveId()) return;
    commitCurrent();
    NotesManager.setActive(id);
    const area = $("notesArea");
    if (area) {
      writeEditor(NotesManager.get());
      updateStats(NotesManager.get());
      markSaved(true);

      clearToolbarState();
    }
    historyIndex = -1;
    sessionStart = null;
    renderTabs();
  }

  let sideMode = "notes";
  let clipSelected = "";
  let calCursor = new Date();
  let calSelected = "";

  const pad2 = (n) => String(n).padStart(2, "0");
  const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseDay = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const fmt = (d, opts) => new Intl.DateTimeFormat(undefined, opts).format(d);
  const timeOf = (due) => (due.length > 10 ? due.slice(11) : "");

  const shortDate = (ts) => {
    if (!ts) return "";
    const d = new Date(ts);
    const now = new Date();
    if (dayKey(d) === dayKey(now)) return fmt(d, { hour: "2-digit", minute: "2-digit" });
    return fmt(d, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  };
  const longDate = (ts) =>
    ts ? fmt(new Date(ts), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

  const clipTitle = (c) => c.title || c.text.trim().split("\n")[0].slice(0, 60) || "Empty snippet";

  const settings = () => StorageManager.getSettings();
  const tasksView = () => (settings().tasksView === "calendar" ? "calendar" : "list");
  const calView = () => (["week", "day"].includes(settings().tasksCal) ? settings().tasksCal : "month");
  const setPref = (key, value) => {
    settings()[key] = value;
    StorageManager.saveSettings();
  };

  function setSideMode(mode) {
    if (!["notes", "tasks", "clips"].includes(mode)) mode = "notes";
    if (sideMode === "notes" && mode !== "notes") commitCurrent();
    sideMode = mode;
    setPref("notesSide", mode);
    renderTabs();
  }

  function renderHead() {
    const active = NotesManager.list().find((n) => n.id === NotesManager.getActiveId());
    const date = $("notesDate");
    if (date) date.textContent = longDate(active?.updatedAt);
  }

  function refreshActiveRow() {
    if (sideMode !== "notes") return;
    const row = $("notesSideList")?.querySelector(".et-side-item.is-active");
    const note = NotesManager.list().find((n) => n.id === NotesManager.getActiveId());
    if (!row || !note) return;
    const first = ($("notesArea")?.innerText || "").split(String.fromCharCode(10)).map((l) => l.trim()).find(Boolean);
    const title = note.tasks ? "Tasks" : first ? first.slice(0, 40) : "Untitled note";
    const t = row.querySelector(".et-side-title");
    if (t && t.textContent !== title) t.textContent = title;
  }

  function dueText(due) {
    const d = parseDay(due.slice(0, 10));
    const days = Math.round((d - parseDay(todayKey())) / 86400000);
    const day =
      days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : fmt(d, days > 1 && days < 7 ? { weekday: "long" } : { day: "numeric", month: "short" });
    return timeOf(due) ? `${day}, ${timeOf(due)}` : day;
  }

  function isOverdue(due) {
    const at = due.length > 10 ? new Date(due) : new Date(parseDay(due).getTime() + 86400000 - 1);
    return at < new Date();
  }

  function tasksOn(key) {
    return HomeRenderer.collectTodos()
      .filter((t) => t.due && t.due.slice(0, 10) === key)
      .sort((a, b) => timeOf(a.due).localeCompare(timeOf(b.due)));
  }

  function taskRow(t, cls = "et-side-item et-side-task") {
    return `<div class="${cls}" role="option" data-key="${escapeHtml(t.key)}" tabindex="-1">
      <button type="button" class="et-side-check" data-done="${escapeHtml(t.key)}" aria-label="Done: ${escapeHtml(t.text)}" data-no-tooltip></button>
      <span class="et-side-title">${t.due && timeOf(t.due) ? `<b class="et-task-time">${escapeHtml(timeOf(t.due))}</b> ` : ""}${escapeHtml(t.text)}</span>
    </div>`;
  }

  function addTask(text, due = "") {
    const clean = String(text || "").trim();
    if (!clean) return false;
    commitCurrent();
    if (!NotesManager.addChecklistItem(clean, NotesManager.tasksNoteId(), due)) {
      ToastSystem.info("The Tasks note is full. Finish a few tasks first.");
      return false;
    }
    syncFromStore();
    HomeRenderer.renderTodos?.();
    renderTabs();
    return true;
  }

  function openAddTask(dateKey = tasksView() === "calendar" ? calSelected || todayKey() : "") {
    $("taskDialog")?.remove();
    const returnTo = document.activeElement;
    const now = new Date();
    let picked = dateKey ? parseDay(dateKey) : null;
    let dateTouched = false;
    let typedDue = "";
    const base = picked || now;
    let shown = new Date(base.getFullYear(), base.getMonth(), 1);
    const overlay = document.createElement("div");
    overlay.id = "taskDialog";
    overlay.className = "dialog-overlay et-task-dialog";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "taskDialogTitle");
    const opt = (v, label, sel) => `<option value="${v}"${sel ? " selected" : ""}>${label}</option>`;
    const months = Array.from({ length: 12 }, (_, m) => fmt(new Date(2000, m, 1), { month: "long" }));
    const years = Array.from({ length: 7 }, (_, i) => now.getFullYear() - 1 + i);
    setSafeHTML(
      overlay,
      `<div class="et-task-card">
        <div class="et-task-card-head">
          <h3 id="taskDialogTitle">New task</h3>
          <button type="button" class="dialog-modal-close" data-task-close aria-label="Close" data-no-tooltip><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </div>
        <input type="text" class="et-task-title" id="taskTitleInp" maxlength="500" placeholder="Pay rent Friday at 3pm" aria-label="Title" autocomplete="off" required />
        <div class="et-task-label-row">
          <span>Date <span class="et-task-optional">(optional)</span></span>
          <button type="button" class="et-task-clear" id="taskClearDate" data-no-tooltip>No date</button>
        </div>
        <div class="et-task-cal">
        <div class="et-task-pick-head">
          <select class="et-task-select" id="taskMonthSel" aria-label="Month">${months.map((m, i) => opt(i, m, false)).join("")}</select>
          <select class="et-task-select" id="taskYearSel" aria-label="Year">${years.map((y) => opt(y, y, false)).join("")}</select>
        </div>
        <div class="et-task-days" id="taskDays" role="grid" aria-label="Date"></div>
        </div>
        <div class="et-task-time-row">
          <span>Time <span class="et-task-optional">(optional)</span></span>
          <span class="et-task-time-pick">
            <select class="et-task-select" id="taskHourSel" aria-label="Hour">${opt("", "--", true)}${Array.from({ length: 24 }, (_, h) => opt(h, pad2(h), false)).join("")}</select>
            <span aria-hidden="true">:</span>
            <select class="et-task-select" id="taskMinSel" aria-label="Minute" disabled>${Array.from({ length: 12 }, (_, i) => opt(i * 5, pad2(i * 5), i === 0)).join("")}</select>
          </span>
        </div>
        <div class="dialog-modal-actions">
          <button type="button" class="et-modal-btn" data-task-close>Cancel</button>
          <button type="button" class="et-modal-btn primary" id="taskSaveBtn">Add task</button>
        </div>
      </div>`,
    );
    document.body.appendChild(overlay);

    const paintDays = () => {
      $("taskMonthSel").value = String(shown.getMonth());
      $("taskYearSel").value = String(shown.getFullYear());
      const lead = (shown.getDay() + 6) % 7;
      const count = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
      const today = todayKey();
      const sel = picked ? dayKey(picked) : "";
      const focusKey = sel || dayKey(new Date(shown.getFullYear(), shown.getMonth(), Math.min(now.getDate(), count)));
      const heads = Array.from({ length: 7 }, (_, i) => `<span class="et-task-dow">${escapeHtml(fmt(new Date(2024, 0, 1 + i), { weekday: "short" }).slice(0, 2).toUpperCase())}</span>`).join("");
      const blanks = '<span class="et-task-blank"></span>'.repeat(lead);
      const days = Array.from({ length: count }, (_, i) => {
        const k = dayKey(new Date(shown.getFullYear(), shown.getMonth(), i + 1));
        return `<button type="button" class="et-task-day${k === sel ? " is-picked" : ""}${k === today ? " is-today" : ""}" data-pick="${k}" tabindex="${k === focusKey ? 0 : -1}" aria-pressed="${k === sel}" data-no-tooltip>${i + 1}</button>`;
      }).join("");
      setSafeHTML($("taskDays"), heads + blanks + days);
      $("taskClearDate").hidden = !picked;
      $("taskHourSel").disabled = !picked;
      $("taskMinSel").disabled = !picked || $("taskHourSel").value === "";
    };
    paintDays();

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      shieldNextClick();
      overlay.remove();
      if (returnTo && document.contains(returnTo)) returnTo.focus();
    };
    const save = () => {
      if (closed) return;
      const input = $("taskTitleInp");
      const text = input.value.trim();
      if (!text) {
        input.setCustomValidity("Add a title first.");
        input.reportValidity();
        input.focus();
        return;
      }
      if (!picked) {
        if (addTask(text)) close();
        return;
      }
      const key = dayKey(picked);
      const hour = $("taskHourSel").value;
      calSelected = key;
      calCursor = new Date(picked);
      if (addTask(text, hour === "" ? key : `${key}T${pad2(hour)}:${pad2($("taskMinSel").value)}`)) close();
    };
    const pick = (d, focus) => {
      dateTouched = true;
      picked = d && picked && dayKey(d) === dayKey(picked) && !focus ? null : d;
      if (d.getMonth() !== shown.getMonth() || d.getFullYear() !== shown.getFullYear()) shown = new Date(d.getFullYear(), d.getMonth(), 1);
      paintDays();
      if (focus) overlay.querySelector(`[data-pick="${dayKey(d)}"]`)?.focus();
      else if (d) overlay.querySelector(`[data-pick="${dayKey(d)}"]`)?.focus();
    };

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-task-close]")) return close();
      const day = e.target.closest("[data-pick]");
      if (day) pick(parseDay(day.dataset.pick));
      if (e.target.closest("#taskClearDate")) {
        dateTouched = true;
        picked = null;
        paintDays();
      }
      if (e.target.closest("#taskSaveBtn")) save();
    });
    overlay.addEventListener("change", (e) => {
      if (e.target.closest("select")) dateTouched = true;
      if (e.target.id === "taskHourSel") $("taskMinSel").disabled = e.target.value === "";
      if (e.target.id === "taskMonthSel" || e.target.id === "taskYearSel") {
        shown = new Date(+$("taskYearSel").value, +$("taskMonthSel").value, 1);
        const last = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
        if (picked) picked = new Date(shown.getFullYear(), shown.getMonth(), Math.min(picked.getDate(), last));
        paintDays();
      }
    });
    overlay.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        return close();
      }
      if (e.key === "Tab") return trapFocus(e, overlay);
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey || e.target.id === "taskTitleInp")) {
        e.preventDefault();
        return save();
      }
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step && e.target.closest("[data-pick]")) {
        e.preventDefault();
        const d = parseDay(e.target.closest("[data-pick]").dataset.pick);
        d.setDate(d.getDate() + step);
        pick(d, true);
      }
    });
    $("taskTitleInp").addEventListener("input", (e) => {
      e.target.setCustomValidity("");
      if (dateTouched) return;
      const due = HomeRenderer.dueFromText(e.target.value);
      if (due === typedDue) return;
      typedDue = due;
      const key = due.slice(0, 10) || dateKey;
      picked = key ? parseDay(key) : null;
      const at = picked || now;
      shown = new Date(at.getFullYear(), at.getMonth(), 1);
      const time = timeOf(due);
      $("taskHourSel").value = time ? String(Number(time.slice(0, 2))) : "";
      $("taskMinSel").value = time ? String(Math.floor(Number(time.slice(3)) / 5) * 5) : "0";
      paintDays();
    });
    $("taskTitleInp").focus();
  }

  function viewTabs() {
    const v = tasksView();
    return `<div class="et-notes-seg et-side-tabs et-tasks-views" role="tablist" aria-label="Tasks view">
      ${[["list", "List"], ["calendar", "Calendar"]]
        .map(([k, label]) => `<button type="button" role="tab" class="et-notes-seg-btn${k === v ? " is-active" : ""}" data-tasks-view="${k}" aria-selected="${k === v}">${label}</button>`)
        .join("")}
    </div>`;
  }

  function renderTasksPane() {
    const pane = $("notesTasksPane");
    if (!pane) return;
    const todos = HomeRenderer.collectTodos();
    if (tasksView() === "list") {
      const keep = $("tasksAddInput")?.value || "";
      const hadFocus = document.activeElement?.id === "tasksAddInput";
      setSafeHTML(
        pane,
        `${viewTabs()}<div class="et-tasks-head"><h2 class="et-tasks-title">Tasks</h2><span class="et-tasks-count">${todos.length ? `${todos.length} open` : ""}</span></div>
        <div class="et-tasks-list" role="list">
          ${
            todos.length
              ? todos
                  .map(
                    (t) => `<div class="et-tasks-row" role="listitem" data-key="${escapeHtml(t.key)}">
              <button type="button" class="et-side-check" data-done="${escapeHtml(t.key)}" aria-label="Done: ${escapeHtml(t.text)}" data-no-tooltip></button>
              <span class="et-tasks-text">${escapeHtml(t.text)}</span>
              ${t.due ? `<span class="et-tasks-due${isOverdue(t.due) ? " is-overdue" : ""}">${escapeHtml(dueText(t.due))}</span>` : ""}
              ${t.noteTitle !== "Tasks" ? `<button type="button" class="et-tasks-src" data-open-note="${escapeHtml(t.noteId)}" data-no-tooltip>${escapeHtml(t.noteTitle)}</button>` : ""}
            </div>`,
                  )
                  .join("")
              : ""
          }
        <form class="et-tasks-add et-tasks-row" id="tasksAddForm">
          <input type="text" id="tasksAddInput" placeholder="Add a task, like Pay rent Friday" aria-label="New task; press Enter to save" maxlength="500" autocomplete="off" />
        </form>
        </div>`,
      );
      const input = $("tasksAddInput");
      input.value = keep;
      if (hadFocus) input.focus();
      return;
    }

    const view = calView();
    if (!calSelected) calSelected = todayKey();
    const cur = new Date(calCursor.getFullYear(), calCursor.getMonth(), calCursor.getDate());
    const mondayOf = (d) => {
      const m = new Date(d);
      m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
      return m;
    };
    let days = [];
    let title = "";
    if (view === "month") {
      const start = mondayOf(new Date(cur.getFullYear(), cur.getMonth(), 1));
      for (let i = 0; i < 42; i++) days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      title = fmt(cur, { month: "long", year: "numeric" });
    } else if (view === "week") {
      const start = mondayOf(cur);
      for (let i = 0; i < 7; i++) days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      title = `${fmt(days[0], { day: "numeric", month: "short" })} – ${fmt(days[6], { day: "numeric", month: "short", year: "numeric" })}`;
    } else {
      days = [cur];
      title = fmt(cur, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }

    const byDay = new Map();
    todos.forEach((t) => {
      if (!t.due) return;
      const k = t.due.slice(0, 10);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(t);
    });
    byDay.forEach((list) => list.sort((a, b) => timeOf(a.due).localeCompare(timeOf(b.due))));

    const today = todayKey();
    const limit = view === "month" ? 3 : 50;
    const cells = days
      .map((d) => {
        const k = dayKey(d);
        const list = byDay.get(k) || [];
        const cls = [
          "et-cal-cell",
          view === "month" && d.getMonth() !== cur.getMonth() ? "is-other" : "",
          k === today ? "is-today" : "",
          k === calSelected ? "is-selected" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const label = fmt(d, { weekday: "long", day: "numeric", month: "long" });
        return `<div class="${cls}" role="gridcell" data-day="${k}" tabindex="${k === calSelected ? 0 : -1}" aria-selected="${k === calSelected}" aria-label="${escapeHtml(`${label}, ${list.length} task${list.length === 1 ? "" : "s"}`)}">
          ${k === calSelected ? `<button type="button" class="et-cal-add" data-cal-add="${k}" aria-label="New task on ${escapeHtml(label)}" data-no-tooltip><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>` : ""}
          ${view === "month" ? `<span class="et-cal-num">${d.getDate()}</span>` : ""}
          ${list
            .slice(0, limit)
            .map((t) => `<span class="et-cal-chip">${timeOf(t.due) ? `<b>${escapeHtml(timeOf(t.due))}</b> ` : ""}${escapeHtml(t.text)}</span>`)
            .join("")}
          ${list.length > limit ? `<span class="et-cal-more">+${list.length - limit} more</span>` : ""}
          ${view === "day" && !list.length ? `<span class="et-side-empty">Nothing planned. Double-click to add a task.</span>` : ""}
        </div>`;
      })
      .join("");
    const heads =
      view === "day"
        ? ""
        : days
            .slice(0, 7)
            .map((d) => `<span class="et-cal-dow">${escapeHtml(fmt(d, { weekday: "short" }))}${view === "week" ? ` ${d.getDate()}` : ""}</span>`)
            .join("");

    setSafeHTML(
      pane,
      `${viewTabs()}<div class="et-cal-bar">
        <div class="et-cal-nav">
          <button type="button" class="et-notes-tool" data-cal="prev" aria-label="Previous" data-no-tooltip>&#8249;</button>
          <button type="button" class="et-notes-tool" data-cal="next" aria-label="Next" data-no-tooltip>&#8250;</button>
          <button type="button" class="et-notes-tool et-notes-tool-label" data-cal="today" data-no-tooltip><span>Today</span></button>
        </div>
        <h2 class="et-cal-title">${escapeHtml(title)}</h2>
        <div class="et-notes-seg et-side-tabs et-cal-views" role="tablist" aria-label="Calendar view">
          ${["month", "week", "day"]
            .map((v) => `<button type="button" role="tab" class="et-notes-seg-btn${v === view ? " is-active" : ""}" data-cal-view="${v}" aria-selected="${v === view}">${v[0].toUpperCase() + v.slice(1)}</button>`)
            .join("")}
        </div>
      </div>
      <div class="et-cal-grid is-${view}" role="grid" aria-label="${escapeHtml(title)}">${heads}${cells}</div>`,
    );
  }

  function moveCal(step) {
    const view = calView();
    const d = new Date(calCursor);
    if (view === "month") d.setMonth(d.getMonth() + step, 1);
    else d.setDate(d.getDate() + step * (view === "week" ? 7 : 1));
    calCursor = d;
    if (view !== "month") calSelected = dayKey(d);
    renderTabs();
  }

  function selectDay(key, focus = false) {
    calSelected = key;
    const d = parseDay(key);
    const cur = calCursor;
    if (calView() !== "month" || d.getMonth() !== cur.getMonth() || d.getFullYear() !== cur.getFullYear()) calCursor = d;
    renderTabs();
    if (focus) $("notesTasksPane")?.querySelector(`[data-day="${key}"]`)?.focus();
  }

  function renderClipPane() {
    const editor = $("clipEditor");
    if (!editor) return;
    const item = ClipboardManager.getAll().find((c) => c.id === clipSelected);
    const value = item ? item.text : "";
    if (document.activeElement !== editor || editor.dataset.id !== (item?.id || "")) editor.value = value;
    editor.dataset.id = item?.id || "";
    const date = $("clipDate");
    if (date) date.textContent = item ? longDate(item.timestamp) : "";
    $("clipDeleteBtn")?.toggleAttribute("disabled", !item);
  }

  function renderTabs() {
    const list = $("notesSideList");
    const foot = $("notesSideFoot");
    if (!list || !foot) return;
    if (!tabsBound) sideMode = settings().notesSide || "notes";
    document.querySelectorAll(".et-notes-side .et-notes-seg-btn").forEach((b) => {
      const on = b.dataset.side === sideMode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    });
    const shell = list.closest(".et-notes-shell");
    shell?.classList.toggle("is-clips", sideMode === "clips");
    shell?.classList.toggle("is-tasks", sideMode === "tasks");
    $("notesClipPane")?.toggleAttribute("hidden", sideMode !== "clips");
    $("notesTasksPane")?.toggleAttribute("hidden", sideMode !== "tasks");
    renderHead();

    if (sideMode === "notes") {
      const notes = [...NotesManager.list()].filter((n) => !n.tasks || n.id === NotesManager.getActiveId()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      const activeId = NotesManager.getActiveId();
      list.setAttribute("aria-label", "Notes");
      setSafeHTML(
        list,
        notes
          .map((n) => {
            const title = NotesManager.titleOf(n);
            return `<div class="et-side-item${n.id === activeId ? " is-active" : ""}" role="option" aria-selected="${n.id === activeId}" data-id="${escapeHtml(n.id)}" tabindex="-1">
          <span class="et-side-title">${escapeHtml(title)}</span>
          <span class="et-side-meta"><span>${escapeHtml(shortDate(n.updatedAt))}</span></span>
          <button type="button" class="et-side-del et-side-del-note" tabindex="-1" data-del="${escapeHtml(n.id)}" aria-label="Delete ${escapeHtml(title)}" data-no-tooltip>&times;</button>
        </div>`;
          })
          .join(""),
      );
      const full = notes.length >= NotesManager.MAX_TABS;
      setSafeHTML(foot, `<button type="button" class="st-action-btn primary et-side-add" id="notesTabAdd"${full ? " disabled" : ""}>New note</button>`);
    } else if (sideMode === "tasks") {
      const key = calSelected || todayKey();
      const dayTasks = tasksOn(key);
      list.setAttribute("aria-label", "Tasks for the selected day");
      setSafeHTML(
        list,
        tasksView() === "list"
          ? ""
          : `<h3 class="et-side-day">${escapeHtml(fmt(parseDay(key), { day: "numeric", month: "long", year: "numeric" }))}</h3>
        ${dayTasks.length ? dayTasks.map((t) => taskRow(t)).join("") : `<p class="et-side-empty">Nothing planned for this day.</p>`}`,
      );
      setSafeHTML(foot, `<button type="button" class="st-action-btn primary et-side-add" id="tasksAddBtn">New task</button>`);
      renderTasksPane();
    } else {
      const snippets = ClipboardManager.getAll();
      if (!snippets.some((c) => c.id === clipSelected)) clipSelected = "";
      list.setAttribute("aria-label", "Snippets");
      setSafeHTML(
        list,
        snippets.length
          ? snippets
              .map(
                (c) => `<div class="et-side-item${c.id === clipSelected ? " is-active" : ""}" role="option" aria-selected="${c.id === clipSelected}" data-clip="${escapeHtml(c.id)}" tabindex="-1">
          <span class="et-side-title">${escapeHtml(clipTitle(c))}</span>
          <span class="et-side-meta"><span>${escapeHtml(shortDate(c.timestamp))}</span></span>
          <span class="et-side-actions">
            <button type="button" class="et-side-del et-side-copy" data-copy="${escapeHtml(c.id)}" aria-label="Copy ${escapeHtml(clipTitle(c))}" data-no-tooltip><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
            <button type="button" class="et-side-del et-side-del-note" data-clip-del="${escapeHtml(c.id)}" aria-label="Delete ${escapeHtml(clipTitle(c))}" data-no-tooltip>&times;</button>
          </span>
        </div>`,
              )
              .join("")
          : `<p class="et-side-empty">No snippets yet</p>`,
      );
      setSafeHTML(foot, `<button type="button" class="st-action-btn primary et-side-add" id="clipNewBtn">New snippet</button>`);
      renderClipPane();
    }

    if (tabsBound) return;
    tabsBound = true;
    bindSide(list, foot);
  }

  function deleteSnippet(id) {
    if (id === clipSelected) clearTimeout(clipTimer);
    ClipboardManager.remove(id);
    StorageManager.saveImmediate();
    if (id === clipSelected) clipSelected = "";
    renderTabs();
    ToastSystem.info("Snippet deleted");
  }

  function copyText(text) {
    ClipboardManager.copy(text).then((ok) => (ok ? ToastSystem.success("Copied") : ToastSystem.error("Could not copy")));
  }

  function finishTask(key, row) {
    const item = HomeRenderer.collectTodos().find((t) => t.key === key);
    HomeRenderer.completeTodo(item, row, () => {
      syncFromStore();
      renderTabs();
    });
  }

  function bindSide(list, foot) {
    const seg = document.querySelector(".et-notes-side .et-notes-seg");
    seg?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-side]");
      if (b) setSideMode(b.dataset.side);
    });
    seg?.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const order = ["notes", "tasks", "clips"];
      const next = order[(order.indexOf(sideMode) + (e.key === "ArrowRight" ? 1 : 2)) % 3];
      setSideMode(next);
      document.querySelector(`.et-notes-seg-btn[data-side="${next}"]`)?.focus();
    });
    list.addEventListener("click", (e) => {
      const clipDel = e.target.closest("[data-clip-del]");
      if (clipDel) {
        e.stopPropagation();
        deleteSnippet(clipDel.dataset.clipDel);
        return;
      }
      const del = e.target.closest("[data-del]");
      if (del) {
        e.stopPropagation();
        if (del.dataset.del === NotesManager.getActiveId()) commitCurrent();
        deleteNote(del.dataset.del);
        return;
      }
      const copy = e.target.closest("[data-copy]");
      if (copy) {
        e.stopPropagation();
        const item = ClipboardManager.getAll().find((c) => c.id === copy.dataset.copy);
        if (item) copyText(item.text);
        return;
      }
      const done = e.target.closest("[data-done]");
      if (done) {
        finishTask(done.dataset.done, done.closest(".et-side-item"));
        return;
      }
      const row = e.target.closest(".et-side-item");
      if (!row) return;
      if (row.dataset.clip) {
        clipSelected = row.dataset.clip;
        renderTabs();
      } else if (row.dataset.id) switchTo(row.dataset.id);
    });
    list.addEventListener("keydown", (e) => {
      const rows = [...list.querySelectorAll(".et-side-item")];
      if (!rows.length) return;
      const at = rows.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        (rows[Math.max(0, Math.min(rows.length - 1, at + step))] || rows[0]).focus();
      } else if (e.key === "Enter" && at >= 0) {
        e.preventDefault();
        const keep = rows[at].dataset.clip;
        rows[at].click();
        if (keep) list.querySelector(`[data-clip="${keep}"]`)?.focus();
      } else if ((e.key === "Delete" || e.key === "Backspace") && at >= 0 && rows[at].dataset.id) {
        e.preventDefault();
        deleteNote(rows[at].dataset.id);
      }
    });
    foot.addEventListener("click", (e) => {
      if (e.target.closest("#notesTabAdd")) createNote();
      if (e.target.closest("#tasksAddBtn")) openAddTask();
      if (e.target.closest("#clipNewBtn")) {
        clipSelected = "";
        renderTabs();
        $("clipEditor")?.focus();
      }
    });

    const pane = $("notesTasksPane");
    pane?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("tasksAddInput");
      if (!input) return;
      const text = input.value;
      input.value = "";
      if (!addTask(text, HomeRenderer.dueFromText(text))) input.value = text;
      $("tasksAddInput")?.focus();
    });
    pane?.addEventListener("click", (e) => {
      const done = e.target.closest("[data-done]");
      if (done) return finishTask(done.dataset.done, done.closest(".et-tasks-row"));
      const src = e.target.closest("[data-open-note]");
      if (src) {
        setSideMode("notes");
        switchTo(src.dataset.openNote);
        $("notesArea")?.focus();
        return;
      }
      const nav = e.target.closest("[data-cal]");
      if (nav) {
        if (nav.dataset.cal === "today") {
          calCursor = new Date();
          calSelected = todayKey();
          renderTabs();
        } else moveCal(nav.dataset.cal === "next" ? 1 : -1);
        return;
      }
      const tv = e.target.closest("[data-tasks-view]");
      if (tv) {
        setPref("tasksView", tv.dataset.tasksView);
        renderTabs();
        return;
      }
      const v = e.target.closest("[data-cal-view]");
      if (v) {
        setPref("tasksCal", v.dataset.calView);
        calCursor = parseDay(calSelected || todayKey());
        renderTabs();
        return;
      }
      const plus = e.target.closest("[data-cal-add]");
      if (plus) return openAddTask(plus.dataset.calAdd);
      const cell = e.target.closest("[data-day]");
      if (cell && cell.dataset.day !== calSelected) selectDay(cell.dataset.day);
    });
    pane?.addEventListener("dblclick", (e) => {
      const cell = e.target.closest("[data-day]");
      if (cell) openAddTask(cell.dataset.day);
    });
    pane?.addEventListener("keydown", (e) => {
      const cell = e.target.closest?.("[data-day]");
      if (!cell) return;
      const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: calView() === "month" ? -7 : 0, ArrowDown: calView() === "month" ? 7 : 0 };
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openAddTask(cell.dataset.day);
      } else if (steps[e.key]) {
        e.preventDefault();
        const d = parseDay(cell.dataset.day);
        d.setDate(d.getDate() + steps[e.key]);
        selectDay(dayKey(d), true);
      }
    });

    const editor = $("clipEditor");
    let clipTimer = null;
    editor?.addEventListener("input", () => {
      const text = editor.value;
      if (!clipSelected) {
        if (!text.trim()) return;
        const item = ClipboardManager.add(text);
        if (!item) return;
        item.text = text;
        clipSelected = item.id;
        renderTabs();
        return;
      }
      clearTimeout(clipTimer);
      clipTimer = setTimeout(() => {
        ClipboardManager.update(clipSelected, editor.value);
        const row = list.querySelector(".et-side-item.is-active .et-side-title");
        const item = ClipboardManager.getAll().find((c) => c.id === clipSelected);
        if (row && item) row.textContent = clipTitle(item);
      }, 250);
    });
    editor?.addEventListener("blur", () => {
      clearTimeout(clipTimer);
      if (!clipSelected) return;
      if (editor.value.trim()) ClipboardManager.update(clipSelected, editor.value);
      else {
        ClipboardManager.remove(clipSelected);
        clipSelected = "";
      }
      StorageManager.saveImmediate();
      if (sideMode === "clips") renderTabs();
    });
    $("clipCopyBtn")?.addEventListener("click", () => {
      if (editor?.value.trim()) copyText(editor.value);
      else ToastSystem.info("Nothing to copy yet");
    });
    $("clipPasteBtn")?.addEventListener("click", async () => {
      let text = "";
      try {
        text = await navigator.clipboard.readText();
      } catch {}
      if (!text) {
        editor?.focus();
        ToastSystem.info(`Press ${/Mac/i.test(navigator.platform) ? "⌘" : "Ctrl"}+V to paste`);
        return;
      }
      editor.focus();
      editor.setRangeText(text, editor.selectionStart, editor.selectionEnd, "end");
      editor.dispatchEvent(new Event("input"));
    });
    $("clipDeleteBtn")?.addEventListener("click", () => {
      if (clipSelected) deleteSnippet(clipSelected);
    });
  }

  function runExport(format, message) {
    NotesManager.exportTxt(format);
    ToastSystem.success(message);
  }

  function render() {
    const area = $("notesArea");
    if (!area) return;
    if (document.activeElement !== area) {
      writeEditor(NotesManager.get());
      updateStats(NotesManager.get());
      markSaved(true);
    }
    renderTabs();
    applyFontSize();
    if (!bound) {
      bound = true;
      bindToolbar();
      bindChecklistClicks();

      area.addEventListener("focus", () => {
        if (sessionStart === null) sessionStart = readEditor();
      });

      let editTimer = null;
      area.addEventListener("input", (e) => {
        if (e.inputType === "insertParagraph") {
          const node = getSelection()?.anchorNode;
          const li = (node?.nodeType === Node.TEXT_NODE ? node.parentElement : node)?.closest?.("li[data-checked]");
          if (li && area.contains(li) && !li.textContent.trim()) li.setAttribute("data-checked", "false");
        }
        if (e.inputType.startsWith("delete")) repairHeadings(area);
        if (e.inputType === "insertText" && /\s/.test(e.data || "") || e.inputType === "insertParagraph") linkify(area, true);
        dirty = true;
        lastEditAt = Date.now();
        refreshEmpty();
        clearTimeout(editTimer);
        editTimer = setTimeout(() => {
          commitEdit(true);
          refreshActiveRow();
        }, 150);
      });

      area.addEventListener("click", (e) => {
        const a = e.target.closest("a[href]");
        if (!a) return;
        e.preventDefault();
        if (getSelection()?.isCollapsed !== false) openNoteLink(a);
      });

      area.addEventListener("auxclick", (e) => {
        const a = e.target.closest("a[href]");
        if (!a || e.button !== 1) return;
        e.preventDefault();
        openNoteLink(a);
      });



      area.addEventListener("blur", () => {
        const html = readEditor();
        if (html !== NotesManager.get()) NotesManager.setImmediate(html);
        dirty = false;
        markSaved(true);
        commitSessionToHistory();
        renderTabs();
      });

      area.addEventListener("paste", (e) => {
        const dt = e.clipboardData;
        if (!dt) return;
        e.preventDefault();
        const html = dt.getData("text/html");
        const text = (dt.getData("text/plain") || "").replace(/\r\n?/g, "\n");
        const structured =
          html && /<(p|div|li|ul|ol|h[1-6]|table|blockquote|pre)\b/i.test(html);
        if (structured) {
          document.execCommand("insertHTML", false, NoteHTML.clean(html));
        } else if (text) {
          document.execCommand("insertText", false, text);
        }
        linkify(area, true);
        commitEdit();
      });

      area.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          const node = getSelection()?.focusNode;
          const a = (node?.nodeType === 3 ? node.parentElement : node)?.closest?.("a[href]");
          if (a && area.contains(a)) {
            e.preventDefault();
            openNoteLink(a);
            return;
          }
        }
        if ((e.ctrlKey || e.metaKey) && !e.altKey) {
          const key = e.key.toLowerCase();
          if (key === "s") {
            e.preventDefault();
            $("notesSaveBtn")?.click();
            return;
          }
          if (key === "b" || key === "i" || key === "u") {
            e.preventDefault();
            runCommand(
              key === "b" ? "bold" : key === "i" ? "italic" : "underline",
            );
            return;
          }
        }

        if (e.key === "Tab") {
          e.preventDefault();
          const inList = !!currentBlock()?.closest("li");
          if (inList) exec(e.shiftKey ? "outdent" : "indent");
          else if (!e.shiftKey) exec("insertHTML", "&nbsp;&nbsp;");
          return;
        }

        const historyKey = e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey;
        if (historyKey && e.key === "ArrowUp") {
          const hist = NotesManager.getHistory();
          if (!hist.length) return;
          e.preventDefault();
          if (historyIndex === -1) draftBeforeHistory = readEditor();
          if (historyIndex < hist.length - 1) historyIndex++;
          writeEditor(hist[historyIndex]);
          placeCaret(false);
          dirty = true;
          updateStats(readEditor());
          markSaved(false);
        } else if (historyKey && e.key === "ArrowDown" && historyIndex !== -1) {
          e.preventDefault();
          historyIndex--;
          writeEditor(
            historyIndex === -1
              ? (draftBeforeHistory ?? "")
              : NotesManager.getHistory()[historyIndex],
          );
          placeCaret(true);
          dirty = true;
          updateStats(readEditor());
          markSaved(false);
        }
      });

      $("notesSaveBtn")?.addEventListener("click", () => {
        NotesManager.setImmediate(readEditor());
        commitSessionToHistory();
        markSaved(true);
        ToastSystem.success("Saved");
      });

      $("notesExportBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        NotesManager.set(readEditor());
        const btn = e.currentTarget;
        const r = btn.getBoundingClientRect();
        ContextMenu.openList(r.right, r.bottom + 6, [
          {
            label: "Plain text (.txt)",
            onClick: () => runExport("txt", "Notes exported as text"),
          },
          {
            label: "Markdown (.md)",
            onClick: () => runExport("md", "Notes exported as Markdown"),
          },
          {
            label: "Formatted page (.html)",
            onClick: () => runExport("html", "Notes exported as a web page"),
          },
        ], { alignEnd: true });
      });
    }
  }
  return {
    render,
    flushPending,
    syncFromStore,
    lastEditAt: () => lastEditAt,
    switchTo,
    applyFontSize,
    readEditor,
    renderSide: () => renderTabs(),
  };
})();

const ClipboardRenderer = { render: () => NotesRenderer.renderSide() };

const HomeRenderer = (() => {
  const TODO_LIMIT_SHORT = 3;
  const shortWindow = window.matchMedia("(max-height: 760px)");
  const visibleTodoLimit = () => {
    const want = [3, 5, 7].includes(Number(StorageManager.getSettings().homeTaskCount))
      ? Number(StorageManager.getSettings().homeTaskCount)
      : 3;
    return shortWindow.matches ? Math.min(want, Math.max(3, TODO_LIMIT_SHORT)) : want;
  };
  const MAX_TODO_ORDER = 500;

  function init() {
    renderPinned();
    renderTodos();
    shortWindow.addEventListener?.("change", renderTodos);
    if (typeof PinnedBoards !== "undefined") PinnedBoards.init();
  }
  function render() {
    WidgetsRenderer.applyWidgetVisibility();
    renderPinned();
    renderTodos();
    if (typeof PinnedBoards !== "undefined") PinnedBoards.render();
  }

  let clipTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(clipTimer);
    clipTimer = setTimeout(() => {
      const wrap = $("homeTodos");
      if (wrap && wrap.childElementCount) markClippedTodos(wrap);
    }, 120);
  });

  const WEEKDAYS = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];
  const MONTHS = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ];

  const MONTH_WORDS =
    "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

  function parseDueDate(text) {
    const raw = String(text || "");
    const s = raw.toLowerCase();
    const now = new Date();
    const startOfDay = (d) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const shift = (days) => {
      const d = startOfDay(now);
      d.setDate(d.getDate() + days);
      return d;
    };

    let date = null;
    let matched = "";

    const rel = s.match(/\b(today|tonight|tomorrow|yesterday)\b/);
    if (rel) {
      matched = rel[1];
      date =
        rel[1] === "tomorrow"
          ? shift(1)
          : rel[1] === "yesterday"
            ? shift(-1)
            : shift(0);
    }

    if (!date) {
      const wd = s.match(
        new RegExp(`\\b(next\\s+)?(${WEEKDAYS.join("|")})\\b`),
      );
      if (wd) {
        matched = wd[0];
        const target = WEEKDAYS.indexOf(wd[2]);
        let delta = (target - now.getDay() + 7) % 7;
        if (delta === 0) delta = 7;
        if (wd[1]) delta += 7;
        date = shift(delta);
      }
    }

    if (!date) {
      const md = s.match(
        new RegExp(
          `\\b(?:(\\d{1,2})\\s*(?:st|nd|rd|th)?\\s+(${MONTH_WORDS})|(${MONTH_WORDS})\\s+(\\d{1,2})(?:st|nd|rd|th)?)\\b`,
        ),
      );
      if (md) {
        matched = md[0];
        const day = Number(md[1] || md[4]);
        const mon = MONTHS.indexOf((md[2] || md[3]).slice(0, 3));
        if (day >= 1 && day <= 31 && mon >= 0) {
          let year = now.getFullYear();
          let candidate = new Date(year, mon, day);

          if (candidate < startOfDay(now)) candidate = new Date(++year, mon, day);
          date = candidate;
        }
      }
    }

    if (!date || Number.isNaN(date.getTime())) return null;

    const days = Math.round((date - startOfDay(now)) / 86400000);
    let label;
    if (days === 0) label = "Today";
    else if (days === 1) label = "Tomorrow";
    else if (days === -1) label = "Yesterday";
    else if (days > 1 && days < 7)
      label = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(date);
    else
      label = new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }).format(date);

    return { date, label, matched, overdue: days < 0 };
  }

  function scheduledDue(due) {
    const date = new Date(due.length > 10 ? due : `${due}T23:59`);
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const now = new Date();
    const days = Math.round((day - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    const dayLabel =
      days === 0 ? "Today" : days === 1 ? "Tomorrow" : days === -1 ? "Yesterday" : new Intl.DateTimeFormat(undefined, days > 1 && days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" }).format(day);
    const label = due.length > 10 ? `${dayLabel}, ${due.slice(11)}` : dayLabel;
    return { date: day, label, matched: label, overdue: date < now };
  }

  const dueOf = (item) => (item.due ? scheduledDue(item.due) : parseDueDate(item.text));

  function dueFromText(text) {
    const hit = parseDueDate(text);
    if (!hit || hit.overdue) return "";
    const two = (n) => String(n).padStart(2, "0");
    const day = `${hit.date.getFullYear()}-${two(hit.date.getMonth() + 1)}-${two(hit.date.getDate())}`;
    const t = String(text).toLowerCase().match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (!t) return day;
    const hour = t[3] ? (Number(t[1]) % 12) + (t[3] === "pm" ? 12 : 0) : Number(t[4]);
    return `${day}T${two(hour)}:${t[2] || t[5] || "00"}`;
  }

  const todoOrderKey = (noteId, text) =>
    `${noteId}::${String(text).trim().toLowerCase()}`;

  function savedTodoOrder() {
    const order = StorageManager.getData().todoOrder;
    return Array.isArray(order)
      ? order.filter((k) => typeof k === "string").slice(0, MAX_TODO_ORDER)
      : [];
  }

  function saveTodoOrder(keys) {
    StorageManager.getData().todoOrder = keys.slice(0, MAX_TODO_ORDER);
    StorageManager.save();
  }

  function collectTodos() {
    const tasksId = NotesManager.list().find((n) => n.tasks)?.id || "-";
    const notes = [...NotesManager.list()].filter((n) => !tasksId || n.id === tasksId).sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
    );
    const items = [];
    const seen = new Map();
    for (const note of notes) {
      for (const entry of NoteHTML.pendingChecklistItems(note.text)) {
        const base = todoOrderKey(note.id, entry.text);
        const n = seen.get(base) || 0;
        seen.set(base, n + 1);
        items.push({
          noteId: note.id,
          noteTitle: NotesManager.titleOf(note),
          text: entry.text,
          due: entry.due,

          index: entry.index,
          key: n ? `${base}#${n}` : base,
        });
      }
    }
    const rank = new Map(savedTodoOrder().map((k, i) => [k, i]));
    return items
      .map((item, i) => ({ item, i }))
      .sort((a, b) => {
        const ra = rank.has(a.item.key) ? rank.get(a.item.key) : Infinity;
        const rb = rank.has(b.item.key) ? rank.get(b.item.key) : Infinity;
        return ra === rb ? a.i - b.i : ra - rb;
      })
      .map((x) => x.item);
  }

  function reorderTodos(key, toIndex) {
    const keys = collectTodos().map((t) => t.key);
    const from = keys.indexOf(key);
    if (from < 0) return false;
    keys.splice(from, 1);
    const to = Math.max(0, Math.min(keys.length, toIndex));
    if (to === from) return false;
    keys.splice(to, 0, key);
    saveTodoOrder(keys);
    renderTodos();
    return true;
  }

  let todoDraft = "";
  let todosCleared = false;

  function createTodoComposer() {
    const form = document.createElement("form");
    form.className = "et-home-todo-compose";
    setSafeHTML(form, `
      <div class="et-home-todo-entry">
        <input id="homeTodoInput" type="text" placeholder="Add a task" maxlength="500" aria-label="Add a task; press Enter to save" autocomplete="off" required />
      </div>`);
    const input = form.querySelector("input");
    input.value = todoDraft;
    input.addEventListener("input", () => { todoDraft = input.value; input.setCustomValidity(""); });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!input.value.trim()) { input.setCustomValidity("Enter a to-do first."); input.reportValidity(); return; }
      NotesRenderer.flushPending();
      const previous = new Set(collectTodos().map((t) => t.key));
      const note = NotesManager.addChecklistItem(input.value, NotesManager.tasksNoteId(), dueFromText(input.value));
      if (!note) { ToastSystem.info("The Tasks list is full. Finish a few tasks first."); return; }
      const todos = collectTodos();
      const added = todos.find((t) => t.noteId === note.id && !previous.has(t.key));
      if (added) saveTodoOrder([added.key, ...todos.filter((t) => t.key !== added.key).map((t) => t.key)]);
      todoDraft = "";
      input.value = "";
      NotesRenderer.syncFromStore();
      renderTodos();
      HomeGrid.onWidgetsChanged();
      input.focus({ preventScroll: true });
    });
    return form;
  }

  function renderTodos() {
    const wrap = $("homeTodos");
    if (!wrap) return;

    if (StorageManager.getSettings().widgets?.notesTodos === false) {
      wrap.style.display = "none";
      wrap.replaceChildren();
      return;
    }

    let content = wrap.querySelector(":scope > .et-home-todos-content");
    if (!content) {
      content = document.createElement("div");
      content.className = "et-home-todos-content";
      wrap.replaceChildren(content, createTodoComposer());
    }
    const all = collectTodos();
    if (!all.length) {
      wrap.style.display = "flex";
      const label = document.createElement("div");
      label.className = "et-home-todos-label";
      label.textContent = "Tasks";
      content.replaceChildren(label);
      if (todosCleared) {
        const name = String(StorageManager.getSettings().displayName || "").trim();
        const clear = document.createElement("p");
        clear.className = "et-home-todos-clear";
        clear.textContent = name ? `All done, ${name}.` : "All done.";
        content.append(clear);
      }
      return;
    }
    todosCleared = false;

    const items = all.slice(0, visibleTodoLimit());
    wrap.style.display = "flex";
    const frag = document.createDocumentFragment();

    const label = document.createElement("div");
    label.className = "et-home-todos-label";
    label.textContent = "Tasks";
    frag.appendChild(label);

    const list = document.createElement("div");
    list.className = "et-home-todo-list";
    list.setAttribute("role", "list");

    items.forEach((item) => {
      const due = dueOf(item);

      const row = document.createElement("div");
      row.className = `et-home-todo${pendingTodoDeletes.has(item.key) ? " is-striking" : ""}`;
      row.setAttribute("role", "listitem");

      const box = document.createElement("button");
      box.type = "button";
      box.className = "et-home-todo-box";
      box.setAttribute("aria-label", `Mark "${item.text}" as done`);
      box.title = "Done";

      const open = document.createElement("button");
      open.type = "button";
      open.className = "et-home-todo-open";
      setSafeHTML(
        open,
        `
        <span class="et-home-todo-text">${escapeHtml(item.text)}</span>
        ${
          due
            ? `<span class="et-home-todo-due${due.overdue ? " is-overdue" : ""}">${escapeHtml(due.label)}</span>`
            : ""
        }
      `,
      );

      box.addEventListener("click", () => completeTodo(item, row));
      open.addEventListener("click", () => {
        ViewController.show("notes");
        NotesRenderer.switchTo(item.noteId);
      });

      row.append(box, open);
      list.appendChild(row);
    });
    frag.appendChild(list);

    if (all.length > items.length) {
      const hidden = all.length - items.length;
      const more = document.createElement("button");
      more.type = "button";
      more.className = `et-home-todos-more${hidden ? "" : " is-quiet"}`;
      more.textContent = hidden ? `+${hidden} more` : "Reorder";
      more.setAttribute(
        "aria-label",
        hidden ? `Show all ${all.length} tasks` : "Reorder tasks",
      );
      more.addEventListener("click", openTodoModal);
      frag.appendChild(more);
    }

    content.replaceChildren(frag);
    markClippedTodos(wrap);
  }

  const GRIP_SVG =
    '<svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg>';
  const chevronSvg = (up) =>
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="${up ? "18 15 12 9 6 15" : "6 9 12 15 18 9"}"/></svg>`;

  function openTodoModal() {
    showCustomModal(
      "Tasks",
      `
      <p class="et-todo-modal-hint">The first ${visibleTodoLimit()} show on Home. Drag to reorder, or use Alt+Up/Down.</p>
      <div class="et-todo-modal-list" id="todoModalList" role="list" aria-label="Open tasks"></div>`,
      () => true,
      "Done",
    );

    $("modalCancelBtn")?.remove();
    paintTodoModal();
    $("todoModalList")?.querySelector(".et-todo-m-row")?.focus();
  }

  function paintTodoModal(focusKey, focusSel = "") {
    const host = $("todoModalList");
    if (!host) return;
    const all = collectTodos();
    const limit = visibleTodoLimit();

    setSafeHTML(
      host,
      all.length
        ? all
            .map((it, i) => {
              const due = dueOf(it);
              return `
        ${i === limit ? `<div class="et-todo-m-divider" role="presentation">Not on Home</div>` : ""}
        <div class="et-todo-m-row${pendingTodoDeletes.has(it.key) ? " is-striking" : ""}" role="listitem" tabindex="0" draggable="true" data-key="${escapeHtml(it.key)}" aria-label="${escapeHtml(it.text)}. ${i + 1} of ${all.length}.">
          <span class="et-todo-m-grip" aria-hidden="true">${GRIP_SVG}</span>
          <button type="button" class="et-home-todo-box et-todo-m-box" data-act="done" aria-label="Mark &quot;${escapeHtml(it.text)}&quot; as done" title="Done"></button>
          <span class="et-todo-m-text">${escapeHtml(it.text)}${due ? `<span class="et-todo-m-note">${escapeHtml(due.label)}</span>` : ""}</span>
          <button type="button" class="et-todo-m-move" data-act="up" aria-label="Move up" title="Move up (Alt+Up)" ${i === 0 ? "disabled" : ""}>${chevronSvg(true)}</button>
          <button type="button" class="et-todo-m-move" data-act="down" aria-label="Move down" title="Move down (Alt+Down)" ${i === all.length - 1 ? "disabled" : ""}>${chevronSvg(false)}</button>
        </div>`;
            })
            .join("")
        : `<div class="et-todo-m-empty">Nothing left to do.</div>`,
    );

    if (focusKey) {
      const row = host.querySelector(`[data-key="${CSS.escape(focusKey)}"]`);
      let target = focusSel ? row?.querySelector(focusSel) : row;
      if (!target || target.disabled) target = row;
      target?.focus();
    }

    if (host.__bound) return;
    host.__bound = true;

    const indexOf = (key) => collectTodos().findIndex((t) => t.key === key);

    host.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      const row = btn?.closest(".et-todo-m-row");
      if (!row) return;
      const key = row.dataset.key;
      if (btn.dataset.act === "done") {
        const item = collectTodos().find((t) => t.key === key);
        if (item) completeTodo(item, row, () => paintTodoModal());
        return;
      }
      const step = btn.dataset.act === "up" ? -1 : 1;
      if (reorderTodos(key, indexOf(key) + step))
        paintTodoModal(key, `[data-act="${btn.dataset.act}"]`);
    });

    host.addEventListener("keydown", (e) => {
      const row = e.target.closest?.(".et-todo-m-row");
      if (!row || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const up = e.key === "ArrowUp";
      if (e.altKey) {
        e.preventDefault();
        const key = row.dataset.key;
        const sel = e.target === row ? "" : `[data-act="${e.target.dataset.act}"]`;
        if (reorderTodos(key, indexOf(key) + (up ? -1 : 1))) paintTodoModal(key, sel);
      } else if (e.target === row) {
        e.preventDefault();
        const rows = [...host.querySelectorAll(".et-todo-m-row")];
        rows[rows.indexOf(row) + (up ? -1 : 1)]?.focus();
      }
    });

    let dragKey = null;
    const clearMarks = () =>
      host
        .querySelectorAll(".drop-before, .drop-after")
        .forEach((el) => el.classList.remove("drop-before", "drop-after"));

    host.addEventListener("dragstart", (e) => {
      const row = e.target.closest?.(".et-todo-m-row");
      if (!row) return;
      dragKey = row.dataset.key;
      row.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", dragKey);
      } catch {}
    });

    host.addEventListener("dragover", (e) => {
      if (!dragKey) return;
      e.preventDefault();
      const row = e.target.closest?.(".et-todo-m-row");
      clearMarks();
      if (!row || row.dataset.key === dragKey) return;
      const r = row.getBoundingClientRect();
      row.classList.add(e.clientY > r.top + r.height / 2 ? "drop-after" : "drop-before");
    });

    host.addEventListener("drop", (e) => {
      if (!dragKey) return;
      e.preventDefault();
      const key = dragKey;
      dragKey = null;
      const target = host.querySelector(".drop-before, .drop-after");
      clearMarks();
      if (!target) return;
      const rest = collectTodos()
        .map((t) => t.key)
        .filter((k) => k !== key);
      const to =
        rest.indexOf(target.dataset.key) +
        (target.classList.contains("drop-after") ? 1 : 0);
      if (reorderTodos(key, to)) paintTodoModal(key);
    });

    host.addEventListener("dragend", () => {
      dragKey = null;
      clearMarks();
      host
        .querySelectorAll(".is-dragging")
        .forEach((el) => el.classList.remove("is-dragging"));
    });
  }

  function markClippedTodos(wrap) {
    for (const el of wrap.querySelectorAll(".et-home-todo-text")) {
      el.classList.toggle("is-clipped", el.scrollWidth - el.clientWidth > 1);
    }
  }

  const pendingTodoDeletes = new Map();
  const TODO_UNDO_MS = 3000;

  function deleteTodoLine(key) {
    const item = collectTodos().find((t) => t.key === key);
    if (!item) return false;
    const note = NotesManager.list().find((n) => n.id === item.noteId);
    if (!note) return false;
    const updated = NoteHTML.removeChecklistItem(note.text, item.index);
    if (updated == null) return false;
    note.text = updated;
    note.updatedAt = Date.now();
    const data = StorageManager.getData();

    if (data.activeNoteId === note.id) data.notes = updated;
    StorageManager.saveImmediate();
    return true;
  }

  function completeTodo(item, row, after) {
    if (!item || pendingTodoDeletes.has(item.key)) return;
    row?.classList.add("is-striking", "just-done");
    const left = collectTodos().filter((t) => t.key !== item.key && !pendingTodoDeletes.has(t.key)).length;
    const label = item.text.length > 42 ? item.text.slice(0, 41).trimEnd() + "…" : item.text;

    const finish = () => {
      renderTodos();
      after?.();
    };
    const commit = () => {
      const pending = pendingTodoDeletes.get(item.key);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingTodoDeletes.delete(item.key);
      pending.toast?.dismiss();
      deleteTodoLine(item.key);
      todosCleared = !collectTodos().length;
      NotesRenderer.syncFromStore();
      finish();
    };
    const undo = () => {
      const pending = pendingTodoDeletes.get(item.key);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingTodoDeletes.delete(item.key);
      finish();
    };

    const timer = setTimeout(commit, TODO_UNDO_MS);
    const toast = ToastSystem.action(left ? `Done: ${label}` : "That was the last one. Nice work.", "Undo", undo, "success", TODO_UNDO_MS);
    pendingTodoDeletes.set(item.key, { timer, toast, commit });
  }

  window.addEventListener("pagehide", () => {
    [...pendingTodoDeletes.values()].forEach((pending) => pending.commit());
  });

  function showAddPinModal() {
    const boards = BoardManager.getAll();
    if (!boards.length) {
      ToastSystem.info("Create a board first");
      ViewController.show("boards");
      return;
    }

    showCustomModal(
      "Pin a link to Home",
      `
      <div class="dialog-stack">
        <div class="dialog-field">
          <label class="dialog-label" for="pinUrlInp">Link</label>
          <input type="text" id="pinUrlInp" class="dialog-input" inputmode="url" placeholder="example.com" />
        </div>
        <div class="dialog-field">
          <label class="dialog-label" for="pinTitleInp">Title (optional)</label>
          <input type="text" id="pinTitleInp" class="dialog-input" placeholder="Uses the link if left empty" />
        </div>
      </div>`,
      () => {
        const titleEl = $("pinTitleInp");
        const urlEl = $("pinUrlInp");
        const title = titleEl.value.trim();
        const url = urlEl.value.trim();
        if (!url) {
          markInvalid(urlEl, true);
          showModalError("Enter a link, like example.com.");
          return false;
        }

        const existing = BoardGuess.findUrl(BoardManager.getAll(), /^https?:\/\//i.test(url) ? url : `https://${url}`);
        if (existing?.bm.pinnedToHome) {
          markInvalid(urlEl, true);
          showModalError("That link is already pinned.");
          return false;
        }
        const boardId = existing?.board.id || boards[0]?.id;
        const bm = existing?.bm || BookmarkManager.add(boardId, title || url, url, []);
        if (!bm) {
          markInvalid(urlEl, true);
          showModalError("That does not look like a valid link.");
          return false;
        }
        if (BookmarkManager.togglePin(boardId, bm.id) === null) {
          ToastSystem.error(
            `Home fits ${BookmarkManager.PIN_LIMIT} links. Unpin one, or keep the rest on a board.`,
          );
        } else {
          ToastSystem.success("Pinned to Home");
        }
        StorageManager.saveImmediate();
        renderPinned();
        BoardRenderer.renderBoards();
        return true;
      },
      "Pin link",
    );
  }

  function renderPinned() {
    const wrap = $("homePinned");
    if (!wrap) return;
    const settings = StorageManager.getSettings();
    const linksOn = !settings.hidePinnedOnHome;
    if (!linksOn) {
      wrap.style.display = "none";
      return;
    }
    const pinned = linksOn ? BookmarkManager.getPinned() : [];
    const oneColumn = Number(settings.pinsColumns) === 1;
    const chosen = [2, 3].includes(Number(settings.pinsPer)) ? Number(settings.pinsPer) : 0;
    const per = chosen || (oneColumn && pinned.length + 1 > 5 ? 5 : 0);
    const byCols = !oneColumn && per > 0;
    const byRows = oneColumn && per > 0;
    wrap.dataset.display = oneColumn || byCols ? "grid" : "flex";
    wrap.style.display = wrap.dataset.display;
    wrap.classList.toggle("has-fixed-cols", (oneColumn && !per) || byCols);
    wrap.classList.toggle("has-fixed-rows", byRows);
    wrap.classList.toggle("is-column", oneColumn);
    wrap.classList.toggle("has-titles", settings.pinTitles === "show");
    if (byCols) wrap.style.setProperty("--pins-cols", String(per));
    else if (oneColumn && !per) wrap.style.setProperty("--pins-cols", "1");
    else wrap.style.removeProperty("--pins-cols");
    if (byRows) wrap.style.setProperty("--pins-rows", String(per));
    else wrap.style.removeProperty("--pins-rows");

    const frag = document.createDocumentFragment();

    pinned.forEach((bm) => {
      const cell = document.createElement("div");
      cell.className = "dock-pin-wrap";
      cell.draggable = true;
      cell.dataset.id = bm.id;

      cell.addEventListener("dragstart", (e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", bm.id);
        cell.style.opacity = "0.5";
      });
      cell.addEventListener("dragend", () => (cell.style.opacity = ""));
      cell.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (cell.style.transform !== "scale(1.05)")
          cell.style.transform = "scale(1.05)";
      });
      cell.addEventListener("dragleave", (e) => {
        if (e.relatedTarget && cell.contains(e.relatedTarget)) return;
        cell.style.transform = "";
      });
      cell.addEventListener("drop", (e) => {
        e.preventDefault();
        cell.style.transform = "";
        const draggedId = e.dataTransfer.getData("text/plain");
        if (draggedId && draggedId !== bm.id) {
          const arr = Array.from(wrap.children)
            .filter((c) => c.dataset.id)
            .map((c) => c.dataset.id);
          const fromIdx = arr.indexOf(draggedId);
          const toIdx = arr.indexOf(bm.id);
          if (fromIdx > -1 && toIdx > -1) {
            arr.splice(fromIdx, 1);
            arr.splice(toIdx, 0, draggedId);
            BookmarkManager.reorderPinned(arr);
            renderPinned();
          }
        }
      });

      const a = document.createElement("a");
      a.className = "dock-pin";
      a.href = safeHref(bm.url);
      a.setAttribute("data-id", bm.id);
      let pinName = (bm.title || "").trim();
      if (!pinName) {
        try { pinName = new URL(bm.url).hostname.replace(/^www\./, ""); } catch { pinName = bm.url; }
      }
      a.setAttribute("aria-label", pinName);
      setSafeHTML(
        a,
        `
        <span class="dock-pin-icon">
          <img class="dock-pin-fav" ${faviconAttr(bm.url)} alt="" width="26" height="26" />
        </span>
        ${StorageManager.getSettings().pinTitles === "show" ? `<span class="dock-pin-label">${escapeHtml(pinName)}</span>` : ""}
      `,
      );
      wireFavicons(a);

      const menuBtn = document.createElement("button");
      menuBtn.type = "button";
      menuBtn.className = "dock-pin-menu-btn";
      menuBtn.setAttribute("aria-label", `Options for ${bm.title}`);
      setSafeHTML(
        menuBtn,
        `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="19" r="2.2"/></svg>`,
      );

      const showMenu = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const r = menuBtn.getBoundingClientRect();
        if (typeof ContextMenu !== "undefined") {
          ContextMenu.show(
            e.clientX || r.left,
            e.clientY || r.bottom + 4,
            bm.boardId,
            bm,
          );
        }
      };

      a.addEventListener("contextmenu", showMenu);
      menuBtn.addEventListener("click", showMenu);

      a.addEventListener("keydown", (e) => {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) showMenu(e);
      });

      cell.append(a, menuBtn);
      frag.appendChild(cell);
    });

    if (!linksOn || pinned.length >= BookmarkManager.PIN_LIMIT) {
      wrap.replaceChildren(frag);
      balancePins();
      return;
    }

    const add = document.createElement("button");
    add.type = "button";
    add.className = "dock-pin dock-pin-add";
    add.setAttribute("aria-label", "Add a link and pin it to Home");
    setSafeHTML(
      add,
      `
      <span class="dock-pin-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      </span>
    `,
    );
    add.addEventListener("click", showAddPinModal);
    frag.appendChild(add);
    wrap.replaceChildren(frag);
    balancePins();
    paintHomeIconsNotice(wrap, pinned.length);
  }

  function paintHomeIconsNotice(wrap, count) {
    let bar = $("homeIconsNotice");
    const need = DataConsent.gated && count > 0 && !DataConsent.has("bookmarksInfo") && !StorageManager.getSettings().iconsNoticeDismissed;
    if (!need) {
      bar?.remove();
      return;
    }
    if (bar) return;
    bar = document.createElement("div");
    bar.id = "homeIconsNotice";
    bar.className = "et-home-icons-notice";
    setSafeHTML(bar, `<button type="button" data-act="allow">Show website icons</button><button type="button" class="et-home-icons-x" data-act="dismiss" aria-label="Keep icons off"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`);
    bar.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (act === "allow") enableWebIcons().then((ok) => ok && bar.remove());
      if (act === "dismiss") {
        StorageManager.getSettings().iconsNoticeDismissed = true;
        StorageManager.saveSettings();
        bar.remove();
      }
    });
    wrap.append(bar);
  }

  document.addEventListener("et:icons-allowed", () => $("homeIconsNotice")?.remove());

  let balanceQueued = 0;
  function balancePins() {
    if (balanceQueued) return;
    balanceQueued = requestAnimationFrame(() => {
      balanceQueued = 0;
      const wrap = $("homePinned");
      if (!wrap || wrap.dataset.display !== "flex") return wrap?.style.removeProperty("max-width");
      wrap.style.removeProperty("max-width");
      const items = [...wrap.children].filter((c) => c.offsetWidth && getComputedStyle(c).position !== "absolute");
      if (items.length < 3) return;
      const top0 = items[0].offsetTop;
      const perRow = items.filter((c) => Math.abs(c.offsetTop - top0) < 2).length;
      if (perRow >= items.length) return;
      const rows = Math.ceil(items.length / perRow);
      const per = Math.ceil(items.length / rows);
      if (per >= perRow) return;
      const gap = parseFloat(getComputedStyle(wrap).columnGap) || 0;
      const step = items[1].offsetLeft - items[0].offsetLeft || items[0].offsetWidth + gap;
      wrap.style.setProperty("max-width", `${Math.ceil(step * per - gap + 1)}px`, "important");
    });
  }
  window.addEventListener("resize", () => balancePins(), { passive: true });

  return { init, render, renderPinned, renderTodos, openTodoModal, showAddPinModal, collectTodos, completeTodo, dueFromText };
})();
