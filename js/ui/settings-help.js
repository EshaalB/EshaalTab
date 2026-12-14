"use strict";

(() => {
  const S = window.SettingsShared;

  function renderHelp() {
    const item = (title, body, kbd) => `
      <div class="help-item">
        <div class="help-item-head">
          <span class="help-item-title">${title}</span>
          ${kbd ? `<span class="help-kbd">${kbd}</span>` : ""}
        </div>
        ${body ? `<div class="help-item-body">${body}</div>` : ""}
      </div>`;

    return `
      <div class="st-container">
        <div class="st-card help-card help-tour">
          <div class="help-tour-copy">
            <div class="help-item-title">New here, or just updated?</div>
            <div class="help-item-body">A one-minute tour of Home shows where everything is.</div>
          </div>
          <button type="button" class="st-action-btn primary" id="stTourBtn">Show me around</button>
        </div>

        <div class="st-group-title">Save pages</div>
        <div class="st-card help-card">
          ${item("Save to Inbox", "Press the shortcut on any site.", "Alt+Shift+S")}
          ${item("Right-click", "Choose <b>Save to EshaalTab</b> on a page or link.")}
          ${item("Pick a board", "Click the EshaalTab toolbar icon.")}
        </div>

        <div class="st-group-title">Boards and pins</div>
        <div class="st-card help-card">
          ${item("Add", "<b>+ Add link</b> or <b>+ Add board</b> on the Boards page. Drag to reorder.")}
          ${item("Pin to Home", "Right-click a link and choose <b>Pin to Home</b>. Up to 8.")}
          ${item("Open all", "Board menu → <b>Open all in tabs</b>.")}
        </div>

        <details class="help-shortcuts">
          <summary class="st-group-title">Keyboard shortcuts</summary>
          <p class="st-hint">On a Mac, use ⌘ instead of Ctrl.</p>
          <div class="help-keys-grid">
        <div class="st-card help-card help-keys"><div class="help-keys-title">Everywhere</div>
          ${item("Quick search", "", "Ctrl K")}
          ${item("Go to Home, Boards, Notepad", "", "Ctrl 1 / 2 / 3")}
          ${item("Save the page you're on", "", "Alt Shift S")}
          ${item("Close a dialog or menu", "", "Esc")}
        </div>

        <div class="st-card help-card help-keys"><div class="help-keys-title">Quick search</div>
          ${item("Move through results", "", "↑ ↓")}
          ${item("Jump 5 results", "", "PgUp PgDn")}
          ${item("First or last result", "", "Ctrl Home / End")}
          ${item("Open", "", "Enter")}
          ${item("Open in a new tab", "", "Ctrl Enter")}
          ${item("Commands", "", "/")}
        </div>

        <div class="st-card help-card help-keys"><div class="help-keys-title">Notepad</div>
          ${item("Bold, italic, underline", "", "Ctrl B / I / U")}
          ${item("Save now", "", "Ctrl S")}
          ${item("Indent a list item", "", "Tab")}
          ${item("Outdent", "", "Shift Tab")}
          ${item("Earlier versions of a note", "", "Alt Shift ↑ / ↓")}
          ${item("Open a link", "", "Ctrl click")}
          ${item("Switch Notes, Tasks, Snippets", "", "← →")}
          ${item("Move through the list", "", "↑ ↓")}
          ${item("Delete the selected note", "", "Delete")}
        </div>

        <div class="st-card help-card help-keys"><div class="help-keys-title">Calendar</div>
          ${item("Move between days", "", "Arrow keys")}
          ${item("New task on that day", "", "Enter")}
        </div>

        <div class="st-card help-card help-keys"><div class="help-keys-title">Focus timer</div>
          ${item("Start or pause", "", "Space")}
          ${item("Reset", "", "R")}
        </div>

        <div class="st-card help-card help-keys"><div class="help-keys-title">Arrange Home</div>
          ${item("Move", "", "Arrow keys")}
          ${item("Resize", "", "Shift arrows")}
          ${item("Rotate or scale", "", "R / S")}
          ${item("Undo, redo", "", "Ctrl Z / Ctrl Y")}
          ${item("Select several", "", "Shift click")}
          ${item("Keep to one direction", "", "Shift drag")}
          ${item("Resize from the centre", "", "Alt resize")}
          ${item("Snap to the grid", "", "Ctrl drag")}
          ${item("Move without guides", "", "Alt drag")}
          ${item("Hide the widget", "", "Delete")}
          ${item("Finish", "", "Enter")}
        </div>

          </div>
        </details>
      </div>`;
  }

  S.registerTab("help", {
    render: () => renderHelp(),
    bind: () => {
      const hints = [...document.querySelectorAll(".help-kbd")].filter((el) => /^Alt.?Shift.?S$/.test(el.textContent.trim()));
      const api = typeof chrome !== "undefined" ? chrome : null;
      api?.commands?.getAll?.((cmds) => {
        const save = (cmds || []).find((c) => c.name === "save-current-tab");
        if (!save) return;
        hints.forEach((hint) => (hint.textContent = save.shortcut || "Not set: choose one at chrome://extensions/shortcuts"));
      });
      $("stTourBtn")?.addEventListener("click", () => {
        S.closeSideSheet?.();
        setTimeout(() => Tour.start(), 250);
      });
    },
  });
})();
