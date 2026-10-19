"use strict";

const Tour = (() => {
  const STEPS = [
    {
      target: "#topSettingsBtn",
      title: "Make it yours",
      body: "Colours, wallpaper, layouts and widgets all live in Settings.",
    },
    {
      target: "#navSearchBar",
      title: "Search from here",
      body: "Click the globe to switch engines. Press Ctrl K anywhere to search your tabs, bookmarks and history.",
    },
    {
      target: "#homePinned",
      when: () => !!document.querySelector("#homePinned .dock-pin-add, #homePinned .dock-pin-wrap"),
      title: "Pin the sites you use most",
      body: "Keep up to 8 sites one click away. Use + to add one, and right-click a pin to edit or remove it.",
    },
    {
      target: '.et-main-tab[data-tab="boards"]',
      title: "Boards and Notes",
      body: "Keep links in boards and write notes with checklists. Unticked tasks can show on Home.",
    },
    {
      target: null,
      title: "Save from any page",
      body: "Click the EshaalTab icon in your browser toolbar, or press Alt Shift S to send the page to your Inbox board.",
    },
  ];

  let layer = null;
  let index = 0;
  let steps = [];
  let onKey = null;
  let onResize = null;

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  };

  function finish() {
    const s = StorageManager.getSettings();
    s.tourSeen = true;
    StorageManager.saveSettings();
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    layer?.remove();
    layer = null;
  }

  function place() {
    if (!layer) return;
    const step = steps[index];
    const card = layer.querySelector(".et-tour-card");
    const ring = layer.querySelector(".et-tour-ring");
    const el = step.target && document.querySelector(step.target);
    const gap = 12;
    const vw = innerWidth;
    const vh = innerHeight;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    if (!visible(el)) {
      ring.hidden = true;
      card.style.left = `${Math.round((vw - cw) / 2)}px`;
      card.style.top = `${Math.round((vh - ch) / 2)}px`;
      card.dataset.side = "none";
      return;
    }
    const r = el.getBoundingClientRect();
    ring.hidden = false;
    ring.style.left = `${r.left - 6}px`;
    ring.style.top = `${r.top - 6}px`;
    ring.style.width = `${r.width + 12}px`;
    ring.style.height = `${r.height + 12}px`;
    const below = r.bottom + gap + ch <= vh - 8;
    const top = below ? r.bottom + gap : Math.max(8, r.top - gap - ch);
    const left = Math.min(vw - cw - 8, Math.max(8, r.left + r.width / 2 - cw / 2));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    card.dataset.side = below ? "below" : "above";
    card.style.setProperty("--tour-arrow", `${Math.round(Math.min(cw - 20, Math.max(20, r.left + r.width / 2 - left)))}px`);
  }

  function render() {
    const step = steps[index];
    const last = index === steps.length - 1;
    setSafeHTML(
      layer.querySelector(".et-tour-card"),
      `<div class="et-tour-count">${index + 1} of ${steps.length}</div>
       <h3 class="et-tour-title" id="etTourTitle">${escapeHtml(step.title)}</h3>
       <p class="et-tour-body">${escapeHtml(step.body)}</p>
       <div class="et-tour-actions">
         <button type="button" class="et-tour-skip" data-tour="skip">${last ? "" : "Skip tour"}</button>
         ${index ? '<button type="button" class="et-modal-btn" data-tour="back">Back</button>' : ""}
         <button type="button" class="et-modal-btn primary" data-tour="next">${last ? "Done" : "Next"}</button>
       </div>`,
    );
    layer.querySelector('[data-tour="skip"]').hidden = last;
    place();
    layer.querySelector('[data-tour="next"]').focus({ focusVisible: false });
  }

  function start() {
    if (layer) return;
    if (!document.body.classList.contains("view-home")) ViewController.show("home");
    steps = STEPS.filter((s) => (!s.when || s.when()) && (!s.target || visible(document.querySelector(s.target))));
    if (!steps.length) return;
    index = 0;
    layer = document.createElement("div");
    layer.className = "et-tour";
    setSafeHTML(
      layer,
      '<div class="et-tour-ring" aria-hidden="true"></div><div class="et-tour-card" role="dialog" aria-modal="false" aria-labelledby="etTourTitle"></div>',
    );
    layer.addEventListener("click", (e) => {
      const act = e.target.closest("[data-tour]")?.dataset.tour;
      if (act === "skip") finish();
      else if (act === "back") {
        index = Math.max(0, index - 1);
        render();
      } else if (act === "next") {
        if (index === steps.length - 1) finish();
        else {
          index++;
          render();
        }
      }
    });
    onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish();
      } else if (e.key === "ArrowRight" && index < steps.length - 1) {
        index++;
        render();
      } else if (e.key === "ArrowLeft" && index > 0) {
        index--;
        render();
      }
    };
    onResize = () => place();
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    document.body.appendChild(layer);
    render();
  }

  function maybeStart() {
    const s = StorageManager.getSettings();
    if (s.tourSeen) return;
    const go = () => {
      if (layer || StorageManager.getSettings().tourSeen) return;
      if (!$("welcomeScreen")?.hidden || document.querySelector(".dialog-overlay, #sidesheetOverlay.open")) {
        setTimeout(go, 1500);
        return;
      }
      start();
    };
    setTimeout(go, 900);
  }

  return { start, maybeStart, isPending: () => !StorageManager.getSettings().tourSeen };
})();
