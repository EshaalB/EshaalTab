"use strict";

async function repaintAll() {
  SettingsRenderer.applyPresetShell();
  SettingsRenderer.applyTheme();
  SettingsRenderer.applyCursor();
  BackupReminder.check();
  const s = StorageManager.getSettings();

  if (
    (s.backgroundType === "image" || s.backgroundType === "video") &&
    s.backgroundValue
  ) {
    await SettingsRenderer.applyWallpaper(
      s.backgroundType,
      s.backgroundValue,
      false,
    );
  }
  WidgetsRenderer.applyWidgetVisibility();
  ViewController.show(TabManager.get());
}

const SLOW_DEVICE_MS = 14;

function cpuCost() {
  const started = performance.now();
  let x = 0;
  for (let i = 0; i < 2000000; i += 1) x = (x + i) % 9973;
  const spent = performance.now() - started;
  return x < 0 ? Infinity : spent;
}

function gradeDeviceSpeed() {
  try {
    const cost = cpuCost();
    const raw = localStorage.getItem("et_boot");
    const b = raw ? JSON.parse(raw) : {};
    if (cost > SLOW_DEVICE_MS) {
      b.slow = (Number(b.slow) || 0) + 1;
      b.fast = 0;
    } else if (cost < SLOW_DEVICE_MS * 0.6) {
      b.fast = (Number(b.fast) || 0) + 1;
      b.slow = 0;
    }
    if (!b.lite && b.slow >= 2) b.lite = true;
    else if (b.lite && b.fast >= 3) {
      b.lite = false;
      b.fast = 0;
    }
    localStorage.setItem("et_boot", JSON.stringify(b));
  } catch {}
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await window.SettingsReady;
    const [{ settings }] = await Promise.all([StorageManager.load(), DataConsent.load()]);

    SettingsRenderer.applyPresetShell();
    SettingsRenderer.applyTheme();
    SettingsRenderer.applyCursor();

    (async () => {
      const tookPackaged = await SettingsRenderer.applyPackagedWallpaper();
      const hasMedia =
        settings.backgroundType === "image" || settings.backgroundType === "video";
      if (tookPackaged || !hasMedia || !settings.backgroundValue) return;
      await SettingsRenderer.applyWallpaper(
        settings.backgroundType,
        settings.backgroundValue,
        false,
      );
      if (!settings.wpTone || !Array.isArray(settings.wpPalette)) {
        SettingsRenderer.autoExtractColor(
          await StorageManager.resolveMedia(settings.backgroundValue),
          settings.backgroundType === "video",
          true,
        );
      }
    })().catch(() => {});

    const queued = await StorageManager.queuedWork();
    if (queued.inbox) await StorageManager.drainInboxQueue();
    if (queued.clip) await StorageManager.drainClipQueue();
    if (queued.popup) await StorageManager.drainPopupQueue();

    BoardRenderer.init();
    WidgetsRenderer.init();
    WorkspaceWidget.init();
    SessionsRenderer.init();
    HomeRenderer.init();
    SearchRenderer.init();
    SettingsRenderer.init();
    ControlDock.init();
    HomeGrid.init();

    ViewController.init();
    BackupReminder.init();
    DataSync.onMerge(({ removed, clashes }) => {
      const detail = [
        removed ? `${removed} item${removed === 1 ? " was" : "s were"} removed there.` : "",
        clashes ? "Where both computers changed the same thing, this one's version was kept." : "",
      ].filter(Boolean).join(" ");
      ToastSystem.action("Synced with your other computer", "Undo", () => DataSync.undo(), "info", 10000, detail);
    });
    DataSync.init();
    document.addEventListener("invalid", (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement)) return;
      el.classList.remove("et-shake");
      void el.offsetWidth;
      el.classList.add("et-shake");
      el.addEventListener("animationend", () => el.classList.remove("et-shake"), { once: true });
    }, true);
    document
      .querySelectorAll('link[data-defer][media="print"]')
      .forEach((link) => (link.media = "all"));
    (window.requestIdleCallback || setTimeout)(() => {
      const tag = document.createElement("script");
      tag.src = "js/ui/whats-new.js";
      document.head.append(tag);
    });
    (window.requestIdleCallback || setTimeout)(() =>
      warmFavicons(BoardManager.getAll().flatMap((b) => (b.bookmarks || []).map((bm) => bm.url))),
    );

    WelcomeScreen.maybeShow();
    const flushAll = () => {
      NotesRenderer.flushPending();
      StorageManager.flush();

      StorageManager.flushSync();
    };
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushAll();
    });

    window.addEventListener("pagehide", flushAll);

    document.addEventListener("visibilitychange", () => {
      const v = $("video-bg");
      if (!v || !v.src) return;
      if (document.hidden) v.pause();
      else if (
        v.classList.contains("active") &&
        !StorageManager.getSettings().performanceMode
      )
        v.play().catch(() => {});
    });

    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;

      const modal = $("appDynamicModal");
      if (modal) {
        modal.remove();
        return;
      }
      if ($("pomodoroOverlay")?.classList.contains("open")) {
        PomodoroMode.exit();
        return;
      }
      if (SearchRenderer.isOpen()) {
        SearchRenderer.close();
        return;
      }
      if ($("sidesheetOverlay")?.classList.contains("open")) {
        SettingsRenderer.closeSideSheet();
        return;
      }

      if (PopoverRegistry.closeTop()) return;
      ContextMenu.hide();
    });

    $("settingsArrangeBtn")?.addEventListener("click", () => {
      ViewController.show("home");
      ControlDock.startArranging();
    });

    if (HAS_EXT && EXT.storage && EXT.storage.onChanged) {
      let pendingSync = false;
      let notesSyncTimer = null;

      const applySync = async () => {
        pendingSync = false;
        clearTimeout(notesSyncTimer);
        StorageManager.flush();

        const mine = new Map(
          (StorageManager.getData().noteTabs || []).map((n) => [
            n.id,
            { text: n.text, updatedAt: n.updatedAt || 0 },
          ]),
        );

        await StorageManager.load();

        const d = StorageManager.getData();
        let keptLocal = false;
        (d.noteTabs || []).forEach((n) => {
          const local = mine.get(n.id);
          if (local && local.updatedAt > (n.updatedAt || 0) && local.text !== n.text) {
            n.text = local.text;
            n.updatedAt = local.updatedAt;
            keptLocal = true;
          }
        });
        if (keptLocal) {
          const active = d.noteTabs.find((n) => n.id === d.activeNoteId);
          if (active) d.notes = active.text;
          StorageManager.save();
        }
        await repaintAll();
        NotesRenderer.syncFromStore();
      };

      EXT.storage.onChanged.addListener((changes, area) => {
        try {
          if (area !== "local") return;

          if (changes[StorageManager.UPDATE_PENDING_KEY]?.newValue) {
            NotesRenderer.flushPending();
            StorageManager.flush();
            StorageManager.flushSync();
            return;
          }

          if (changes.clipQueue?.newValue) {
            StorageManager.drainClipQueue().then((added) => {
              if (!added) return;
              ClipboardRenderer.render?.();
              ToastSystem.success(added === 1 ? "Text added to Clipboard" : `${added} snippets added to Clipboard`);
            });
            return;
          }

          if (changes[POPUP_QUEUE_KEY]?.newValue) {
            StorageManager.drainPopupQueue().then((changed) => {
              if (changed) repaintAll();
            });
            return;
          }

          if (changes[StorageManager.INBOX_QUEUE_KEY]?.newValue) {
            StorageManager.drainInboxQueue().then((added) => {
              if (!added) return;
              BoardRenderer.renderBoards();
              HomeRenderer.renderPinned();
              ToastSystem.success(
                added === 1 ? "Page saved to Inbox" : `${added} pages saved to Inbox`,
              );
            });
            return;
          }

          if (!changes.data && !changes.settings) return;

          if (StorageManager.isOwnWriter(changes.writer?.newValue)) return;
          if (changes.data) StorageManager.markExternalChange();

          if (document.visibilityState !== "visible") {
            if (!pendingSync) {
              pendingSync = true;
              const onVisible = () => {
                if (document.visibilityState !== "visible") return;
                document.removeEventListener("visibilitychange", onVisible);
                if (pendingSync) applySync();
              };
              document.addEventListener("visibilitychange", onVisible);
            }
            return;
          }

          const ae = document.activeElement;
          if (ae?.id === "notesArea") {
            const wait = 700 - (Date.now() - NotesRenderer.lastEditAt());
            if (wait > 0) {
              pendingSync = true;
              clearTimeout(notesSyncTimer);
              notesSyncTimer = setTimeout(() => {
                if (pendingSync) applySync();
              }, wait);
              return;
            }
            applySync();
            return;
          }
          const typing =
            ae &&
            (ae.tagName === "INPUT" ||
              ae.tagName === "TEXTAREA" ||
              ae.isContentEditable);
          if (typing) {
            if (!pendingSync) {
              pendingSync = true;
              const onBlur = () => {
                ae.removeEventListener("blur", onBlur);
                if (pendingSync) applySync();
              };
              ae.addEventListener("blur", onBlur);
            }
            return;
          }
          applySync();
        } catch {}
      });
    }
  } catch (err) {
    console.error("Error initializing EshaalTab:", err);
  } finally {
    try {
      if (document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 50)),
        ]);
      }
    } catch {}

    await new Promise((resolve) => {
      let settled = false;
      const reveal = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      requestAnimationFrame(reveal);
      setTimeout(reveal, 100);
    });

    document.body.classList.add("loaded");
    document.documentElement.classList.remove("boot-pending");

    document.body.classList.add("home-intro");

    setTimeout(() => document.body.classList.remove("home-intro"), 180);

    setTimeout(
      () => (window.requestIdleCallback || setTimeout)(gradeDeviceSpeed),
      1500,
    );
  }
});
