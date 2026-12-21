"use strict";

const todayKey = () => new Date().toLocaleDateString("sv");

const ToastSystem = (() => {
  const MAX_TOASTS = 3;

  const GLYPHS = {
    success: '<polyline points="20 6 9 17 4 12"/>',
    error: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    warning: '<path d="M12 8v5"/><path d="M12 17h.01"/>',
    info: '<path d="M12 16v-5"/><path d="M12 8h.01"/>',
    loading: '<path d="M21 12a9 9 0 1 1-6.2-8.5"/>',
  };

  const glyphFor = (type) => GLYPHS[type] || GLYPHS.info;

  function markup(type, title, detail, actionLabel, dismissLabel) {
    return `
      ${
        type === "info"
          ? ""
          : `<span class="toast-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round">${glyphFor(type)}</svg>
      </span>`
      }
      <span class="toast-body">
        <span class="toast-text">${escapeHtml(title)}</span>
        ${detail ? `<span class="toast-detail">${escapeHtml(detail)}</span>` : ""}
        ${
          actionLabel
            ? `<span class="toast-actions">
                 <button class="toast-action-btn" type="button">${escapeHtml(actionLabel)}</button>
                 ${dismissLabel ? `<button class="toast-dismiss-btn" type="button">${escapeHtml(dismissLabel)}</button>` : ""}
               </span>`
            : ""
        }
      </span>
      ${
        dismissLabel
          ? ""
          : `<button class="toast-close" type="button" aria-label="Dismiss">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
             stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>`
      }`;
  }

  function show(message, type = "info", duration = 3000, detail = "") {
    const container = $("toastContainer");
    if (!container) return;

    const existing = [...container.querySelectorAll(".toast-msg")].find(
      (t) => t.dataset.msg === message && !t.classList.contains("is-exiting"),
    );
    if (existing) {
      wire(existing, duration, 1500);
      return createController(existing);
    }

    enforceLimit(container);

    const toast = document.createElement("div");
    toast.className = `toast-msg ${type}`;
    toast.dataset.msg = message;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    setSafeHTML(toast, markup(type, message, detail));
    wire(toast, duration, 1500);
    container.appendChild(toast);

    return createController(toast);
  }

  function wire(toast, duration, resumeDelay) {
    toast
      .querySelector(".toast-close")
      ?.addEventListener("click", () => dismiss(toast));
    if (toast.__timer) clearTimeout(toast.__timer);
    toast.querySelector(".toast-progress")?.remove();
    toast.classList.remove("has-progress", "is-paused");
    toast.__life = null;
    if (duration <= 0) return;

    const bar = document.createElement("span");
    bar.className = "toast-progress";
    bar.setAttribute("aria-hidden", "true");
    toast.style.setProperty("--toast-life", `${duration}ms`);
    toast.classList.add("has-progress");
    toast.appendChild(bar);
    toast.__life = { remaining: duration, startedAt: Date.now() };
    toast.__timer = setTimeout(() => dismiss(toast), duration);

    if (toast.__hoverWired) return;
    toast.__hoverWired = true;
    const pause = () => {
      const life = toast.__life;
      if (!life || toast.classList.contains("is-paused")) return;
      clearTimeout(toast.__timer);
      life.remaining = Math.max(0, life.remaining - (Date.now() - life.startedAt));
      toast.classList.add("is-paused");
    };
    const resume = () => {
      const life = toast.__life;
      if (toast.matches(":hover, :focus-within")) return;
      if (!life) return;
      toast.classList.remove("is-paused");
      life.startedAt = Date.now();
      toast.__timer = setTimeout(
        () => dismiss(toast),
        Math.max(life.remaining, Math.min(resumeDelay, 400)),
      );
    };
    toast.addEventListener("mouseenter", pause);
    toast.addEventListener("focusin", pause);
    toast.addEventListener("mouseleave", resume);
    toast.addEventListener("focusout", () => setTimeout(resume, 0));
    toast.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      dismiss(toast);
    });
  }

  function createController(toast) {
    return {
      el: toast,
      dismiss: () => dismiss(toast),
      update: (newMsg, newType = "success", newDuration = 3000, detail = "") => {
        if (!toast || !toast.parentNode) return;
        toast.className = `toast-msg ${newType}`;
        toast.dataset.msg = newMsg;
        setSafeHTML(toast, markup(newType, newMsg, detail));
        wire(toast, newDuration, 1500);
      },
    };
  }

  function action(
    message,
    actionLabel,
    onAction,
    type = "info",
    duration = 6000,
    detail = "",
    dismissLabel = "",
  ) {
    const container = $("toastContainer");
    if (!container) return;

    enforceLimit(container);

    const toast = document.createElement("div");
    toast.className = `toast-msg ${type} has-action`;
    toast.dataset.msg = message;
    toast.setAttribute("role", "status");
    setSafeHTML(toast, markup(type, message, detail, actionLabel, dismissLabel));

    toast.querySelector(".toast-action-btn")?.addEventListener("click", () => {
      onAction();
      dismiss(toast);
    });
    if (actionLabel === "Undo") toast.dataset.undo = "";
    toast
      .querySelector(".toast-dismiss-btn")
      ?.addEventListener("click", () => dismiss(toast));
    wire(toast, duration, 2000);
    container.appendChild(toast);

    return createController(toast);
  }

  function undoLatest() {
    const toasts = [...($("toastContainer")?.querySelectorAll(".toast-msg[data-undo]:not(.is-exiting)") || [])];
    const btn = toasts.at(-1)?.querySelector(".toast-action-btn");
    if (!btn) return false;
    btn.click();
    return true;
  }

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") return;
    if (document.body.classList.contains("grid-arranging")) return;
    const t = e.target;
    if (t instanceof Element && t.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']")) return;
    if (undoLatest()) e.preventDefault();
  });

  function dismiss(toast) {
    if (!toast || toast.classList.contains("is-exiting")) return;
    toast.classList.add("is-exiting");
    if (toast.__timer) clearTimeout(toast.__timer);
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 160);
  }

  function enforceLimit(container) {
    const toasts = [...container.querySelectorAll(".toast-msg")];
    while (toasts.length >= MAX_TOASTS) {
      const oldest = toasts.shift();
      if (oldest.__timer) clearTimeout(oldest.__timer);
      oldest.remove();
    }
  }

  return {
    show,
    action,
    dismiss,
    undoLatest,
    default: (msg, dur, detail) => show(msg, "info", dur, detail),
    success: (msg, dur, detail) => show(msg, "success", dur, detail),
    error: (msg, dur, detail) => show(msg, "error", Math.max(dur || 0, 7000), detail),
    warning: (msg, dur, detail) => show(msg, "warning", dur, detail),
    warn: (msg, dur, detail) => show(msg, "warning", dur, detail),
    info: (msg, dur, detail) => show(msg, "info", dur, detail),
    loading: (msg, detail) => show(msg, "loading", 0, detail),
  };
})();

const PomodoroMode = (() => {
  const overlay = $("pomodoroOverlay");
  const closeBtn = $("pomodoroCloseBtn");
  const flipClock = $("pomoFlipClock");
  const statusText = $("pomoStatusText");
  const sessionsCount = $("pomoSessionsCount");
  const resetBtn = $("pomoResetBtn");
  const minTop = $("pomoMinTop");
  const minBottom = $("pomoMinBottom");
  const secTop = $("pomoSecTop");
  const secBottom = $("pomoSecBottom");

  let workDuration = 25 * 60;
  let timeLeft = workDuration;
  let running = false;
  let intervalId = null;
  let endTimeoutId = null;
  let deadline = null;
  let displayMode = "ms";
  const WHEEL_ROW = 36;
  const wheelScrollBehavior = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
  let wheelHours = 0;
  let wheelMinutes = 25;

  let lastFocus = null;

  function closeWheelPicker(restoreFocus = false) {
    const picker = $("pomoWheelPicker");
    const button = $("pomoCustomBtn");
    if (!picker || picker.hidden) return;
    picker.hidden = true;
    button?.setAttribute("aria-expanded", "false");
    if (restoreFocus) button?.focus();
  }

  function syncWheel(wheel, value) {
    if (!wheel) return;
    const max = Number(wheel.dataset.max) || 0;
    const selected = Math.min(max, Math.max(0, Math.round(value)));
    if (wheel.id === "pomoHoursWheel") wheelHours = selected;
    else wheelMinutes = selected;
    wheel.querySelectorAll('[role="option"]').forEach((item, index) => {
      const active = index === selected;
      item.classList.toggle("is-selected", active);
      item.setAttribute("aria-selected", String(active));
    });
  }

  function buildWheel(wheel, max) {
    if (!wheel) return;
    wheel.dataset.max = String(max);
    const frag = document.createDocumentFragment();
    for (let value = 0; value <= max; value++) {
      const item = document.createElement("div");
      item.className = "et-pomo-wheel-item";
      item.setAttribute("role", "option");
      item.dataset.value = String(value);
      item.textContent = String(value).padStart(2, "0");
      item.addEventListener("click", () => {
        wheel.scrollTo({
          top: value * WHEEL_ROW,
          behavior: wheelScrollBehavior(),
        });
        syncWheel(wheel, value);
      });
      frag.appendChild(item);
    }
    wheel.replaceChildren(frag);

    let settleTimer = null;
    wheel.addEventListener(
      "scroll",
      () => {
        const value = Math.min(
          max,
          Math.max(0, Math.round(wheel.scrollTop / WHEEL_ROW)),
        );
        syncWheel(wheel, value);
        clearTimeout(settleTimer);
        settleTimer = setTimeout(
          () =>
            wheel.scrollTo({
              top: value * WHEEL_ROW,
              behavior: wheelScrollBehavior(),
            }),
          70,
        );
      },
      { passive: true },
    );
    wheel.addEventListener("keydown", (e) => {
      const current = Math.round(wheel.scrollTop / WHEEL_ROW);
      let next = current;
      if (e.key === "ArrowUp") next--;
      else if (e.key === "ArrowDown") next++;
      else if (e.key === "PageUp") next -= 5;
      else if (e.key === "PageDown") next += 5;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = max;
      else return;
      e.preventDefault();
      next = Math.min(max, Math.max(0, next));
      wheel.scrollTo({
        top: next * WHEEL_ROW,
        behavior: wheelScrollBehavior(),
      });
      syncWheel(wheel, next);
    });
  }

  function openWheelPicker() {
    const picker = $("pomoWheelPicker");
    const button = $("pomoCustomBtn");
    if (!picker) return;
    const total = Math.min(999, Math.max(1, Math.round(workDuration / 60)));
    wheelHours = Math.floor(total / 60);
    wheelMinutes = total % 60;
    picker.hidden = false;
    button?.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => {
      const hours = $("pomoHoursWheel");
      const minutes = $("pomoMinutesWheel");
      hours.scrollTop = wheelHours * WHEEL_ROW;
      minutes.scrollTop = wheelMinutes * WHEEL_ROW;
      syncWheel(hours, wheelHours);
      syncWheel(minutes, wheelMinutes);
      hours.focus({ preventScroll: true });
    });
  }

  function setDuration(minutes, source) {
    const mins = Math.min(999, Math.max(1, Math.round(Number(minutes) || 25)));
    $$("#pomoPresetRow .et-pomo-preset-btn").forEach((b) => {
      b.classList.toggle(
        "active",
        source === "preset" && Number(b.dataset.mins) === mins,
      );
    });
    const customButton = $("pomoCustomBtn");
    if (customButton)
      customButton.textContent = source === "preset" ? "Custom" : `${mins}m`;
    closeWheelPicker();
    workDuration = mins * 60;
    timeLeft = workDuration;
    reset();
  }

  function setDisplayMode(mode, save = true) {
    displayMode = mode === "hm" ? "hm" : "ms";
    $$(".et-pomo-display-switch button").forEach((button) => {
      const active = button.dataset.mode === displayMode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    overlay?.classList.toggle("is-hours-minutes", displayMode === "hm");
    updateDisplay();
    if (save) persistState();
  }

  function init() {
    if (!overlay) return;
    closeBtn?.addEventListener("click", exit);
    flipClock?.addEventListener("click", toggle);
    resetBtn?.addEventListener("click", reset);

    const releaseAfterPointer = (btn, e) => {
      if (e.detail > 0) btn.blur();
    };

    $$("#pomoPresetRow .et-pomo-preset-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        setDuration(parseInt(btn.dataset.mins, 10) || 25, "preset");
        releaseAfterPointer(btn, e);
      });
    });

    buildWheel($("pomoHoursWheel"), 16);
    buildWheel($("pomoMinutesWheel"), 59);
    $("pomoCustomBtn")?.addEventListener("click", openWheelPicker);
    $$(".et-pomo-display-switch button").forEach((button) => {
      button.addEventListener("click", (e) => {
        setDisplayMode(button.dataset.mode);
        releaseAfterPointer(button, e);
      });
    });
    $("pomoWheelCancel")?.addEventListener("click", () =>
      closeWheelPicker(true),
    );
    $("pomoWheelDone")?.addEventListener("click", () => {
      const total = Math.min(999, Math.max(1, wheelHours * 60 + wheelMinutes));
      setDuration(total, "custom");
      $("pomoCustomBtn")?.focus();
    });
    overlay.addEventListener("pointerdown", (e) => {
      const picker = $("pomoWheelPicker");
      if (
        picker &&
        !picker.hidden &&
        !picker.contains(e.target) &&
        !e.target.closest("#pomoCustomBtn")
      )
        closeWheelPicker();
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay && gestureStartedIn(overlay.firstElementChild))
        e.stopPropagation();
    });

    document.addEventListener("keydown", (e) => {
      if (!overlay.classList.contains("open")) return;
      if (!e.key) return;
      if (e.key === "Escape" && !$("pomoWheelPicker")?.hidden) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeWheelPicker(true);
        return;
      }

      if (e.target?.matches?.("input, select, textarea, [contenteditable]")) return;
      if (
        e.key === " " &&
        e.target?.matches?.("button") &&
        e.target.matches(":focus-visible")
      )
        return;
      if (e.target?.closest?.(".et-pomo-wheel-picker")) return;
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      }
      if (e.key.toLowerCase() === "r") reset();
    });

    restore();
    updateDisplay();
    updateSessions();
  }

  function persistState() {
    const d = StorageManager.getData();
    d.pomodoro = running
      ? {
          running: true,
          endsAt: deadline ?? Date.now() + timeLeft * 1000,
          workDuration,
          displayMode,
        }
      : { running: false, timeLeft, workDuration, displayMode };
    StorageManager.save();
  }

  function restore() {
    const p = StorageManager.getData().pomodoro;
    if (!p || typeof p !== "object") return;
    setDisplayMode(p.displayMode, false);
    if (typeof p.workDuration === "number" && p.workDuration > 0) {
      const mins = Math.min(999, Math.max(1, Math.round(p.workDuration / 60)));
      workDuration = mins * 60;
      const btn = document.querySelector(
        `#pomoPresetRow .et-pomo-preset-btn[data-mins="${mins}"]`,
      );
      $$("#pomoPresetRow .et-pomo-preset-btn").forEach((b) =>
        b.classList.toggle("active", b === btn),
      );
      const customButton = $("pomoCustomBtn");
      if (customButton) customButton.textContent = btn ? "Custom" : `${mins}m`;
    }
    if (p.running && p.endsAt) {
      const left = Math.round((p.endsAt - Date.now()) / 1000);
      if (left > 0) {
        timeLeft = left;
        start();
        return;
      }
      timeLeft = workDuration;
    } else if (typeof p.timeLeft === "number" && p.timeLeft > 0) {
      timeLeft = Math.min(workDuration, Math.max(1, Math.round(p.timeLeft)));
      if (statusText) statusText.textContent = "Paused";
    }
  }

  function updateRunningUI() {
    if (overlay) {
      overlay.classList.toggle("is-running", running);
    }

    if (!running) wake();
    else armZen();
  }

  const ZEN_IDLE_MS = 3000;
  let zenTimer = null;
  let zenWired = false;

  function armZen() {
    if (!overlay) return;
    clearTimeout(zenTimer);
    if (!running || !overlay.classList.contains("open")) return;
    zenTimer = setTimeout(() => {
      if (running && overlay.classList.contains("open"))
        overlay.classList.add("is-zen");
    }, ZEN_IDLE_MS);
  }

  function wake() {
    if (!overlay) return;
    clearTimeout(zenTimer);
    overlay.classList.remove("is-zen");
  }

  function wireZen() {
    if (zenWired || !overlay) return;
    zenWired = true;

    let lastRouse = 0;
    const rouse = () => {
      if (overlay.classList.contains("is-zen")) {
        wake();
        lastRouse = 0;
      }
      const now = performance.now();
      if (now - lastRouse < 100) return;
      lastRouse = now;
      armZen();
    };
    ["pointermove", "pointerdown", "keydown", "wheel"].forEach((evt) =>
      overlay.addEventListener(evt, rouse, { passive: true }),
    );
  }

  function enter() {
    if (!overlay) return;

    if (!overlay.contains(document.activeElement))
      lastFocus = document.activeElement;
    overlay.classList.add("open");
    if (!overlay.hasAttribute("tabindex")) overlay.setAttribute("tabindex", "-1");
    overlay.focus({ preventScroll: true });
    wireZen();
    updateSessions();
    updateRunningUI();
  }
  function exit() {
    queueMicrotask(() => {
      if (lastFocus && lastFocus.isConnected)
        lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    });
    if (!overlay) return;
    closeWheelPicker();
    wake();
    overlay.classList.remove("open");
    pause();
  }
  function toggle() {
    if (running) pause();
    else start();
  }
  function start() {
    running = true;
    updateRunningUI();
    if (statusText) statusText.textContent = "Focusing";
    disarmTicker();

    deadline = Date.now() + timeLeft * 1000;
    armTicker();
    updateDisplay();
    persistState();
  }

  function armTicker() {
    disarmTicker();
    if (!running || deadline == null) return;

    if (document.visibilityState === "visible") {
      intervalId = setInterval(tick, 250);
    } else {
      endTimeoutId = setTimeout(tick, Math.max(0, deadline - Date.now()) + 50);
    }
  }

  function disarmTicker() {
    if (intervalId) clearInterval(intervalId);
    if (endTimeoutId) clearTimeout(endTimeoutId);
    intervalId = null;
    endTimeoutId = null;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") tick();
    armTicker();
  });

  function tick() {
    if (!running || deadline == null) return;
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (left === timeLeft) return;
    timeLeft = left;
    updateDisplay();
    if (timeLeft <= 0) complete();
  }
  function pause() {
    const was = running;
    if (was && deadline != null) {
      timeLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      updateDisplay();
    }
    deadline = null;
    running = false;
    updateRunningUI();
    if (statusText) statusText.textContent = "Paused";
    disarmTicker();
    if (was) persistState();
  }
  function reset() {
    pause();
    timeLeft = workDuration;
    if (statusText) statusText.textContent = "Press space to start";
    updateDisplay();
    updateRunningUI();
    persistState();

    updateSessions();
    WidgetsRenderer.initFocusStats();
  }
  function complete() {
    pause();
    const today = todayKey();
    const data = StorageManager.getData();
    if (!data.focus) data.focus = {};
    data.focus[today] = (data.focus[today] || 0) + 1;
    StorageManager.save();
    updateSessions();
    WidgetsRenderer.initFocusStats();
    playChime();
    const minutes = Math.round(workDuration / 60);
    if (statusText) statusText.textContent = minutes ? `${minutes} minute${minutes === 1 ? "" : "s"} of focus, done` : "Session complete";
    if (!calmMotion())
      overlay?.querySelectorAll(".et-flip-card").forEach((card, i) =>
        card.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.05)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 420, delay: i * 90, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }),
      );
    timeLeft = workDuration;
    updateDisplay();
    updateRunningUI();
    persistState();
  }
  const calmMotion = () =>
    document.body.classList.contains("performance-mode") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  function flipTo(top, bottom, value) {
    if (!top || !bottom) return;
    const old = top.textContent;
    if (old === value) return;
    const card = top.closest(".et-flip-card");
    if (!card || calmMotion() || !overlay?.classList.contains("open") || !card.animate) {
      top.textContent = value;
      bottom.textContent = value;
      return;
    }
    card.querySelectorAll(".et-flip-flap").forEach((f) => f.remove());
    const make = (half, text) => {
      const flap = document.createElement("div");
      flap.className = `et-flip-flap et-flip-${half}`;
      const span = document.createElement("span");
      span.textContent = text;
      flap.append(span);
      card.append(flap);
      return flap;
    };
    const fall = make("top", old);
    const rise = make("bottom", value);
    top.textContent = value;
    fall.animate(
      [{ transform: "perspective(900px) rotateX(0deg)" }, { transform: "perspective(900px) rotateX(-90deg)" }],
      { duration: 260, easing: "cubic-bezier(0.55, 0, 1, 0.45)", fill: "forwards" },
    );
    rise.animate(
      [{ transform: "perspective(900px) rotateX(90deg)" }, { transform: "perspective(900px) rotateX(0deg)" }],
      { duration: 260, delay: 240, easing: "cubic-bezier(0, 0.55, 0.45, 1)", fill: "both" },
    ).finished.then(() => {
      bottom.textContent = value;
      fall.remove();
      rise.remove();
    }, () => {
      bottom.textContent = value;
    });
  }

  function updateDisplay() {
    const firstValue =
      displayMode === "hm"
        ? Math.floor(timeLeft / 3600)
        : Math.floor(timeLeft / 60);
    const secondValue =
      displayMode === "hm" ? Math.floor((timeLeft % 3600) / 60) : timeLeft % 60;
    const first = String(firstValue).padStart(2, "0");
    const second = String(secondValue).padStart(2, "0");
    flipTo(minTop, minBottom, first);
    flipTo(secTop, secBottom, second);
    overlay?.classList.toggle(
      "has-wide-timer-value",
      first.length > 2 || second.length > 2,
    );
  }
  const focusKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  function updateSessions() {
    if (!sessionsCount) return;
    const today = todayKey();
    const data = StorageManager.getData();
    const count = (data.focus && data.focus[today]) || 0;

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      return { d, n: (data.focus && data.focus[focusKey(d)]) || 0 };
    });
    const total = days.reduce((sum, x) => sum + x.n, 0);
    const week = $("pomoWeek");
    sessionsCount.hidden = !total;
    sessionsCount.textContent = total ? `${count} today, ${total} in 7 days` : "";
    if (!week) return;
    week.hidden = !total;
    if (!total) return;
    const top = Math.max(...days.map((x) => x.n));
    const name = (d, weekday) => new Intl.DateTimeFormat(undefined, { weekday }).format(d);
    week.setAttribute("aria-label", `Focus sessions: ${days.map((x) => `${name(x.d, "long")} ${x.n}`).join(", ")}`);
    setSafeHTML(
      week,
      days
        .map((x, i) => `<span class="et-pomo-day${i === 6 ? " is-today" : ""}" title="${escapeHtml(name(x.d, "long"))}: ${x.n}"><i style="height:${x.n ? Math.round(6 + (x.n / top) * 18) : 2}px"></i>${escapeHtml(name(x.d, "narrow"))}</span>`)
        .join(""),
    );
  }
  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 800;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.8);
    } catch {}
  }
  return { init, enter, exit };
})();

const BackupReminder = (() => {
  const FREQS = ["off", "daily", "weekly", "monthly"];
  let toast = null;

  function schedule(s) {
    const int = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
    return {
      freq: FREQS.includes(s.backupFreq) ? s.backupFreq : "weekly",
      day: int(s.backupDay, 0, 6, 1),
      date: int(s.backupDate, 1, 31, 1),
    };
  }

  function lastDue(r, now) {
    const midnight = (d) => {
      const t = new Date(d);
      t.setHours(0, 0, 0, 0);
      return t;
    };
    const n = new Date(now);
    let t;
    if (r.freq === "daily") {
      t = midnight(n);
    } else if (r.freq === "weekly") {
      t = midnight(n);
      t.setDate(t.getDate() - ((t.getDay() - r.day + 7) % 7));
    } else if (r.freq === "monthly") {
      const inMonth = (y, mo) =>
        new Date(y, mo, Math.min(r.date, new Date(y, mo + 1, 0).getDate()));
      t = inMonth(n.getFullYear(), n.getMonth());
      if (t > n) t = inMonth(n.getFullYear(), n.getMonth() - 1);
    } else return 0;
    return t.getTime();
  }

  function isDue(s, now = Date.now()) {
    const r = schedule(s);
    if (r.freq === "off") return false;
    const seen = (v) => (Number.isFinite(v) && v <= now ? v : 0);
    const since = seen(s.backupSince) || now;
    const due = lastDue(r, now);
    return due > Math.max(since, seen(s.lastBackupAt), seen(s.backupDismissedAt));
  }

  function hide() {
    toast?.dismiss();
    toast = null;
  }

  function check() {
    const s = StorageManager.getSettings();
    if (!Number.isFinite(s.backupSince)) {
      s.backupSince = Date.now();
      StorageManager.saveSettings();
    }
    if (!isDue(s)) return hide();
    if (toast?.el.isConnected && !toast.el.classList.contains("is-exiting")) return;
    const days = Number.isFinite(s.lastBackupAt) ? Math.round((Date.now() - s.lastBackupAt) / 86400000) : null;
    const title = days === null ? "You haven't made a backup yet" : `Last backup ${new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-days, "day")}`;
    toast = ToastSystem.action(
      title,
      "Export backup",
      async () => {
        try {
          await StorageManager.exportJSON();
          ToastSystem.success("Backup exported");
        } catch (err) {
          ToastSystem.error(err?.message || "Could not export the backup");
          toast = null;
          setTimeout(check, 0);
        }
      },
      "info",
      0,
      "Save boards, notes, settings and wallpapers to one file.",
      "Later",
    );
    const el = toast.el;
    el.querySelectorAll(".toast-dismiss-btn, .toast-close").forEach((b) =>
      b.addEventListener("click", () => {
        StorageManager.getSettings().backupDismissedAt = Date.now();
        StorageManager.saveSettings();
      }),
    );
  }

  function reschedule() {
    const s = StorageManager.getSettings();
    s.backupSince = Date.now();
    delete s.backupDismissedAt;
    StorageManager.saveSettings();
    check();
  }

  function init() {
    check();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    setInterval(() => {
      if (document.visibilityState === "visible") check();
    }, 60e3);
  }

  return { init, check, reschedule, isDue, schedule, FREQS };
})();
