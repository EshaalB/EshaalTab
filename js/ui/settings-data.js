"use strict";

(() => {
  const S = window.SettingsShared;
  const { applyTheme, applyPresetShell, applyCursor, applyWallpaper } = S;
  const renderSideSheetContent = (...a) => S.renderSideSheetContent(...a);

  function parseCsv(text) {
    const rows = [];
    let row = [],
      field = "",
      inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c !== '"') {
          field += c;
          continue;
        }
        if (text[i + 1] === '"') {
          field += '"';
          i++;
          continue;
        }
        inQuotes = false;
        continue;
      }
      if (c === '"') {
        inQuotes = true;
        continue;
      }
      if (c === ",") {
        row.push(field);
        field = "";
        continue;
      }
      if (c === "\r") continue;
      if (c === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        continue;
      }
      field += c;
    }
    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  const splitTags = (raw) =>
    String(raw || "")
      .split(/[,|]/)
      .map((t) => t.trim())
      .filter(Boolean);

  function normalizeCollectionPath(raw) {
    const parts = String(raw || "")
      .split(/[\/>]|\s+›\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    return parts.length ? parts.join(" / ") : "";
  }

  function folderResolver() {
    const byName = new Map(BoardManager.getAll().map((b) => [b.name, b]));
    return (name) => {
      const key = normalizeCollectionPath(name) || "Raindrop Imports";
      let board = byName.get(key);
      if (!board) {
        board = BoardManager.addBoard(key);
        byName.set(key, board);
      }
      return board;
    };
  }

  function importRaindropCsv(text) {
    const rows = parseCsv(text.replace(/^﻿/, ""));
    if (!rows.length) return 0;

    const header = rows[0].map((h) => h.trim().toLowerCase());
    const col = (...names) => {
      for (const n of names) {
        const i = header.indexOf(n);
        if (i >= 0) return i;
      }
      return -1;
    };
    const iUrl = col("url", "link");
    if (iUrl < 0) return -1;
    const iTitle = col("title", "name");
    const iFolder = col("folder", "collection");
    const iTags = col("tags", "tag");

    const boardFor = folderResolver();
    let count = 0;
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const url = (cells[iUrl] || "").trim();
      if (!url || !/^https?:\/\//i.test(url)) continue;
      if (!Array.isArray(cells)) continue;
      const board = boardFor(iFolder >= 0 ? cells[iFolder] : "");
      const title = (iTitle >= 0 && (cells[iTitle] || "").trim()) || url;
      BookmarkManager.add(
        board.id,
        title,
        url,
        iTags >= 0 ? splitTags(cells[iTags]) : [],
      );
      count++;
    }
    return count;
  }

  function importRaindropJson(text) {
    const json = JSON.parse(text);
    const items = Array.isArray(json) ? json : json.items || [];
    const boardFor = folderResolver();
    let count = 0;
    items.forEach((item) => {
      if (!item || !item.url) return;
      const c = item.collection || {};
      const path =
        (Array.isArray(c.path) ? c.path.join("/") : c.path) ||
        (c.parent && c.parent.title
          ? `${c.parent.title}/${c.title || ""}`
          : "") ||
        c.title ||
        item.folder;
      const board = boardFor(path);
      const tags = Array.isArray(item.tags) ? item.tags : splitTags(item.tags);
      BookmarkManager.add(board.id, item.title || item.url, item.url, tags);
      count++;
    });
    return count;
  }

  function parseRaindropFile(file) {
    const reader = new FileReader();
    reader.onerror = () => ToastSystem.error("Could not read that file.");
    reader.onload = (e) => {
      const text = String(e.target.result || "");
      const isJson = /\.json$/i.test(file.name) || /^\s*[[{]/.test(text);
      let count;
      try {
        count = isJson ? importRaindropJson(text) : importRaindropCsv(text);
      } catch (err) {
        ToastSystem.error(
          `Couldn't parse that ${isJson ? "JSON" : "CSV"} file.`,
        );
        return;
      }
      if (count === -1) {
        ToastSystem.error(
          'No "url" column found. The CSV needs a url column.',
        );
        return;
      }
      if (!count) {
        ToastSystem.error("No bookmarks found in that file.");
        return;
      }
      StorageManager.saveImmediate();
      BoardRenderer.renderBoards();
      HomeRenderer.renderPinned();
      ToastSystem.success(
        `Imported ${count} bookmark${count === 1 ? "" : "s"} `,
      );
    };
    reader.readAsText(file);
  }

  function removeDuplicateBookmarks() {
    const seen = new Set();
    let removed = 0;
    BoardManager.getAll().forEach((b) => {
      b.bookmarks = b.bookmarks.filter((bm) => {
        const key = String(bm.url || "")
          .trim()
          .toLowerCase()
          .replace(/\/+$/, "");
        if (!key) return true;
        if (seen.has(key)) {
          removed++;
          return false;
        }
        seen.add(key);
        return true;
      });
    });
    if (removed) StorageManager.save();
    return removed;
  }

  const liveSettings = () =>
    new Proxy(
      {},
      {
        get: (_, k) => StorageManager.getSettings()[k],
        set: (_, k, v) => {
          StorageManager.getSettings()[k] = v;
          return true;
        },
        deleteProperty: (_, k) => {
          delete StorageManager.getSettings()[k];
          return true;
        },
        has: (_, k) => k in StorageManager.getSettings(),
        ownKeys: () => Reflect.ownKeys(StorageManager.getSettings()),
        getOwnPropertyDescriptor: (_, k) => {
          const d = Object.getOwnPropertyDescriptor(
            StorageManager.getSettings(),
            k,
          );
          return d ? { ...d, configurable: true } : undefined;
        },
      },
    );

  function syncStatusText() {
    if (!DataSync.available()) return "Needs the installed extension with browser sync turned on.";
    const st = DataSync.state();
    const on = StorageManager.getSettings().syncData === true;
    if (!on) return "Boards, notes, tasks and your library, through your Chrome or Firefox account. Free, with no new account. Wallpapers stay on each computer.";
    if (st.status === "full") return `Too much to sync (${Math.round(st.size / 1024)} KB of ${Math.round(DataSync.LIMIT / 1024)} KB). Trim old notes or sessions, then switch it off and on.`;
    if (st.status === "error") return "Could not reach browser sync. It will try again.";
    if (!st.at) return "On. Waiting for the first sync.";
    const mins = Math.round((Date.now() - st.at) / 60000);
    const when = mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : new Date(st.at).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
    return `On. Last synced ${when}, ${Math.max(1, Math.round(st.size / 1024))} KB of ${Math.round(DataSync.LIMIT / 1024)} KB used.`;
  }

  function paintSyncStatus() {
    const el = $("stSyncStatus");
    if (el) el.textContent = syncStatusText();
    const box = $("stSyncData");
    if (box) box.checked = StorageManager.getSettings().syncData === true;
    paintSyncTools();
  }
  DataSync.onChange(paintSyncStatus);
  async function paintSyncTools() {
    const restore = $("stSyncRestoreRow");
    const remove = $("stSyncRemoveRow");
    if (!restore || !remove) return;
    const [copies, copy] = await Promise.all([DataSync.backups(), DataSync.hasCopy()]).catch(() => [0, false]);
    restore.hidden = !copies;
    remove.hidden = !copy || StorageManager.getSettings().syncData === true;
  }

  async function startSync(box) {
    box.disabled = true;
    try {
      const result = await DataSync.enable();
      if (result === "ask") {
        box.checked = false;
        showCustomModal(
          "Your other computer has synced data",
          `<p class="dialog-message">Pick which boards, notes and tasks to keep. The other set is saved, and you can bring it back with Undo.</p>
           <div class="et-sync-choice" role="radiogroup" aria-label="Data to keep">
             <label><input type="radio" name="syncTake" value="theirs" checked /> Use the other computer's</label>
             <label><input type="radio" name="syncTake" value="mine" /> Keep this computer's</label>
           </div>`,
          () => {
            const take = document.querySelector('input[name="syncTake"]:checked')?.value !== "mine";
            DataSync.enable({ take }).then(() => {
              paintSyncStatus();
              ToastSystem.action(take ? "Brought in your other computer's data" : "This computer's data is now synced", "Undo", () => DataSync.undo().then(paintSyncStatus), "success");
            });
            return true;
          },
          "Turn on sync",
          false,
        );
      } else if (result === "full") ToastSystem.warning("Too much to sync", 0, "Your boards and notes are larger than browser sync allows.");
      else if (result === "error") ToastSystem.warning("Sync is on, but could not connect yet", 0, "It will try again by itself.");
      else if (result === "sent") ToastSystem.success("Sync is on");
    } finally {
      box.disabled = !DataSync.available();
      paintSyncStatus();
    }
  }

  function bindDataEvents() {
    const settings = liveSettings();

    $("stSyncData")?.addEventListener("change", (e) => {
      if (e.target.checked) startSync(e.target);
      else {
        DataSync.disable();
        paintSyncStatus();
        ToastSystem.info("Sync is off on this computer", 5000, "The synced copy stays in your browser account until you delete it.");
      }
    });
    paintSyncTools();

    $("stSyncRestoreBtn")?.addEventListener("click", async () => {
      if (await DataSync.undo()) ToastSystem.success("Your earlier data is back");
      paintSyncStatus();
    });

    $("stSyncRemoveBtn")?.addEventListener("click", () =>
      showCustomModal(
        "Delete the synced copy?",
        `<p class="dialog-message">Removes your boards, notes and tasks from your browser account. Everything on this computer stays. A computer that still has sync on will upload its own copy again.</p>`,
        () => {
          DataSync.removeCopy().then(
            () => ToastSystem.success("Synced copy deleted"),
            () => ToastSystem.error("Could not reach browser sync"),
          ).finally(paintSyncStatus);
          return true;
        },
        "Delete copy",
        true,
      ),
    );

    $("btnImportBrowser")?.addEventListener("click", async () => {
      if (!(HAS_EXT && EXT.permissions)) {
        ToastSystem.error(
          "Bookmark import only works in the installed extension.",
        );
        return;
      }
      let granted = false;
      try {
        granted = await EXT.permissions.request({ permissions: ["bookmarks"] });
      } catch {}
      if (!granted || !EXT.bookmarks) {
        ToastSystem.info("Allow bookmark access to import");
        return;
      }
      showConfirm(
        "Import bookmarks?",
        "Each bookmark folder becomes a board. Links you already have are skipped.",
        () => {
          if (DataConsent.gated && !DataConsent.has("bookmarksInfo")) enableWebIcons();
          Promise.resolve(EXT.bookmarks.getTree())
            .then((tree) => {
              if (!tree || !tree.length) return;
              const rootNodes = tree[0].children || [];
              const existing = new Set();
              BoardManager.getAll().forEach((b) =>
                (b.bookmarks || []).forEach((bm) =>
                  existing.add(
                    String(bm.url || "")
                      .trim()
                      .toLowerCase()
                      .replace(/\/+$/, ""),
                  ),
                ),
              );

              let count = 0,
                skipped = 0;
              const walk = (nodes, boardName) => {
                let board = null;
                nodes.forEach((node) => {
                  if (node.url) {
                    const key = String(node.url)
                      .trim()
                      .toLowerCase()
                      .replace(/\/+$/, "");
                    if (existing.has(key)) {
                      skipped++;
                      return;
                    }
                    existing.add(key);
                    if (!board)
                      board = BoardManager.addBoard(boardName || "Imported");
                    if (
                      BookmarkManager.add(
                        board.id,
                        node.title || node.url,
                        node.url,
                        ["imported"],
                      )
                    )
                      count++;
                  } else if (node.children && node.children.length) {
                    walk(node.children, node.title || boardName || "Imported");
                  }
                });
              };
              rootNodes.forEach((folder) =>
                walk(folder.children || [], folder.title || "Imported"),
              );
              StorageManager.saveImmediate();
              BoardRenderer.renderBoards();
              HomeRenderer.renderPinned();
              ToastSystem.success(
                `Imported ${count} bookmark${count === 1 ? "" : "s"}${skipped ? `, skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}` : ""}.`,
              );
            })
            .catch(() =>
              ToastSystem.error(
                "Could not read bookmarks. Check bookmark access.",
              ),
            );
        },
        { tone: "info", confirmLabel: "Import" },
      );
    });

    const rdBtn = $("btnRaindropTrigger");
    const rdFile = $("btnImportRaindropFile");
    if (rdBtn && rdFile) {
      rdBtn.onclick = () => rdFile.click();
      rdFile.onchange = (e) => {
        const file = e.target.files[0];
        if (file) parseRaindropFile(file);
        e.target.value = "";
      };
    }

    $("stDedupeBtn")?.addEventListener("click", () => {
      const before = JSON.parse(JSON.stringify(BoardManager.getAll()));
      const removed = removeDuplicateBookmarks();
      if (!removed) {
        ToastSystem.info("No duplicates found");
        return;
      }
      BoardRenderer.renderBoards();
      HomeRenderer.renderPinned();
      ToastSystem.action(
        `Removed ${removed} duplicate${removed === 1 ? "" : "s"}`,
        "Undo",
        () => {
          StorageManager.getData().boards = before;
          StorageManager.save();
          BoardRenderer.renderBoards();
          HomeRenderer.renderPinned();
          ToastSystem.info("Duplicates restored");
        },
      );
    });

    $("stRemoteFavicons")?.addEventListener("change", async (e) => {
      if (e.target.checked && !(await DataConsent.ask("bookmarksInfo"))) {
        e.target.checked = false;
        return;
      }
      settings.remoteFavicons = e.target.checked;

      settings.remoteFaviconsChoice = e.target.checked;
      StorageManager.saveSettings();
      BoardRenderer.renderBoards();
      HomeRenderer.renderPinned();

      if (typeof refreshFavicons === "function") refreshFavicons();
      ToastSystem.info(
        e.target.checked
          ? "Web icons enabled"
          : "Web icons off, using your browser cache only",
      );
    });

    const setBackup = (key, value) => {
      StorageManager.getSettings()[key] = value;
      BackupReminder.reschedule();
      renderSideSheetContent();
    };
    $("stBackupFreq")?.addEventListener("change", (e) => setBackup("backupFreq", e.target.dataset.value ?? e.target.value));
    $("stBackupDay")?.addEventListener("change", (e) => setBackup("backupDay", Number(e.target.dataset.value ?? e.target.value)));
    $("stBackupDate")?.addEventListener("change", (e) => setBackup("backupDate", Number(e.target.dataset.value ?? e.target.value)));

    $("stExportBtn")?.addEventListener("click", async () => {
      try {
        await StorageManager.exportJSON();
        ToastSystem.success("Backup exported with wallpapers");
      } catch (err) {
        ToastSystem.error(err?.message || "Could not export the backup");
      }
    });

    $("btnImportJsonFile")?.addEventListener("change", (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      showConfirm(
        "Restore this backup?",
        `Your boards, notes and settings are replaced with "${file.name}". A copy of what you have now downloads first.`,
        () => {
          StorageManager.exportJSON()
            .then(() =>
              StorageManager.importJSON(file, (ok) => {
                if (ok) window.location.reload();
                else
                  ToastSystem.error(
                    "That file is not an EshaalTab backup. Export a new one from Backup.",
                  );
              }),
            )
            .catch(() =>
              ToastSystem.error(
                "Could not create the safety backup. Restore was cancelled.",
              ),
            );
        },
        { tone: "warning", confirmLabel: "Restore" },
      );
    });

    $("stClearBoardsBtn")?.addEventListener("click", () => {
      showConfirm(
        "Delete all boards?",
        "Every board and link goes. Notes, settings and wallpapers stay.",
        () => {
          const before = JSON.parse(JSON.stringify(BoardManager.getAll()));
          StorageManager.getData().boards = [];
          StorageManager.saveImmediate();
          BoardRenderer.renderBoards();
          HomeRenderer.renderPinned();
          renderSideSheetContent();
          ToastSystem.action("All boards removed", "Undo", () => {
            StorageManager.getData().boards = before;
            StorageManager.saveImmediate();
            BoardRenderer.renderBoards();
            HomeRenderer.renderPinned();
            renderSideSheetContent();
            ToastSystem.info("Boards restored");
          });
        },
        { confirmLabel: "Delete boards" },
      );
    });

    $("stRepairMediaBtn")?.addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      try {
        const result = await StorageManager.repairMedia();
        if (result.backgroundReset) {
          await applyWallpaper(
            "solid",
            StorageManager.getSettings().backgroundValue,
            false,
          );
        }
        renderSideSheetContent();
        const details = [];
        if (result.removed)
          details.push(
            `${result.removed} broken wallpaper${result.removed === 1 ? "" : "s"} removed`,
          );
        if (result.backgroundReset) details.push("background reset safely");
        ToastSystem.success(
          details.length ? details.join(", ") : "Wallpaper cache is healthy",
        );
      } catch {
        e.currentTarget.disabled = false;
        ToastSystem.error("Could not repair the wallpaper cache");
      }
    });

    $("stResetAllBtn")?.addEventListener("click", () => {
      showConfirm(
        "Reset EshaalTab?",
        "Boards, notes, timers and wallpapers are deleted and settings go back to defaults. A copy of what you have now downloads first, so you can restore it later.",
        () => {
          const wipe = () => {
            StorageManager.resetAll();
            window.location.reload();
          };
          StorageManager.exportJSON().then(
            () => setTimeout(wipe, 800),
            () =>
              showConfirm(
                "Reset without a copy?",
                "The safety copy could not be saved, so nothing has been deleted yet. Resetting now cannot be undone.",
                wipe,
                { confirmLabel: "Reset anyway" },
              ),
          );
        },
        { confirmLabel: "Reset" },
      );
    });
  }

  function backupReminderHtml(settings) {
    const r = BackupReminder.schedule(settings);
    const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const last = settings.lastBackupAt
      ? `Last backup ${new Date(settings.lastBackupAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}.`
      : "No backup exported yet.";
    const select = (id, value, options) => CustomSelect.render({ id, value, options, style: "width:170px;" });
    return `
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Reminder</div><div class="st-hint">Reminds you on your new tab. ${last}</div></div>${select("stBackupFreq", r.freq, [
                  { value: "off", label: "Never" },
                  { value: "daily", label: "Every day" },
                  { value: "weekly", label: "Every week" },
                  { value: "monthly", label: "Every month" },
                ])}</div>
                <div class="st-data-action"${r.freq === "weekly" ? "" : " hidden"}><div class="st-data-action-copy"><div class="st-label">Day</div></div>${select("stBackupDay", r.day, DAYS.map((label, value) => ({ value, label })))}</div>
                <div class="st-data-action"${r.freq === "monthly" ? "" : " hidden"}><div class="st-data-action-copy"><div class="st-label">Day of month</div></div>${select("stBackupDate", r.date, Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: i + 1 === 31 ? "31 (or last day)" : String(i + 1) })))}</div>`;
  }

  function render(settings, data) {
    return `
        <div class="st-container">
          <div class="st-accordion is-expanded" data-page="data" data-accordion-key="sync">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Sync</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-stack">
                <div class="st-data-action"><div class="st-data-action-copy"><label class="st-label" for="stSyncData">Sync across computers</label><div class="st-hint" id="stSyncStatus">${escapeHtml(syncStatusText())}</div></div><input type="checkbox" id="stSyncData" ${settings.syncData ? "checked" : ""} ${DataSync.available() ? "" : "disabled"} /></div>
                <div class="st-data-action" id="stSyncRestoreRow" hidden><div class="st-data-action-copy"><div class="st-label">Before the last sync</div><div class="st-hint">Bring back what this computer had.</div></div><button id="stSyncRestoreBtn" class="st-action-btn" type="button">Restore</button></div>
                <div class="st-data-action" id="stSyncRemoveRow" hidden><div class="st-data-action-copy"><div class="st-label">Synced copy</div><div class="st-hint">Still stored in your browser account.</div></div><button id="stSyncRemoveBtn" class="st-action-btn is-danger" type="button">Delete</button></div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="data" data-accordion-key="data management">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Backup</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-stack">
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Save to a file</div><div class="st-hint">Boards, notes, settings and wallpapers together.</div></div><button id="stExportBtn" class="st-action-btn primary st-icon-download">Export</button></div>
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Restore from a file</div><div class="st-hint">Replaces everything here.</div></div><label class="st-action-btn st-icon-upload" for="btnImportJsonFile">Restore</label></div>
                <input type="file" id="btnImportJsonFile" accept=".json" aria-label="Restore from a JSON backup" style="display:none;" />
                ${backupReminderHtml(settings)}
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="data">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Import bookmarks</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-stack">
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">From this browser</div><div class="st-hint">Turns your browser bookmarks into boards.</div></div><button id="btnImportBrowser" class="st-action-btn st-icon-upload">Import</button></div>
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">From a file</div><div class="st-hint">A CSV or JSON export, for example from Raindrop.</div></div><button id="btnRaindropTrigger" class="st-action-btn st-icon-upload">Choose file</button></div>
                <input type="file" id="btnImportRaindropFile" accept=".csv,.json" style="display:none;" />
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="data">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Maintenance</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-stack">
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Duplicate links</div><div class="st-hint">Keeps the first copy of each URL.</div></div><button id="stDedupeBtn" class="st-action-btn st-icon-clean">Clean up</button></div>
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Wallpaper storage</div><div class="st-hint">Removes broken and unused media.</div></div><button id="stRepairMediaBtn" class="st-action-btn st-icon-repair">Repair</button></div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="data">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Danger zone</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-stack st-danger-card">
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Remove all boards</div><div class="st-hint">Keeps settings, notes and wallpapers.</div></div><button id="stClearBoardsBtn" class="st-action-btn st-icon-trash is-danger">Remove</button></div>
                <div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Factory reset</div><div class="st-hint">Erases everything and starts fresh.</div></div><button id="stResetAllBtn" class="st-action-btn st-icon-reset is-danger">Reset</button></div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="privacy">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Your data</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card st-data-actions"><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Stays in this browser</div><div class="st-hint">Boards, notes, tasks, snippets and wallpapers are saved on this device, and leave it only if you turn on Sync. There is no EshaalTab account, server, ads or analytics.</div></div></div><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Sync uses your browser account</div><div class="st-hint">If browser sync is on, your settings travel with your Chrome or Firefox account. Boards, notes and tasks join them only if you turn on Sync in Data &amp; backup. Wallpapers never leave this computer.</div></div></div><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Weather</div><div class="st-hint">Only when the weather widget is on: the city you type goes to Open-Meteo to find it, then its map position is used to get the forecast.</div></div></div><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Search</div><div class="st-hint">What you type in the search bar goes to the search engine you picked, only when you press Enter.</div></div></div><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Clipboard</div><div class="st-hint">EshaalTab reads your clipboard only when you press Paste. It never watches it in the background.</div></div></div><div class="st-data-action"><div class="st-data-action-copy"><div class="st-label">Extra permissions</div><div class="st-hint">Access to bookmarks, tabs or history is asked for only when you use a feature that needs it, like importing bookmarks or saving a session. You can say no.</div></div></div></div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="privacy">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Website icons</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card" style="display:flex; flex-direction:column; gap:14px;">
                <div class="st-row">
                  <label class="st-label" for="stRemoteFavicons">Load icons from the web</label>
                  <input type="checkbox" id="stRemoteFavicons" ${remoteFaviconsAllowed() ? "checked" : ""} />
                </div>
                <div class="st-hint">Sends only the site's address (like github.com) to Google or DuckDuckGo.</div>
              </div>
            </div>
          </div>

        </div>
    `;
  }

  S.registerTab("data", { render, bind: bindDataEvents });
})();
