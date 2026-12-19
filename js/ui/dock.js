"use strict";

const ControlDock = (() => {
  const ICONS = {
    clock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.6-4.6"/></svg>',
    pinned:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    launcher:
      '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    todos:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6.5 2 2 3.5-3.5M3 17.5l2 2 3.5-3.5M12 7h9M12 18h9"/></svg>',
    tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    chevron:
      '<svg class="et-dk-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>',
    controls:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 17H5"/><path d="M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pencil:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    share:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    saveDisk:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7"/></svg>',
  };

  const HEX6 = /^#[0-9a-f]{6}$/i;
  const S = () => StorageManager.getSettings();
  const shared = () => window.SettingsShared;
  const themeMod = () => shared()?.loadTab("theme");

  const safeColor = (value, fallback) =>
    HEX6.test(String(value || "")) ? value : fallback;

  const WIDGETS = [
    {
      id: "clock",
      label: "Clock",
      icon: ICONS.clock,
      on: (s) => s.widgets?.clock !== false,
      set: (s, v) => (s.widgets.clock = v),
      sub: (s) =>
        `${s.use12h ? "12-hour" : "24-hour"}`,
      body: clockBody,
    },
    {
      id: "date",
      label: "Date",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
      on: (s) => !!s.widgets?.date,
      set: (s, v) => (s.widgets.date = v),
      sub: (s) => (s.dateWithClock === false ? "On its own" : "With the clock"),
      body: (s) => dateBody(s),
    },
    {
      id: "weather",
      label: "Weather",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/></svg>',
      on: (s) => !!s.widgets?.weather,
      set: (s, v) => {
        s.widgets.weather = v;
        if (v) WidgetsRenderer.initWeather();
      },
      sub: (s) => s.weatherCity || "Add your city",
      body: (s) => weatherBody(s),
    },
    {
      id: "greeting",
      label: "Greeting",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
      on: (s) => s.widgets?.greeting !== false,
      set: (s, v) => (s.widgets.greeting = v),
      sub: (s) => s.displayName ? `Says hi to ${escapeHtml(s.displayName)}` : "Add your name",
      body: greetingBody,
    },
    {
      id: "navSearch",
      label: "Search bar",
      icon: ICONS.search,
      on: (s) => s.widgets?.navSearch !== false,
      set: (s, v) => (s.widgets.navSearch = v),
      sub: (s) => engineLabel(s.searchEngine),
      body: searchBody,
    },
    {
      id: "pinned",
      label: "Pinned links",
      icon: ICONS.pinned,
      on: (s) => !s.hidePinnedOnHome,
      set: (s, v) => (s.hidePinnedOnHome = !v),
      sub: (s) => {
        const per = Number(s.pinsPer) || 0;
        const col = Number(s.pinsColumns) === 1;
        return per ? `${per} per ${col ? "column" : "row"}` : col ? "One column" : "One row";
      },
      body: pinnedBody,
    },
    {
      id: "workspace",
      label: "App launcher",
      icon: ICONS.launcher,
      on: (s) => s.widgets?.workspace !== false,
      set: (s, v) => (s.widgets.workspace = v),
      noCard: true,
      sub: () => "Google apps",
    },
    {
      id: "homeBoards",
      label: "Pinned boards",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M8 7.5v8M12 7.5v4.5M16 7.5v6.5"/></svg>',
      on: (s) => s.widgets?.pinnedBoards === true,
      set: (s, v) => (s.widgets.pinnedBoards = v),
      noCard: true,
      sub: () => "Up to 2 boards",
    },
    {
      id: "notesTodos",
      label: "Tasks",
      icon: ICONS.todos,
      on: (s) => s.widgets?.notesTodos !== false,
      set: (s, v) => (s.widgets.notesTodos = v),
      sub: () => "From Notepad",
      body: todosBody,
    },
  ];

  [
    {
      id: "gmail",
      label: "Gmail",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></svg>',
    },
    {
      id: "library",
      label: "Library",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/></svg>',
    },
    {
      id: "focusTimer",
      label: "Focus timer",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/></svg>',
    },
    {
      id: "palette",
      label: "Quick search",
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/></svg>',
    },
  ].forEach((t) =>
    WIDGETS.push({
      ...t,
      noCard: true,
      on: (s) => (t.id === "palette" ? s.widgets?.palette === true : s.widgets?.[t.id] !== false),
      set: (s, v) => (s.widgets[t.id] = v),
      body: () => "",
    }),
  );

  const GRID_TO_WIDGET = {
    clockWidget: "clock",
    greetingWidget: "greeting",
    homeWeather: "weather",
    homeDate: "date",
    navSearchBar: "navSearch",
    homePinned: "pinned",
    homeTodos: "notesTodos",
  };

  const widgetById = (id) =>
    WIDGETS.find((w) => w.id === id) ||
    WIDGETS.find((w) => w.id === GRID_TO_WIDGET[id]) ||
    null;

  const ENGINE_LABELS = {
    default: "Browser default",
    google: "Google",
    duckduckgo: "DuckDuckGo",
    bing: "Bing",
    yandex: "Yandex",
    yahoo: "Yahoo",
    brave: "Brave",
    chatgpt: "ChatGPT",
    claude: "Claude",
    gemini: "Gemini",
    perplexity: "Perplexity",
    youtube: "YouTube",
    reddit: "Reddit",
  };
  const engineLabel = (id) => ENGINE_LABELS[id] || "Browser default";

  const row = (label, control, desc = "") => {
    const tag = /^<input[^>]*type="checkbox"/.test(control) ? "label" : "div";
    const text = desc
      ? `<span class="et-dk-row-text"><span class="et-dk-row-title">${escapeHtml(label)}</span><span class="et-dk-row-desc">${escapeHtml(desc)}</span></span>`
      : `<span>${escapeHtml(label)}</span>`;
    return `<${tag} class="et-dk-row${desc ? " has-desc" : ""}">${text}${control}</${tag}>`;
  };

  const check = (id, on) =>
    `<input type="checkbox" id="${id}" ${on ? "checked" : ""} />`;


  function selectRow(label, id, value, options) {
    const control = CustomSelect.render({
      id,
      value,
      options,
      style: "width:170px;",
    });
    return row(label, control.replace('aria-haspopup="listbox"', `aria-label="${escapeHtml(label)}" aria-haspopup="listbox"`));
  }

  const currentInk = () => {
    const style = getComputedStyle(document.body);
    const wp = document.body.classList.contains("wallpaper-mode")
      ? style.getPropertyValue("--wp-ink").trim()
      : "";
    return Contrast.toHex(
      Contrast.toRgb(wp || style.getPropertyValue("--text").trim() || "#ffffff"),
    );
  };

  function modeRow(value) {
    const opts = [["light", "Light"], ["dark", "Dark"], ["system", "Auto"]];
    return `
      <div class="et-dk-stack">
        <span class="et-dk-stack-label">Mode</span>
        <div class="et-dk-modes" role="radiogroup" aria-label="Mode">
          ${opts
            .map(
              ([v, label]) =>
                `<button type="button" class="et-dk-pcard et-dk-mode${v === value ? " is-on" : ""}" role="radio" aria-checked="${v === value}" data-chip="mode" data-value="${v}"><span class="et-dk-mthumb is-${v}"><i></i><i></i></span><span class="et-dk-pname">${label}</span></button>`,
            )
            .join("")}
        </div>
      </div>`;
  }

  function chipRow(label, name, value, options) {
    return `
      <div class="et-dk-stack">
        <span class="et-dk-stack-label">${escapeHtml(label)}</span>
        <div class="et-dk-chips" role="radiogroup" aria-label="${escapeHtml(label)}">
          ${options
            .map(
              (o) =>
                `<button type="button" class="et-dk-chip${o.value === value ? " is-on" : ""}" role="radio" aria-checked="${o.value === value}" data-chip="${name}" data-value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</button>`,
            )
            .join("")}
        </div>
      </div>`;
  }

  const ALIGN_OPTIONS = [
    { value: "left", label: "Left" },
    { value: "center", label: "Centre" },
    { value: "right", label: "Right" },
  ];

  const alignRow = (id) =>
    chipRow("Alignment", `align:${id}`, HomeGrid.alignOf(id), ALIGN_OPTIONS);

  const SWATCHES = [
    "#ffffff", "#111114", "#ef4444", "#f59e0b", "#4ade80", "#38bdf8",
    "#0a356a", "#ffa1bd", "#f8f1e2", "#fdeac4", "#c9ece2", "#d3dbf7",
  ];

  function swatchGrid(key, current) {
    const shadowColors = { "#000000": "Black", "#64748b": "Grey", "#2563eb": "Blue", "#7c3aed": "Purple", "#db2777": "Pink", "#16a34a": "Green", "#ea580c": "Orange", "#ffffff": "White" };
    const shadow = key.endsWith("ShadowColor");
    const dot = (hex) =>
      `<button type="button" class="et-dk-swatch${(current || "").toLowerCase() === hex ? " is-on" : ""}" data-swatch="${key}" data-value="${hex}" style="background:${hex}" aria-label="${shadow ? `${shadowColors[hex]} shadow` : hex}" title="${shadow ? shadowColors[hex] : hex}"></button>`;
    return `<div class="et-dk-swatches">${(shadow ? Object.keys(shadowColors) : SWATCHES).map(dot).join("")}</div>`;
  }

  function sliderRow(label, key, value, min, max, step = 5, unit = "%", desc = "", resetTo = null) {
    const reset = resetTo === null ? "" : `<button type="button" class="et-wp-reset" data-slider-reset="${resetTo}" aria-label="Reset ${escapeHtml(label.toLowerCase())} to ${resetTo}${unit}">Reset</button>`;
    return `
      <div class="st-slider-row" data-unit="${escapeHtml(unit)}">
        <div class="se-label${reset ? " et-wp-slider-head" : ""}"><span>${escapeHtml(label)}</span> <span class="et-wp-slider-tools"><span data-slider-label>${value}${unit}</span>${reset}</span></div>
        <input type="range" class="se-slider" data-slider="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${escapeHtml(label)}" />
        ${desc ? `<p class="et-dk-row-desc et-slider-desc">${escapeHtml(desc)}</p>` : ""}
      </div>`;
  }

  const barColour = () => Contrast.toHex(Contrast.toRgb(document.documentElement.style.getPropertyValue("--bar-fill").trim()));

  function colourRow(label, key, stored, resetLabel) {
    const presetInk = shared()?.presetColours?.(S(), key !== "tasksColor")?.ink;
    const value = HEX6.test(stored || "") ? stored
      : ["clockColor", "greetingColor", "weatherColor", "tasksColor"].includes(key) && presetInk ? presetInk : key === "topbarBackground" ? barColour() : currentInk();
    return `
      <div class="et-dk-row">
        <span>${escapeHtml(label)}</span>
        <span class="et-dk-colour">
          <input type="color" id="dkColour-${key}" class="st-color" data-colour="${key}" value="${value}" aria-label="${escapeHtml(label)}" />
          <button class="st-action-btn st-icon-reset" data-colour-reset="${key}" type="button">${escapeHtml(resetLabel)}</button>
        </span>
      </div>`;
  }

  const foldsOpen = new Set(["layouts", "engines"]);
  let foldsSeeded = false;
  const seedFolds = () => {
    if (foldsSeeded) return;
    foldsSeeded = true;
    const saved = S().openFolds;
    if (Array.isArray(saved)) {
      foldsOpen.clear();
      saved.forEach((k) => foldsOpen.add(k));
    }
  };

  const COLLAPSIBLE = ["clock-colour", "clock-date", "greeting", "weather", "tasks", "pinned", "search", "layouts", "colours", "looks", "engines"];

  const fold = (key, label, html, column = "style") => {
    const title = label === "More options" ? "Appearance" : label;
    const collapsible = column === "placement" || key.startsWith("placement-") || COLLAPSIBLE.includes(key);
    seedFolds();
    const attrs = `class="et-settings-section${collapsible ? " et-settings-disclosure" : ""}" data-section="${key}" data-column="${column}"`;
    if (collapsible)
      return `<details ${attrs} data-fold="${key}"${foldsOpen.has(key) ? " open" : ""}><summary>${escapeHtml(title)}</summary><div class="et-settings-section-body">${html}</div></details>`;
    return `<section ${attrs}><h3>${escapeHtml(title)}</h3><div class="et-settings-section-body">${html}</div></section>`;
  };

  const clockStyleOf = (s) => WidgetsRenderer.clockStyleOf(s);

  const SHADOW_OPTIONS = [
    { value: "off", label: "Off" },
    { value: "soft", label: "Soft" },
    { value: "strong", label: "Strong" },
    { value: "inner", label: "Inner" },
    { value: "engraved", label: "Engraved" },
  ];

  const usesGradient = (part, s) => {
    if (part === "clock") return s.clockFill === "gradient";
    if (part === "tasks") return false;
    const fill = shared()?.widgetFill?.(part, s);
    return fill === "gradient" || (fill === "clock" && s.clockFill === "gradient");
  };

  const fitShadows = (s) => {
    ["clock", "date", "weather", "greeting"].forEach((part) => {
      if (usesGradient(part, s) && ["inner", "engraved"].includes(s[`${part}Shadow`])) s[`${part}Shadow`] = "soft";
    });
    WidgetsRenderer.applyClockAppearance?.(s);
  };

  const shadowRow = (part, s, label = "Drop shadow") => {
    const stored = s[`${part}Shadow`];
    const gradient = usesGradient(part, s);
    const options = gradient ? SHADOW_OPTIONS.filter((o) => !["inner", "engraved"].includes(o.value)) : SHADOW_OPTIONS;
    let value = stored === "auto" ? "soft" : options.some((o) => o.value === stored) ? stored : "off";
    if (gradient && ["inner", "engraved"].includes(stored)) value = "soft";
    const key = `${part}ShadowColor`;
    return `<div class="et-settings-shadow">${chipRow(label, `shadow:${part}`, value, options)}
      ${value === "off" ? "" : colourRow("Shadow colour", key, s[key] || "#000000", "Reset") + swatchGrid(key, s[key] || "#000000")}</div>`;
  };

  const GRADIENTS = [
    { name: "Sunset", from: "#fb7185", to: "#fbbf24" },
    { name: "Ocean", from: "#38bdf8", to: "#34d399" },
    { name: "Ultraviolet", from: "#c88bff", to: "#00f0ff" },
    { name: "Hackerman", from: "#00ff66", to: "#5cff9a" },
    { name: "Candy", from: "#f472a6", to: "#60a5fa" },
  ];

  function placementRows(id, column = "placement") {
    const sp = HomeGrid.spotOf(id);
    if (!sp) return "";
    const sizing = [
      id === "greetingWidget"
        ? sliderRow("Text size", "greetingScale", Math.round(sp.s * (S().greetingScale ?? 100)), 28, 450, 1)
        : sliderRow(id === "clockWidget" ? "Whole clock size" : "Widget size", `position:${id}:s`, Math.round(sp.s * 100), 40, 200, 1, "%", "", 100),
      sp.w != null ? sliderRow("Width", `position:${id}:w`, Math.round(sp.w * 100), 10, 90, 1) : "",
    ].join("");
    const position = [
      sliderRow("Horizontal position", `position:${id}:x`, Math.round(sp.x * 100), 0, 100, 1),
      sliderRow("Vertical position", `position:${id}:y`, Math.round(sp.y * 100), 0, 100, 1),
      sliderRow("Rotation", `rotation:${id}`, S().homeRotation?.[id] ?? 0, -180, 180, 1, "°"),
    ].join("");
    return fold(`placement-${id}`, id === "homeDate" ? "Date size & position" : "Size & position", `${sizing}<div class="et-settings-divider"></div>${position}`, column);
  }

  const opacityRow = (id) =>
    sliderRow("Opacity", `widgetOpacity:${id}`, S().widgetOpacity?.[id] ?? 100, 0, 100, 1);

  function positionRows(id) {
    const sp = HomeGrid.spotOf(id);
    if (!sp) return "";
    return [
      sliderRow("Horizontal position", `position:${id}:x`, Math.round(sp.x * 100), 0, 100, 1),
      sliderRow("Vertical position", `position:${id}:y`, Math.round(sp.y * 100), 0, 100, 1),
      sliderRow("Rotation", `rotation:${id}`, S().homeRotation?.[id] ?? 0, -180, 180, 1, "°"),
    ].join("");
  }

  const followsClock = (s) =>
    ["date", "weather", "greeting"].every((part) => shared()?.widgetFill?.(part, s) === "clock");

  function clockBody(s) {
    const sp = HomeGrid.spotOf("clockWidget");
    const digital = ["classic", "seconds"].includes(clockStyleOf(s));
    const basics = [
      chipRow("Style", "clockStyle", clockStyleOf(s) === "seconds" ? "classic" : clockStyleOf(s), [
        { value: "classic", label: "Digital" },
        { value: "stacked", label: "Stacked" },
        { value: "hands", label: "Analogue" },
      ]),
      chipRow("Format", "use12h", s.use12h ? "12" : "24", [
        { value: "24", label: "24-hour" },
        { value: "12", label: "12-hour" },
      ]),
      digital ? row("Show seconds", check("dkSeconds", clockStyleOf(s) === "seconds"), "") : "",
      row("Match the clock", check("dkFollowClock", followsClock(s)), "Date, weather and greeting use the clock's colour or gradient."),
    ].join("");
    return [
      `<section class="et-settings-section" data-section="clock-display" data-column="general"><h3>Style and format</h3><div class="et-settings-section-body">${basics}</div></section>`,
      fold("clock-colour", "Appearance", [
        fontChips("clockFont", s.clockFont),
        clockColourStyle(s),
        alignRow("clockWidget"),
        opacityRow("clockWidget"),
      ].join("")),
      fold("placement-clockWidget", "Size & position", [
        sp ? sliderRow("Size", "position:clockWidget:s", Math.round(sp.s * 100), 40, 200, 1, "%", "", 100) : "",
        sliderRow("Digit size", "clockScale", s.clockScale ?? 100, 60, 130),
        `<div class="et-settings-divider"></div>`,
        positionRows("clockWidget"),
      ].join("")),
    ].join("");
  }

  function dateBody(s) {
    const separate = s.dateWithClock === false;
    return [
      row("Show with the clock", check("dkDateInline", !separate), "Off lets you place the date anywhere on Home."),
      fold("clock-date", "Appearance", [
        clockDateStyle(s),
        separate ? alignRow("homeDate") : "",
      ].join("")),
      separate ? fold("placement-homeDate", "Size & position", positionRows("homeDate")) : "",
    ].join("");
  }

  function weatherBody(s) {
    const separate = s.weatherWithDate === false;
    return [
      `<div class="et-dk-row"><label for="dkWeatherCity">City</label><input type="text" id="dkWeatherCity" class="st-input" placeholder="Start typing a city" value="${escapeHtml(s.weatherCity || "")}" /></div>`,
      chipRow("Unit", "weatherUnit", s.weatherUnit === "f" ? "f" : "c", [
        { value: "c", label: "°C" },
        { value: "f", label: "°F" },
      ]),
      row("Show next to the date", check("dkWeatherInline", !separate), "Off lets you place the weather anywhere on Home."),
      fold("weather", "Appearance", [
        fontChips("weatherFont", s.weatherFont || "app"),
        chipRow("Layout", "weatherStyle", s.weatherStyle === "stacked" ? "stacked" : "inline", [
          { value: "inline", label: "One line" },
          { value: "stacked", label: "Stacked" },
        ]),
        widgetColourStyle("weather", s),
        shadowRow("weather", s),
        separate ? alignRow("homeWeather") : "",
      ].join("")),
      separate ? fold("placement-homeWeather", "Size & position", positionRows("homeWeather")) : "",
    ].join("");
  }

  function clockColourStyle(s) {
    const grad = shared()?.clockGradient?.(s) || s.clockGradient || {};
    const gradOn = s.clockFill === "gradient";
    const accentOn = s.clockFill === "accent";
    return [
        chipRow("Colour style", "clockFill", gradOn ? "gradient" : accentOn ? "accent" : "solid", [
          { value: "accent", label: "Accent" },
          { value: "solid", label: "Solid" },
          { value: "gradient", label: "Gradient" },
        ]),
        accentOn
          ? '<p class="et-dk-hint">Follows your accent and wallpaper, adjusted so it always stays readable.</p>'
          : gradOn
          ? [
              colourRow("From", "clockGradFrom", grad.from || "#f472a6", "Reset"),
              colourRow("To", "clockGradTo", grad.to || "#60a5fa", "Reset"),
              sliderRow("Angle", "clockGradAngle", Number.isFinite(Number(grad.angle)) ? Number(grad.angle) : 90, 0, 360, 15, "°"),
              `<div class="et-dk-gradient-presets">${GRADIENTS.map((g, i) => `<button type="button" data-clock-gradient="${i}" style="background:linear-gradient(90deg,${g.from},${g.to})" aria-label="${g.name} gradient" title="${g.name}">${escapeHtml(g.name)}</button>`).join("")}</div>`,
            ].join("")
          : [
              colourRow("Colour", "clockColor", s.clockColor, "Default"),
              swatchGrid("clockColor", s.clockColor),
            ].join(""),
        shadowRow("clock", s),
    ].join("");
  }

  function widgetColourStyle(part, s) {
    const fill = shared().widgetFill(part, s);
    const modes = chipRow("Colour style", `fill:${part}`, fill, [
      { value: "solid", label: "Solid" },
      { value: "gradient", label: "Gradient" },
    ]);
    if (fill === "clock") return modes + '<p class="et-dk-hint">Matching the clock. Pick a style here, or turn it off on the Clock page.</p>';
    if (fill === "solid") return modes + colourRow("Colour", `${part}Color`, s[`${part}Color`], "Default") + swatchGrid(`${part}Color`, s[`${part}Color`]);
    const gradient = shared().widgetGradient(part, s);
    return modes + colourRow("From", `${part}GradFrom`, gradient.from, "Reset") +
      colourRow("To", `${part}GradTo`, gradient.to, "Reset") +
      sliderRow("Angle", `${part}GradAngle`, gradient.angle ?? 90, 0, 360, 15, "°") +
      `<div class="et-dk-gradient-presets">${GRADIENTS.map((g, i) => `<button type="button" data-widget-gradient="${part}" data-preset="${i}" style="background:linear-gradient(90deg,${g.from},${g.to})" aria-label="${g.name} gradient" title="${g.name}">${escapeHtml(g.name)}</button>`).join("")}</div>`;
  }

  function clockDateStyle(s) {
    if (!s.widgets?.date) return "";
    return [
      widgetColourStyle("date", s),
      shared().widgetFill("date", s) === "solid" ? colourRow("Day colour", "dayColor", s.dayColor, "Match date") : "",
      shadowRow("date", s, "Day and date shadow"),
    ].join("");
  }

  function greetingBody(s) {
    return [
      `<div class="et-dk-row"><label for="dkName">Your name</label><input type="text" id="dkName" class="st-input" maxlength="24" placeholder="Your first name" value="${escapeHtml(s.displayName || "")}" /></div>`,
      fold("greeting", "More options", [
        fontChips("greetingFont", s.greetingFont || "app"),
        widgetColourStyle("greeting", s),
        shadowRow("greeting", s),
        alignRow("greetingWidget"),
        opacityRow("greetingWidget"),
      ].join("")),
      placementRows("greetingWidget"),
    ].join("");
  }

  const STRENGTH_HINTS = {
    panels: "Lower shows more of your wallpaper.",
  };
  const strengthRow = (key, label) =>
    sliderRow(label, `surface:${key}`, strengthOf(key), 0, 100, 1, "%", STRENGTH_HINTS[key] || "");

  function searchBody() {
    return [
      fold("engines", "Search engines", `<div class="et-dk-search-engines" id="dkSearchEnginesHost"></div>`),
      fold("search", "More options", opacityRow("navSearchBar") + strengthRow("search", "Background opacity") + colourRow("Background colour", "searchBackground", S().searchBackground, "Auto")),
      placementRows("navSearchBar"),
    ].join("");
  }

  const FLOW_OPTIONS = [
    { value: "row", label: "Row" },
    { value: "column", label: "Column" },
  ];

  const PER_OPTIONS = [
    { value: "0", label: "Fit" },
    { value: "2", label: "2" },
    { value: "3", label: "3" },
  ];

  function pinnedBody(s) {
    const col = Number(s.pinsColumns) === 1;
    return [
      chipRow("Layout", "pinsFlow", col ? "column" : "row", FLOW_OPTIONS),
      chipRow(col ? "Per column" : "Per row", "pinsPer", String(Number(s.pinsPer) || 0), PER_OPTIONS),
      `<button class="st-action-btn" id="dkAddPin" type="button">Add a link</button>`,
      fold("pinned", "More options", [
        chipRow("Tint icons with accent", "pinTint", ["on", "off"].includes(s.pinTint) ? s.pinTint : "auto", [
          { value: "auto", label: "Auto" },
          { value: "on", label: "On" },
          { value: "off", label: "Off" },
        ]),
        chipRow("Titles", "pinTitles", StorageManager.getSettings().pinTitles === "show" ? "show" : "hide", [
          { value: "hide", label: "Hide" },
          { value: "show", label: "Show" },
        ]),
        opacityRow("homePinned"),
        strengthRow("pins", "Icon tile opacity"),
      ].join("")),
      placementRows("homePinned"),
    ].join("");
  }

  function todosBody(s) {
    return [
      chipRow("Show", "taskCount", String([3, 5, 7].includes(Number(s.homeTaskCount)) ? Number(s.homeTaskCount) : 3), [
        { value: "3", label: "3 tasks" },
        { value: "5", label: "5 tasks" },
        { value: "7", label: "7 tasks" },
      ]),
      `<div class="et-dk-hint">Shows your Tasks list from the Notepad. Checkboxes in other notes stay in those notes.</div>`,
      fold("tasks", "More options", [
        fontChips("tasksFont", s.tasksFont || "app"),
        colourRow("Colour", "tasksColor", s.tasksColor, "Auto"),
        swatchGrid("tasksColor", s.tasksColor),
        shadowRow("tasks", s),
        opacityRow("homeTodos"),
        row("Backdrop", check("dkTasksBackdrop", s.tasksBackdrop === "on"), "Puts the tasks on a card. Off keeps them right on your wallpaper."),
        s.tasksBackdrop === "on" ? strengthRow("widgets", "Background opacity") : "",
        s.tasksBackdrop === "on" ? colourRow("Background colour", "tasksBackground", s.tasksBackground, "Auto") : "",
      ].join("")),
      placementRows("homeTodos"),
    ].join("");
  }


  const fontName = (f) =>
    f.label.replace(/ \(.+\)$/, "");

  function fontChips(key, current) {
    const cur = clockFont(current).value;
    return selectRow("Font", `dkFont-${key}`, cur, CLOCK_FONTS.map(f => ({ value: f.value, label: fontName(f) })));
  }

  const PLACEABLE = ["library", "focusTimer", "workspace", "gmail", "palette", "settings"];

  function placeChips(id, label) {
    const ids = PLACEABLE.filter((x) => x === "settings" || widgetById(x)?.on(S()));
    const out = ids.filter((x) => WidgetsRenderer.onBar(x)).length;
    const value = id !== "all" ? (WidgetsRenderer.onBar(id) ? "bar" : "menu") : !out ? "menu" : out === ids.length ? "bar" : "";
    return `<div class="et-place" role="radiogroup" aria-label="${escapeHtml(label)}">${[["menu", "Menu"], ["bar", "Bar"]]
      .map(([v, text]) => `<button type="button" class="et-dk-chip${v === value ? " is-on" : ""}" role="radio" aria-checked="${v === value}" data-chip="place:${id}" data-value="${v}">${text}</button>`)
      .join("")}</div>`;
  }

  const placeRow = (id, icon, title, sub) =>
    `<div class="et-settings-widget-item"><span class="et-settings-widget-name">${icon}<span class="et-settings-widget-text"><span>${title}</span>${sub ? `<small>${sub}</small>` : ""}</span></span>${placeChips(id, `Where to show ${title.toLowerCase()}`)}<span class="et-place-spacer" aria-hidden="true"></span></div>`;

  const TB_ROWS = ["library", "focusTimer", "gmail", "workspace", "palette", "homeBoards", "settings"];

  function tbSeg(name, value, opts) {
    return `<div class="et-tb-seg" role="radiogroup">${opts
      .map(([v, text, off]) => `<button type="button" class="et-dk-chip${v === value ? " is-on" : ""}" role="radio" aria-checked="${v === value}" data-chip="${name}" data-value="${v}"${off ? " disabled" : ""}>${text}</button>`)
      .join("")}</div>`;
  }

  function topbarHtml(s) {
    const labels = s.topbarLabels || {};
    const look = (part, title, def) =>
      `<div class="et-settings-widget-item"><span class="et-settings-widget-name"><span class="et-settings-widget-text"><span>${title}</span></span></span>${tbSeg(`barLabel:${part}`, labels[part] || def, [["icons", "Icons"], ["words", "Words"]])}</div>`;
    const rows = TB_ROWS.map((id) => {
      const w = id === "settings" ? { label: "Settings", icon: ICONS.controls } : widgetById(id);
      if (!w) return "";
      const on = id === "settings" || w.on(s);
      const placeable = PLACEABLE.includes(id);
      const value = !on ? "off" : !placeable ? "bar" : WidgetsRenderer.onBar(id) ? "bar" : "menu";
      const opts = placeable ? [["off", "Off", id === "settings"], ["menu", "Menu"], ["bar", "Bar"]] : [["off", "Off"], ["bar", "On"]];
      const sub = typeof w.sub === "function" ? w.sub(s) : "";
      return `<div class="et-settings-widget-item"><span class="et-settings-widget-name">${w.icon}<span class="et-settings-widget-text"><span>${escapeHtml(w.label)}</span>${sub ? `<small>${escapeHtml(sub)}</small>` : ""}</span></span>${tbSeg(`tb:${id}`, value, opts)}</div>`;
    }).join("");
    return `<div class="et-settings-widget-groups et-topbar-settings" aria-label="Top bar">
      <section class="et-settings-widget-group"><h3>Show as</h3><div class="et-settings-widget-list">${look("left", "Left side", "icons")}${look("center", "Page tabs", "words")}${look("right", "Right side", "icons")}</div></section>
      <section class="et-settings-widget-group" id="topbarShortcuts"><h3>Shortcuts</h3><p class="et-dk-hint">Bar puts it on the top bar. Menu tucks it into the menu button.</p><div class="et-settings-widget-list">${rows}</div>
        <div class="et-tb-all"><button type="button" class="st-action-btn" data-chip="place:all" data-value="bar">All on the bar</button><button type="button" class="st-action-btn" data-chip="place:all" data-value="menu">All in the menu</button></div>
      </section>
    </div>`;
  }

  function widgetsHtml() {
    const s = S();
    if (widgetOnly === "@topbar") return topbarHtml(s);
    const only = widgetById(widgetOnly);
    if (only) {
      return `<div class="et-settings-widget-editor" data-card="${only.id}">
        ${only.on(s) ? "" : `<p class="et-dk-hint">Hidden on Home. Switch it on in Home widgets to see it.</p>`}
        <div class="et-settings-widget-options">${only.body(s)}</div>
      </div>`;
    }
    const topbarOnly = widgetOnly === "@topbar";
    const groups = [
      { label: "Time & tasks", ids: ["clock", "date", "weather", "greeting", "notesTodos"] },
      { label: "Links & search", ids: ["navSearch", "pinned"] },
      { label: "Top bar shortcuts", anchor: "topbarShortcuts", ids: ["homeBoards", "gmail", "workspace", "library", "focusTimer", "palette"] },
    ].filter((g) => !!g.anchor === topbarOnly);
    return `<div class="et-settings-widget-groups" aria-label="${topbarOnly ? "Top bar shortcuts" : "Home widgets"}">${groups.map((group) => `<section class="et-settings-widget-group"${group.anchor ? ` id="${group.anchor}"` : ""}>${group.anchor ? "" : `<h3>${group.label}</h3>`}<div class="et-settings-widget-list">${group.anchor ? placeRow("all", ICONS.controls, "All shortcuts", "Bar is one click away") : ""}${group.ids.map(widgetById).filter(Boolean).map((w) => {
        const editable = !w.noCard && !!w.body && w.on(s);
        const sub = typeof w.sub === "function" ? w.sub(s) : "";
        const name = `${w.icon}<span class="et-settings-widget-text"><span>${escapeHtml(w.label)}</span>${sub ? `<small>${escapeHtml(sub)}</small>` : ""}</span>`;
        return `<div class="et-settings-widget-item">
        ${editable ? `<button type="button" data-widget-page="${w.id}" aria-label="${escapeHtml(w.label)} settings">${name}${ICONS.chevron}</button>` : `<span class="et-settings-widget-name">${name}</span>`}
        ${PLACEABLE.includes(w.id) && w.on(s) ? placeChips(w.id, `Where to show ${w.label}`) : ""}
        <input type="checkbox" data-widget-enabled="${w.id}" aria-label="Show ${escapeHtml(w.label)}" ${w.on(s) ? "checked" : ""} />
      </div>`;
      }).join("")}${group.anchor ? placeRow("settings", ICONS.controls, "Settings", "") : ""}</div></section>`).join("")}</div>`;
  }

  const customPresets = () => {
    const s = S();
    if (!Array.isArray(s.customPresets)) s.customPresets = [];
    return s.customPresets;
  };

  const presetDot = (p) => {
    const base = safeColor(p.solidSeed || p.accent, "var(--page-bg)");
    const accent = safeColor(p.accent, "var(--accent-color)");
    return `<span class="et-dk-sdot" style="background:linear-gradient(135deg, ${base} 0 50%, ${accent} 50% 100%)"></span>`;
  };

  let renaming = "";

  function presetsHtml() {
    const sh = shared();
    const s = S();
    const active = s.preset || "";
    const active2 = s.homeLayout || "";
    const builtIn = (sh?.PRESETS || [])
      .map((p) => {
        const base = sh.derivePalette(p.seed || p.accent, sh.resolveMode()).bg;
        const accent = safeColor(p.accent, "var(--accent-color)");
        const secondary = safeColor(p.accent2 || p.accent, accent);
        const short = p.name.replace(new RegExp("^" + p.group + " "), "");
        return `
          <button class="et-dk-pcard${active === p.id ? " is-on" : ""}" type="button"
                  data-preset="${escapeHtml(p.id)}" aria-pressed="${active === p.id}"
                  title="${escapeHtml(p.name)}"
                  style="--thumb-base:${base}; --thumb-accent:linear-gradient(90deg,${accent},${secondary});">
            <span class="et-dk-pthumb"></span>
            <span class="et-dk-pname">${escapeHtml(short)}</span>
          </button>`;
      })
      .join("");

    const mine = customPresets();
    const saved = mine.length
      ? mine
          .map((p) => {
            if (renaming === p.id) {
              return `
                <div class="et-dk-srow">
                  ${presetDot(p)}
                  <input type="text" class="st-input et-dk-rename" id="dkRenameInput" maxlength="40"
                         value="${escapeHtml(p.name || "")}" data-rename="${escapeHtml(p.id)}" />
                  <button class="et-dk-sbtn" type="button" data-rename-ok="${escapeHtml(p.id)}" title="Save name" aria-label="Save name">${ICONS.tick}</button>
                </div>`;
            }
            const when = p.saved
              ? new Date(p.saved).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })
              : "";
            return `
              <div class="et-dk-srow">
                <button class="et-dk-sapply" type="button" data-apply="${escapeHtml(p.id)}" title="Apply this preset">
                  ${presetDot(p)}
                  <span class="et-dk-stext">
                    <span class="et-dk-sname">${escapeHtml(p.name || "Preset")}</span>
                    <span class="et-dk-smeta">Theme${when ? ` · ${escapeHtml(when)}` : ""}</span>
                  </span>
                </button>
                <button class="et-dk-sbtn" type="button" data-rename-start="${escapeHtml(p.id)}" title="Rename" aria-label="Rename">${ICONS.pencil}</button>
                <button class="et-dk-sbtn" type="button" data-overwrite="${escapeHtml(p.id)}" title="Replace with the current look" aria-label="Replace with the current look">${ICONS.saveDisk}</button>
                <button class="et-dk-sbtn" type="button" data-export="${escapeHtml(p.id)}" title="Copy share code" aria-label="Copy share code">${ICONS.share}</button>
                <button class="et-dk-sbtn is-danger" type="button" data-delete="${escapeHtml(p.id)}" title="Delete" aria-label="Delete">${ICONS.trash}</button>
              </div>`;
          })
          .join("")
      : `<p class="et-dk-empty">No saved looks yet.</p>`;

    const layoutCards = HomeGrid.layoutList()
      .map((l) => {
        const blocks = Object.entries(l.spots)
          .map(([id, [x, y, sc, w]]) => {
            const [sw, sh] = HomeGrid.shapeOf(id);
            const a = HomeGrid.anchorOf(id, l.pins);
            const width = (w ? w : sw * sc) * 100;
            const height = sh * sc * 100;
            return `<i class="et-lt-${id}" style="left:${x * 100}%;top:${y * 100}%;width:${width}%;height:${height}%;transform:translate(${a * -100}%,-50%)"></i>`;
          })
          .join("");
        return `
          <button class="et-dk-pcard${active2 === l.id ? " is-on" : ""}" type="button" data-layout="${escapeHtml(l.id)}"
                  aria-pressed="${active2 === l.id}" title="${escapeHtml(l.hint)}">
            <span class="et-dk-lthumb">${blocks}</span>
            <span class="et-dk-pname">${escapeHtml(l.label)}</span>
          </button>`;
      })
      .join("");

    return `
      ${document.body.classList.contains("view-home")
        ? fold("layouts", "Home layouts", `<div class="et-dk-pgrid">${layoutCards}</div>`)
        : ""}
      ${fold("colours", "Colours", `<div class="et-dk-pgrid">${builtIn}</div><p class="et-dk-hint">Colours adapt to your Light or Dark mode.</p>`)}
      ${fold("looks", mine.length ? `My looks (${mine.length})` : "My looks", `
          <div class="et-dk-save">
            <input type="text" class="st-input" id="dkPresetName" maxlength="40" placeholder="Name this look" aria-label="Name this look" />
            <button class="st-action-btn primary" id="dkPresetSave" type="button">Save</button>
          </div>
          <div class="et-dk-hint">Saves colours, wallpaper, layout and widgets in this browser.</div>
          ${mine.length ? `<div class="et-dk-saved">${saved}</div>` : ""}
          <div class="et-dk-save et-dk-import">
            <input type="text" class="st-input" id="dkImportCode" placeholder="Paste a look code to use it" aria-label="Paste a look code" />
            <button class="st-action-btn" id="dkImportApply" type="button">Apply</button>
          </div>
          <button class="et-dk-link-inline" id="dkImportFile" type="button">Or load a look from a file</button>`)}
      ${document.body.classList.contains("view-home") ? fold("reset-home", "Start over", `
        <div class="et-dk-row et-dk-reset-row">
          <span class="et-dk-reset-copy"><span>Reset Home</span><span class="et-dk-hint">Layout, widget styles and colours go back to the Centre default. Links, boards and notes stay.</span></span>
          <button class="st-action-btn" id="dkResetHome" type="button">Reset</button>
        </div>`) : ""}`;
  }

  const ACCENTS = ["#ffa1bd", "#0a356a", "#f8f1e2", "#3b82f6", "#14b8a6", "#22c55e", "#f59e0b", "#ef4444", "#ec4899"];

  function styleHtml() {
    const s = S();
    const mode = ["light", "dark", "system"].includes(s.mode) ? s.mode : "system";
    return `<div class="et-settings-appearance">
      ${fold("mode-accent", "Colour mode and accent", `${modeRow(mode)}
        ${["image", "video"].includes(s.backgroundType) && (s.wpPalette || []).length > 1 ? `<div class="et-dk-stack"><span class="et-dk-stack-label">From your wallpaper</span><div class="et-dk-accents">${s.wpPalette.map((hex) => `<button type="button" class="et-dk-accent${s.accentOverride?.toLowerCase() === hex.toLowerCase() ? " is-on" : ""}" data-accent="${hex.toLowerCase()}" style="background:${hex}" aria-label="Wallpaper colour ${hex}"></button>`).join("")}</div></div>` : ""}
        <div class="et-dk-stack"><span class="et-dk-stack-label">Accent</span><div class="et-dk-accents">${ACCENTS.map((hex) => `<button type="button" class="et-dk-accent${s.accentOverride?.toLowerCase() === hex ? " is-on" : ""}" data-accent="${hex}" style="background:${hex}" aria-label="Accent ${hex}"></button>`).join("")}</div></div>
        ${s.accentGradient ? `<div class="et-dk-stack"><span class="et-dk-stack-label">Secondary accent</span><div class="et-dk-accents">${ACCENTS.map((hex) => `<button type="button" class="et-dk-accent${String(s.accent2 || "").toLowerCase() === hex ? " is-on" : ""}" data-accent2="${hex}" style="background:${hex}" aria-label="Secondary accent ${hex}"></button>`).join("")}</div></div>` : ""}`)}
      ${fold("background-kind", "Background", row("Use a wallpaper", check("dkWallpaperOn", ["image", "video"].includes(s.backgroundType)), "Off shows a solid colour from your accent.") + (["image", "video"].includes(s.backgroundType) ? `<button type="button" class="et-dk-link" data-settings-go="wallpaper">Choose wallpaper, blur and dimming${ICONS.chevron}</button>` : ""))}
      <div class="et-settings-appearance-host" id="dkFineTuneHost"></div>
    </div>`;
  }

  const mountStyle = () =>
    shared()?.renderPageInto?.($("dkFineTuneHost"), "appearance", ['.mynt-mode-seg[aria-label="Colour mode"]', ".st-subgroup:has(.preset-grid)", ".st-subgroup:has(#stInterfaceOpacity)", ".st-subgroup:has(#stPerformanceMode)"]);

  function handleStyleClick(e) {
    if (e.target.closest("[data-colour-reset]")) {
      handleWidgetsClick(e);
      return;
    }
    const chip = e.target.closest('[data-chip="mode"]');
    if (chip) {
      shared()?.setMode?.(chip.dataset.value);
      scheduleRender();
      return;
    }
    const sw2 = e.target.closest("[data-accent2]");
    if (sw2) {
      S().accent2 = sw2.dataset.accent2;
      S().accentGradient = true;
      S().preset = "custom";
      StorageManager.saveSettings();
      shared()?.applyTheme?.();
      scheduleRender();
      return;
    }
    const sw = e.target.closest("[data-accent]");
    if (sw) setAccent(sw.dataset.accent);
  }

  function setAccent(hex) {
    if (!HEX6.test(hex || "")) return;
    const s = S();
    s.accentOverride = hex;
    s.preset = "custom";
    StorageManager.saveSettings();
    shared()?.applyTheme?.();
    panelEl()?.querySelectorAll("[data-accent]").forEach((el) => el.classList.toggle("is-on", el.dataset.accent === hex.toLowerCase()));
  }

  const strengthOf = (key) =>
    Math.round(shared()?.surfaceStrengths?.(S())?.[key] ?? 50);

  function boardsTabHtml() {
    const s = S();
    return `<div class="et-settings-columns">
      ${fold("boards-layout", "Layout", sliderRow("Column width", "boardWidth", s.boardWidth ?? 260, 200, 560, 10, "px") + '<p class="et-dk-hint">Change an individual board’s title, colour and links from its own menu.</p>')}
      ${fold("boards-background", "Background", strengthRow("boards", "Opacity") + colourRow("Colour", "boardsBackground", s.boardsBackground, "Auto"))}
    </div>`;
  }

  function notesTabHtml() {
    const s = S();
    return `<div class="et-settings-columns">
      ${fold("notes-text", "Text", sliderRow("Text size", "notesFontSize", s.notesFontSize ?? 15, 11, 28, 1, "px"))}
      ${fold("notes-background", "Background", strengthRow("notes", "Opacity") + colourRow("Colour", "notesBackground", s.notesBackground, "Auto"))}
      ${fold("notes-banner", "Corner banner", chipRow("Banner", "notesBanner", s.notesBanner === "on" ? "on" : "off", [{ value: "off", label: "Off" }, { value: "on", label: "On" }]) + (s.notesBanner === "on" ? colourRow("Colour", "notesBannerColor", s.notesBannerColor || S().accentColor, "Accent") : ""))}
    </div>`;
  }

  function surfacesHtml() {
    const s = S();
    const bar = shared()?.topbarStyle?.(s) || "none";
    return `<div class="et-settings-columns">
      <div>${fold("surface-controls", "Top bar", [
        chipRow("Background", "topbarStyle", bar, [{ value: "none", label: "None" }, { value: "glass", label: "Glass" }, { value: "solid", label: "Solid" }]),
        bar === "glass" ? sliderRow("Strength", "surface:topbar", strengthOf("topbar"), 5, 85, 5) : "",
        bar === "none" ? "" : colourRow("Colour", "topbarBackground", s.topbarBackground, "Auto"),
      ].join(""))}</div>
      <div>
      ${fold("performance", "Performance", row("Reduce animation and effects", check("dkPerformanceMode", !!s.performanceMode), "Smoother on older laptops and Chromebooks. Video wallpapers pause."))}
      ${fold("settings-placement", "Settings panel", `${chipRow("Side", "settingsSide", s.settingsSide === "left" ? "left" : "right", [{ value: "left", label: "Left" }, { value: "right", label: "Right" }])}${strengthRow("panels", "Background opacity")}`)}
      </div>
    </div>`;
  }

  const wallpaperHtml = () => '<div id="dkWallpaperHost" class="et-settings-wallpaper"></div>';

  const PANELS = {
    presets: { title: "Presets", html: presetsHtml },
    style: { title: "Style", html: styleHtml },
    widgets: { title: "Home widgets", html: widgetsHtml },
    boards: { title: "Boards", html: boardsTabHtml },
    notes: { title: "Notepad", html: notesTabHtml },
    surfaces: { title: "Effects", html: surfacesHtml },
    wallpaper: { title: "Wallpaper", html: wallpaperHtml },
  };

  let current = "";
  let settingsHost = null;
  const panelEl = () => (settingsHost?.isConnected ? settingsHost : null);
  const isOpen = () => !!panelEl() && !!$("sidesheetOverlay")?.classList.contains("open");

  let widgetOnly = "";

  const widgetPages = (s = S()) =>
    WIDGETS.filter((w) => !w.noCard && w.body && w.on(s)).map((w) => ({ id: w.id, label: w.navLabel || w.label }));

  function mountSettings(host, tab = "style", widgetId = "", scrollTop = 0) {
    if (!host) return;
    current = PANELS[tab] ? tab : "style";
    widgetOnly = current === "widgets" ? widgetId : "";
    const descriptions = { widgets: "Click a widget to view its settings.", notes: "Use the checklist button in the Notepad toolbar to add tasks." };
    const one = widgetById(widgetOnly);
    const gridId = Object.keys(GRID_TO_WIDGET).find((k) => GRID_TO_WIDGET[k] === widgetOnly);
    if (gridId) document.querySelectorAll(".et-grid-item").forEach((el) => el.classList.toggle("is-front", el.id === gridId));
    const topbar = widgetOnly === "@topbar";
    const arrange = current === "widgets" && !one && !topbar ? `<button class="st-action-btn primary" type="button" data-dock-arrange>${ICONS.move}Arrange widgets</button>` : "";
    const back = one ? { to: "widgets", label: "Home widgets" } : current === "wallpaper" ? { to: "style", label: "Appearance" } : null;
    setSafeHTML(host, `${back ? `<button type="button" class="et-settings-back" data-settings-back="${back.to}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>${escapeHtml(back.label)}</button>` : ""}<div class="et-settings-page-heading${arrange ? " has-action" : ""}"><div><h2>${escapeHtml(topbar ? "Top bar" : one ? one.label : current === "style" ? "Appearance" : PANELS[current].title)}</h2>${topbar ? "<p>Choose how the top bar looks and what sits on it.</p>" : descriptions[current] && !one ? `<p>${escapeHtml(descriptions[current])}</p>` : ""}</div>${arrange}</div><div id="settingsCustomizationBody" data-settings-panel="${current}"></div>`);
    host.querySelector("[data-dock-arrange]")?.addEventListener("click", () => startArranging());
    host.querySelector("[data-settings-back]")?.addEventListener("click", (e) => shared()?.goToPage?.(e.currentTarget.dataset.settingsBack));
    settingsHost = $("settingsCustomizationBody");
    bindPanel(settingsHost);
    render({ scrollTop });
  }

  function bindPanel(panel) {
    panel.addEventListener("click", (e) => {
      const go = e.target.closest("[data-settings-go]");
      if (go) {
        shared()?.goToPage?.(go.dataset.settingsGo);
        return;
      }
      if (current === "widgets") handleWidgetsClick(e);
      else if (current === "presets") handlePresetsClick(e);
      else if (current === "style") handleStyleClick(e);
      else handleWidgetsClick(e);
      flushRender();
    });
    panel.addEventListener("change", (e) => {
      if (e.target.dataset.widgetEnabled) setWidgetOn(e.target.dataset.widgetEnabled, e.target.checked);
      else if (e.target.id === "dkPerformanceMode") {
        S().performanceMode = e.target.checked;
        StorageManager.saveSettings(); shared()?.applyTheme?.();
      } else if (e.target.id === "dkWallpaperOn") toggleWallpaper(e.target.checked);
      else if (e.target.id === "dkTasksBackdrop") {
        S().tasksBackdrop = e.target.checked ? "on" : "off";
        StorageManager.saveSettings();
        WidgetsRenderer.applyClockAppearance(S());
        HomeGrid.onWidgetsChanged?.();
        refresh();
      }
      else if (current === "widgets") handleWidgetsChange(e);
    });
    panel.addEventListener("input", (e) => {
      if (e.target.dataset.slider || e.target.dataset.colour || current === "widgets") handleWidgetsInput(e);
    });
    panel.addEventListener("keydown", (e) => {
      const group = e.target.closest(".et-dk-chips");
      if (group && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
        const buttons = [...group.querySelectorAll("button:not([disabled])")];
        const at = buttons.indexOf(e.target);
        if (at < 0 || !buttons.length) return;
        e.preventDefault();
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1
          : (at + (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next].focus(); buttons[next].click();
        return;
      }
      if (current === "presets") handlePresetsKeydown(e);
    });
    panel.addEventListener("toggle", (e) => {
      const key = e.target?.dataset?.fold;
      if (!key) return;
      if (e.target.open) foldsOpen.add(key);
      else foldsOpen.delete(key);
      S().openFolds = [...foldsOpen];
      StorageManager.saveSettings();
    }, true);
  }

  function render({ scrollTop } = {}) {
    const spec = PANELS[current];
    const body = panelEl();
    if (!spec || !body) return;
    const focused = document.activeElement;
    const focusedChip = body.contains(focused) && focused.dataset.chip
      ? { name: focused.dataset.chip, value: focused.dataset.value } : null;

    shared()?.closeColorPopover?.();
    const scroller = settingsHost?.isConnected ? body.closest(".et-set-body") || body : body;
    const at = scrollTop ?? scroller.scrollTop;
    body.style.minHeight = `${body.offsetHeight}px`;
    let html;
    try {
      html = spec.html();
    } catch (err) {
      console.error(`Dock panel "${current}" failed to build:`, err);
      html = `<div class="et-dk-group"><p class="et-dk-empty">This page could not be drawn: ${escapeHtml(String(err && err.message) || "unknown error")}</p></div>`;
    }
    setSafeHTML(body, `<div class="st-container">${html}</div>`);
    const inspector = body.querySelector(".et-settings-widget-options");
    if (inspector) {
      const basics = [...inspector.children].filter((el) => !el.matches(".et-settings-section"));
      if (basics.length) {
        const section = document.createElement("section");
        section.className = "et-settings-section et-settings-widget-basics";
        section.dataset.column = "general";
        setSafeHTML(section, '<div class="et-settings-section-body"></div>');
        section.lastElementChild.append(...basics);
        inspector.prepend(section);
      }
      const sections = [...inspector.children];
      for (const name of ["general", "style", "placement"]) {
        const items = sections.filter((el) => (el.dataset.column || "general") === name);
        if (!items.length) continue;
        const column = document.createElement("div");
        column.className = "et-settings-widget-column";
        column.dataset.column = name;
        column.append(...items);
        inspector.append(column);
      }
    }
    shared()?.paintSwatches?.(body);
    CustomSelect.initAll?.(body);
    if (focusedChip) body.querySelector(`[data-chip="${CSS.escape(focusedChip.name)}"][data-value="${CSS.escape(focusedChip.value)}"]`)?.focus({ preventScroll: true });

    const city = $("dkWeatherCity");
    if (city) {
      WidgetsRenderer.attachCityPicker?.(city, { onPick: saveWeather });
      city.addEventListener("change", saveWeather);
      city.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.defaultPrevented) {
          e.preventDefault();
          saveWeather();
        }
      });
    }

    shared()?.SliderValueEditor?.wire(body);
    const mounts = [];
    if (current === "style") mounts.push(mountStyle());
    const engines = $("dkSearchEnginesHost");
    if (engines) mounts.push(shared()?.renderPageInto?.(engines, "search"));
    if (current === "wallpaper") mounts.push(shared()?.renderPageInto?.($("dkWallpaperHost"), "wallpaper"));
    const settle = () => {
      body.style.minHeight = "";
      scroller.scrollTop = Math.min(at, Math.max(0, scroller.scrollHeight - scroller.clientHeight));
    };
    settle();
    if (mounts.some(Boolean)) Promise.all(mounts).then(settle, settle);
  }

  function close() {
    shared()?.closeColorPopover?.();
    renaming = "";
  }

  let renderQueued = false;
  let afterRender = null;

  let renderRaf = 0;
  let renderTimer = 0;

  let pendingRun = null;
  const flushRender = () => {
    const run = pendingRun;
    pendingRun = null;
    if (renderQueued) run?.();
  };

  function scheduleRender(cb) {
    if (cb) afterRender = cb;
    if (renderQueued) return;
    renderQueued = true;

    const run = () => {
      if (!renderQueued) return;
      renderQueued = false;
      cancelAnimationFrame(renderRaf);
      clearTimeout(renderTimer);
      const cont = afterRender;
      afterRender = null;
      if (!current || !isOpen()) return;
      if (document.querySelector(".st-picker") || panelEl()?.querySelector('input[type="range"]:active') ||
        (panelEl()?.contains(document.activeElement) && document.activeElement?.matches('input[type="range"]'))) return;
      render();
      try {
        cont?.();
      } catch {}
    };

    pendingRun = run;
    renderRaf = requestAnimationFrame(run);
    renderTimer = setTimeout(run, 32);
  }

  function refresh() {
    scheduleRender();
  }

  function afterWidgetChange({ home = false } = {}) {
    StorageManager.saveSettings();
    WidgetsRenderer.applyWidgetVisibility();
    if (home) HomeRenderer.render();
    HomeGrid.onWidgetsChanged();
    refresh();
  }

  const LOOK_KEYS = [
    "widgets", "homeGrid", "homeAlign", "homeLayout", "use12h",
    "clockScale", "clockStyle", "clockFont", "clockColor", "clockFill", "clockGradient",
    "greetingScale", "greetingColor", "greetingFont", "weatherColor", "weatherFont",
    "metaColor", "tasksColor", "tasksFont", "homeTaskCount",
    "dayColor", "dateColor", "homeRotation", "widgetOpacity", "boardsBackground", "notesBackground", "notesBanner", "notesBannerColor", "tasksBackground", "searchBackground", "topbarBackground",
    "dateWithClock", "weatherWithDate", "weatherStyle", "tasksBackdrop",
    "clockShadow", "greetingShadow", "dateShadow", "weatherShadow", "tasksShadow",
    "clockShadowColor", "greetingShadowColor", "dateShadowColor", "weatherShadowColor", "tasksShadowColor",
    "greetingFill", "greetingGradient", "weatherFill", "weatherGradient", "dateFill", "dateGradient",
    "pinsColumns", "pinsPer", "hidePinnedOnHome", "searchEngine",
    "accentColor", "accent2", "accentGradient", "accentOverride", "appFont", "solidAmbient",
    "interfaceOpacity", "surfaceOpacity", "performanceMode",
  ];

  const homeSnapshot = () => {
    const s = S();
    const out = {};
    LOOK_KEYS.forEach((k) => {
      if (s[k] !== undefined) out[k] = JSON.parse(JSON.stringify(s[k]));
    });
    return out;
  };

  function restoreHome(snap) {
    if (!snap || typeof snap !== "object") return;
    const s = S();
    LOOK_KEYS.forEach((k) => {
      if (k in snap) s[k] = JSON.parse(JSON.stringify(snap[k]));
    });
    StorageManager.save();
    shared()?.applyTheme?.();
    WidgetsRenderer.applyClockAppearance(s);
    WidgetsRenderer.applyWidgetVisibility();
    WidgetsRenderer.updateClock(true);
    HomeRenderer.render();
    HomeGrid.apply();
    HomeGrid.onWidgetsChanged();
  }

  function splitFromClock(gridId, elId, change, splitting) {
    const was = $(elId)?.getBoundingClientRect();
    change();
    afterWidgetChange({ home: true });
    if (!splitting || !was?.width) return;
    if (S().homeLayout) {
      HomeGrid.setLayout(S().homeLayout, { silent: true });
      return;
    }
    HomeGrid.placeAt(gridId, was);
  }

  async function toggleWallpaper(on) {
    const s = S();
    const sh = shared();
    if (!sh) return;
    if (on) {
      const last = s.lastWallpaper;
      const pick = last && ["image", "video"].includes(last.type) && last.value ? last : { type: "image", value: sh.packagedWallpapers()[0]?.value };
      if (pick !== last) Object.assign(s, { wallpaperFit: "cover", wallpaperZoom: 100, wallpaperPosX: 50, wallpaperPosY: 50 });
      if (pick.value) await sh.applyWallpaper(pick.type, pick.value);
    } else {
      if (["image", "video"].includes(s.backgroundType)) s.lastWallpaper = { type: s.backgroundType, value: s.backgroundValue };
      await sh.applyWallpaper("solid", s.solidSeed || s.accentColor);
    }
    StorageManager.saveSettings();
    sh.refreshNav?.();
    render();
  }

  function setPinLayout(key, value) {
    const s = S();
    const before = document.getElementById("homePinned")?.getBoundingClientRect();
    if (key === "flow") s.pinsColumns = value === "column" ? 1 : 0;
    else if (key === "per") s.pinsPer = [2, 3].includes(Number(value)) ? Number(value) : 0;
    else if (key === "titles") s.pinTitles = value === "show" ? "show" : "hide";
    StorageManager.saveSettings();
    HomeRenderer.render();
    WidgetsRenderer.applyWidgetVisibility();
    HomeGrid.apply();
    HomeGrid.onWidgetsChanged?.();
    HomeGrid.keepTop?.("homePinned", before);
    refresh();
  }

  function setJoined(part, joined) {
    const s = S();
    if (part === "date") splitFromClock("homeDate", "clockDate", () => (s.dateWithClock = joined), !joined);
    else splitFromClock("homeWeather", "weatherWidget", () => (s.weatherWithDate = joined), !joined);
  }

  function setWidgetOn(id, on) {
    const w = widgetById(id);
    if (!w) return;
    const s = S();
    if (!s.widgets) s.widgets = {};
    w.set(s, on);
    shared()?.refreshNav?.();
    afterWidgetChange({ home: true });
  }

  function handleWidgetsClick(e) {
    const sliderReset = e.target.closest("[data-slider-reset]");
    if (sliderReset) {
      const input = sliderReset.closest(".st-slider-row")?.querySelector("input[type=range]");
      if (!input) return;
      input.value = sliderReset.dataset.sliderReset;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    if (e.target.closest(".cs-wrap, .et-select, input, select")) return;
    const widgetPreset = e.target.closest("[data-widget-gradient]");
    if (widgetPreset) {
      const part = widgetPreset.dataset.widgetGradient;
      const gradient = GRADIENTS[Number(widgetPreset.dataset.preset)];
      if (!["greeting", "weather", "date"].includes(part) || !gradient) return;
      S()[`${part}Fill`] = "gradient";
      S()[`${part}Gradient`] = { from: gradient.from, to: gradient.to, angle: 90 };
      StorageManager.saveSettings(); paintClock(); refresh(); scheduleRender();
      return;
    }
    const gradient = e.target.closest("[data-clock-gradient]");
    if (gradient) {
      const g = GRADIENTS[Number(gradient.dataset.clockGradient)];
      if (!g) return;
      S().clockFill = "gradient";
      S().clockGradient = { from: g.from, to: g.to, angle: 90 };
      StorageManager.saveSettings();
      paintClock();
      refresh();
      return;
    }
    const font = e.target.closest("[data-font]");
    if (font && ["clockFont", "greetingFont", "weatherFont", "tasksFont"].includes(font.dataset.font)) {
      S()[font.dataset.font] = clockFont(font.dataset.value).value;
      StorageManager.saveSettings();
      WidgetsRenderer.applyClockAppearance(S());
      refresh();
      return;
    }

    const page = e.target.closest("[data-widget-page]");
    if (page) {
      shared()?.goToPage?.(`widget:${page.dataset.widgetPage}`);
      return;
    }

    const chip = e.target.closest("[data-chip]");
    if (chip) {
      const name = chip.dataset.chip;
      const value = chip.dataset.value;
      const s = S();
      if (name.startsWith("align:")) {
        HomeGrid.setAlign(name.slice(6), value);
      } else if (name.startsWith("fill:")) {
        const part = name.slice(5);
        if (!["greeting", "weather", "date"].includes(part) || !["clock", "solid", "gradient"].includes(value)) return;
        if (value === "gradient" && !s[`${part}Gradient`]) {
          const color = s[`${part}Color`] || shared().presetColours(s, true)?.ink || DEFAULT_ACCENT;
          s[`${part}Gradient`] = shared().colourGradient(color);
        }
        s[`${part}Fill`] = value;
        fitShadows(s);
        StorageManager.saveSettings(); paintClock(); refresh();
      } else if (name.startsWith("shadow:")) {
        const part = name.slice(7);
        if (["clock", "greeting", "date", "weather", "tasks"].includes(part)) {
          s[`${part}Shadow`] = ["off", "soft", "strong", "inner", "engraved"].includes(value) ? value : "off";
          StorageManager.saveSettings();
          WidgetsRenderer.applyClockAppearance(s);
          refresh();
        }
      } else if (name === "weatherUnit") {
        s.weatherUnit = value === "f" ? "f" : "c";
        StorageManager.save();
        WidgetsRenderer.initWeather();
        refresh();
      } else if (name === "weatherStyle") {
        s.weatherStyle = value === "stacked" ? "stacked" : "inline";
        StorageManager.saveSettings();
        WidgetsRenderer.applyClockAppearance(s);
        WidgetsRenderer.initWeather();
        HomeGrid.onWidgetsChanged?.();
        refresh();
      } else if (name === "notesBanner") {
        s.notesBanner = value === "on" ? "on" : "off";
        StorageManager.saveSettings();
        shared()?.applyTheme?.();
        refresh();
      } else if (name === "pinTitles") {
        setPinLayout("titles", value);
      } else if (name === "pinTint") {
        s.pinTint = ["on", "off"].includes(value) ? value : "auto";
        StorageManager.saveSettings();
        shared()?.applyTheme?.();
        refresh();
      } else if (name.startsWith("barLabel:")) {
        const part = name.slice(9);
        s.topbarLabels = { left: "icons", center: "words", right: "icons", ...(s.topbarLabels || {}), [part]: value === "words" ? "words" : "icons" };
        StorageManager.saveSettings();
        WidgetsRenderer.applyWidgetVisibility();
        refresh();
      } else if (name.startsWith("tb:")) {
        const id = name.slice(3);
        if (value === "off") setWidgetOn(id, false);
        else {
          if (id !== "settings" && !widgetById(id)?.on(S())) setWidgetOn(id, true);
          if (PLACEABLE.includes(id)) WidgetsRenderer.placeOnBar(id, value === "bar");
        }
        refresh();
      } else if (name.startsWith("place:")) {
        WidgetsRenderer.placeOnBar(name.slice(6), value === "bar");
        refresh();
      } else if (name === "topbarStyle") {
        if (!s.surfaceOpacity || typeof s.surfaceOpacity !== "object") s.surfaceOpacity = {};
        s.surfaceOpacity.topbar = { glass: 45, solid: 100 }[value] || 0;
        StorageManager.saveSettings();
        shared()?.applyTheme?.();
        refresh();
      } else if (name === "settingsSide") {
        s.settingsSide = value === "left" ? "left" : "right";
        StorageManager.saveSettings();
        $("sidesheetOverlay")?.classList.toggle("is-left", s.settingsSide === "left");
        refresh();
      } else if (name === "taskCount") {
        s.homeTaskCount = [3, 5, 7].includes(Number(value)) ? Number(value) : 3;
        StorageManager.saveSettings();
        HomeRenderer.render();
        HomeGrid.onWidgetsChanged();
        refresh();
      } else if (name === "use12h") {
        s.use12h = value === "12";
        StorageManager.saveSettings();
        WidgetsRenderer.updateClock(true);
        refresh();
      } else if (name === "pinsFlow") {
        setPinLayout("flow", value);
      } else if (name === "pinsPer") {
        setPinLayout("per", value);
      } else if (name === "clockFill") {
        const wasGradient = s.clockFill === "gradient";
        s.clockFill = ["gradient", "accent"].includes(value) ? value : "solid";
        if (s.clockFill === "gradient" && !wasGradient)
          s.clockGradient = shared().colourGradient(s.clockColor || shared().presetColours(s, true)?.ink || shared().liveVar("--clock-color", shared().liveVar("--text", DEFAULT_ACCENT)));
        fitShadows(s);
        StorageManager.save();
        paintClock();
      } else if (name === "clockStyle") {
        s.clockStyle = value;
        StorageManager.save();
        paintClock();
        WidgetsRenderer.updateClock(true);
      }
      scheduleRender();
      return;
    }

    const swatch = e.target.closest("[data-swatch]");
    if (swatch) {
      writeControl(swatch.dataset.swatch, swatch.dataset.value);
      scheduleRender();
      return;
    }

    if (e.target.closest("#dkAddPin")) {
      close();
      HomeRenderer.showAddPinModal?.();
      return;
    }

    if (e.target.closest("[data-dock-arrange]")) {
      startArranging();
      return;
    }

    const reset = e.target.closest("[data-colour-reset]");
    if (reset) {
      const key = reset.dataset.colourReset;
      const spec = CONTROLS[key];
      if (spec?.auto) {
        S().wpShadowAuto = true;
        StorageManager.saveSettings();
        spec.paint();
        ToastSystem.info("Text shadow follows the wallpaper again");
      } else if (spec?.grad) {
        writeControl(key, spec.clearTo);
      } else if (spec?.multi) {
        spec.multi.forEach((k) => (S()[k] = ""));
        StorageManager.save();
        spec.paint();
      } else if (spec) {
        S()[key] = spec.clearTo ?? "";
        StorageManager.save();
        spec.paint();
      }
      scheduleRender();
      return;
    }

  }

  function saveWeather() {
    const s = S();
    const city = $("dkWeatherCity");
    if (city && city.value.trim() === (s.weatherCity || "")) return;
    if (city) s.weatherCity = city.value.trim();
    StorageManager.save();
    WidgetsRenderer.initWeather();
    refresh();
    ToastSystem.success("Weather saved");
  }

  function handleWidgetsChange(e) {
    const t = e.target;
    const s = S();
    if (!s.widgets) s.widgets = {};
    if (t.id.startsWith("dkFont-")) {
      const key = t.id.slice(7);
      if (!["clockFont", "greetingFont", "weatherFont", "tasksFont"].includes(key)) return;
      s[key] = clockFont(t.dataset?.value ?? t.value).value;
      StorageManager.saveSettings(); paintClock(); WidgetsRenderer.updateClock(true); refresh();
      return;
    }

    switch (t.id) {
      case "dkGreeting":
        s.widgets.greeting = t.checked;
        afterWidgetChange();
        return;
      case "dkDateInline":
        splitFromClock("homeDate", "clockDate", () => (s.dateWithClock = t.checked), !t.checked);
        return;
      case "dkWeatherInline":
        splitFromClock("homeWeather", "weatherWidget", () => (s.weatherWithDate = t.checked), !t.checked);
        return;
      case "dkSeconds":
        s.clockStyle = t.checked ? "seconds" : "classic";
        StorageManager.saveSettings();
        WidgetsRenderer.applyClockAppearance(s);
        WidgetsRenderer.updateClock(true);
        refresh();
        return;
      case "dkFollowClock":
        ["date", "weather", "greeting"].forEach((part) => (s[`${part}Fill`] = t.checked ? "clock" : "solid"));
        StorageManager.saveSettings();
        paintClock();
        refresh();
        return;
      case "dkDateOn":
        s.widgets.date = t.checked;
        afterWidgetChange({ home: true });
        return;
      case "dkWeatherOn":
        s.widgets.weather = t.checked;
        if (t.checked) WidgetsRenderer.initWeather();
        afterWidgetChange({ home: true });
        return;
      case "dkTimeFormat":
        s.use12h = (t.dataset?.value ?? t.value) === "12";
        StorageManager.saveSettings();
        WidgetsRenderer.updateClock(true);
        refresh();
        return;
      case "dkClockFont":
        s.clockFont = clockFont(t.dataset?.value ?? t.value).value;
        StorageManager.saveSettings();
        WidgetsRenderer.applyWidgetVisibility();
        WidgetsRenderer.updateClock(true);
        refresh();
        return;
      default:
        break;
    }
  }

  const paintClock = () => WidgetsRenderer.applyClockAppearance(S());

  const CONTROLS = {
    clockShadowColor: { save: "settings", paint: paintClock, clearTo: "#000000" },
    greetingShadowColor: { save: "settings", paint: paintClock, clearTo: "#000000" },
    dateShadowColor: { save: "settings", paint: paintClock, clearTo: "#000000" },
    weatherShadowColor: { save: "settings", paint: paintClock, clearTo: "#000000" },
    tasksShadowColor: { save: "settings", paint: paintClock, clearTo: "#000000" },
    clockScale: { save: "full", paint: paintClock },
    boardWidth: { save: "settings", paint: () => requestAnimationFrame(() => BoardRenderer.renderBoards()) },
    notesFontSize: { save: "settings", paint: () => NotesRenderer.applyFontSize?.() },
    "surface:boards": { save: "settings", surface: "boards", paint: () => shared()?.applyTheme?.() },
    "surface:notes": { save: "settings", surface: "notes", paint: () => shared()?.applyTheme?.() },
    "surface:search": { save: "settings", surface: "search", paint: () => shared()?.applyTheme?.() },
    "surface:pins": { save: "settings", surface: "pins", paint: () => shared()?.applyTheme?.() },
    "surface:widgets": { save: "settings", surface: "widgets", paint: () => shared()?.applyTheme?.() },
    "surface:topbar": { save: "settings", surface: "topbar", paint: () => shared()?.applyTheme?.() },
    "surface:panels": { save: "settings", surface: "panels", paint: () => shared()?.applyTheme?.() },
    boardsBackground: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    notesBackground: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    notesBannerColor: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    tasksBackground: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    searchBackground: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    topbarBackground: { save: "settings", paint: () => shared()?.applyTheme?.(), clearTo: "" },
    greetingScale: { save: "full", paint: paintClock },
    clockColor: { save: "full", paint: paintClock, clearTo: "" },
    dayColor: { save: "full", paint: paintClock, clearTo: "" },
    dateColor: { save: "full", paint: paintClock, clearTo: "" },
    greetingColor: { save: "full", paint: paintClock, clearTo: "" },
    weatherColor: { save: "full", paint: paintClock, clearTo: "" },
    tasksColor: { save: "full", paint: paintClock, clearTo: "" },
    clockGradFrom: { save: "full", paint: paintClock, grad: "from", clearTo: "#f472a6" },
    clockGradTo: { save: "full", paint: paintClock, grad: "to", clearTo: "#60a5fa" },
    clockGradAngle: { save: "full", paint: paintClock, grad: "angle" },
  };

  ["greeting", "weather", "date"].forEach(part => {
    [["From", "from", "#f472a6"], ["To", "to", "#60a5fa"], ["Angle", "angle", 90]].forEach(([suffix, grad, clearTo]) => {
      CONTROLS[`${part}Grad${suffix}`] = { save: "settings", paint: paintClock, part, grad, clearTo };
    });
  });

  function writeControl(key, value) {
    if (/^(position|rotation|widgetOpacity):/.test(key)) {
      const [kind, id, prop] = key.split(":");
      if (kind === "position") HomeGrid.setPlacement(id, prop, value / 100);
      else {
        const name = kind === "rotation" ? "homeRotation" : "widgetOpacity";
        if (!S()[name]) S()[name] = {};
        S()[name][id] = value;
        StorageManager.saveSettings();
        HomeGrid.apply();
      }
      return;
    }
    const spec = CONTROLS[key];
    if (!spec) return;
    const s = S();
    if (spec.surface) {
      if (!s.surfaceOpacity || typeof s.surfaceOpacity !== "object") s.surfaceOpacity = {};
      s.surfaceOpacity[spec.surface] = value;
    } else if (spec.multi) {
      spec.multi.forEach((k) => (s[k] = value));
    } else if (spec.grad) {
      const part = spec.part || "clock";
      const gradient = part === "clock" ? shared().clockGradient(s) : shared().widgetGradient(part, s);
      s[`${part}Gradient`] = { ...gradient, auto: false, [spec.grad]: value };
    } else {
      s[key] = value;
      if (key === "greetingScale") HomeGrid.setPlacement("greetingWidget", "s", 1);
    }
    if (spec.manual) s.wpShadowAuto = false;
    if (spec.save === "full") StorageManager.save();
    else StorageManager.saveSettings();
    spec.paint();
  }

  function handleWidgetsInput(e) {
    const t = e.target;
    if (t.id === "dkName") {
      S().displayName = t.value.trim();
      StorageManager.saveSettings();
      WidgetsRenderer.updateClock(true);
      return;
    }

    const slider = t.dataset?.slider;
    if (slider) {
      panelEl()
        ?.querySelectorAll(`[data-slider="${slider}"]`)
        .forEach((el) => {
          if (el !== t) el.value = t.value;
          const row = el.closest(".st-slider-row");
          const label = row?.querySelector("[data-slider-label]");
          if (label) label.textContent = `${t.value}${row.dataset.unit ?? "%"}`;
        });
      writeControl(slider, parseInt(t.value, 10));
      return;
    }

    const colour = t.dataset?.colour;
    if (colour) {
      panelEl()
        ?.querySelectorAll(`[data-colour="${colour}"]`)
        .forEach((el) => {
          if (el !== t) el.value = t.value;
        });
      writeControl(colour, t.value);
    }
  }

  async function handlePresetsClick(e) {
    const mod = await themeMod();
    if (!mod) return;
    const s = S();

    if (e.target.closest("#dkResetHome")) {
      const before = homeSnapshot();
      const base = StorageManager.defaults();
      const keep = new Set(["searchEngine", "appFont", "solidAmbient", "interfaceOpacity", "surfaceOpacity", "performanceMode"]);
      const fresh = {};
      LOOK_KEYS.forEach((k) => {
        if (!keep.has(k) && k in base) fresh[k] = base[k];
      });
      fresh.homeLayout = "centre";
      restoreHome(fresh);
      HomeGrid.setLayout("centre", { silent: true });
      refresh();
      ToastSystem.action("Home reset to default", "Undo", () => {
        restoreHome(before);
        refresh();
      }, "success", 8000);
      return;
    }

    if (e.target.closest("#dkImportApply")) {
      const val = ($("dkImportCode")?.value || "").trim();
      if (!val) {
        ToastSystem.info("Paste a look code first");
        return;
      }
      mod.importPresetString(val);
      shared()?.renderSideSheetContent?.();
      refresh();
      return;
    }
    if (e.target.closest("#dkImportFile")) {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = ".json";
      inp.onchange = () => {
        const file = inp.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
          mod.importPresetString(evt.target.result);
          shared()?.renderSideSheetContent?.();
          refresh();
        };
        reader.readAsText(file);
      };
      inp.click();
      return;
    }

    const layout = e.target.closest("[data-layout]");
    if (layout) {
      HomeGrid.setLayout(layout.dataset.layout);
      ToastSystem.success("Layout applied", 2400);
      return;
    }

    const card = e.target.closest("[data-preset]");
    if (card) {
      const dropped = mod.applyPreset(card.dataset.preset);
      shared()?.renderSideSheetContent?.();
      refresh();
      ToastSystem.success(
        "Theme applied",
        2600,
        dropped ? "Your wallpaper was switched off by this preset." : undefined,
      );
      return;
    }

    const apply = e.target.closest("[data-apply]");
    if (apply) {
      const p = customPresets().find((x) => x.id === apply.dataset.apply);
      if (p && mod.applyPresetData(p, { local: true })) {
        restoreHome(p.home);
        const live = S();
        if (["image", "video"].includes(live.backgroundType) && live.backgroundValue)
          shared()?.applyWallpaper?.(live.backgroundType, live.backgroundValue);
        shared()?.renderSideSheetContent?.();
        refresh();
        ToastSystem.success("Preset applied", 2400, escapeHtml(p.name || ""));
      }
      return;
    }

    const startRename = e.target.closest("[data-rename-start]");
    if (startRename) {
      renaming = startRename.dataset.renameStart;
      scheduleRender(() => {
        const input = $("dkRenameInput");
        input?.focus();
        input?.select();
      });
      return;
    }

    const okRename = e.target.closest("[data-rename-ok]");
    if (okRename) {
      commitRename(okRename.dataset.renameOk);
      return;
    }

    const overwrite = e.target.closest("[data-overwrite]");
    if (overwrite) {
      const id = overwrite.dataset.overwrite;
      const list = customPresets();
      const idx = list.findIndex((x) => x.id === id);
      if (idx < 0) return;
      list[idx] = {
        ...mod.generatePresetObject(),
        backgroundType: S().backgroundType || "solid",
        backgroundValue: String(S().backgroundValue || "").slice(0, 1000),
        home: homeSnapshot(),
        id,
        kind: "theme",
        name: list[idx].name,
        saved: Date.now(),
      };
      StorageManager.saveSettings();
      refresh();
      ToastSystem.success("Preset replaced", 2400);
      return;
    }

    const exportOne = e.target.closest("[data-export]");
    if (exportOne) {
      const p = customPresets().find((x) => x.id === exportOne.dataset.export);
      if (!p) return;
      const before = { ...mod.generatePresetObject() };
      mod.applyPresetData(p);
      await mod.exportPresetCode();
      mod.applyPresetData(before);
      shared()?.renderSideSheetContent?.();
      refresh();
      return;
    }

    const del = e.target.closest("[data-delete]");
    if (del) {
      const id = del.dataset.delete;
      const list = customPresets();
      const idx = list.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const [removed] = list.splice(idx, 1);
      StorageManager.saveSettings();
      refresh();
      ToastSystem.action(
        "Preset deleted",
        "Undo",
        () => {
          const back = customPresets();
          if (!back.some((x) => x.id === removed.id)) {
            back.splice(Math.min(idx, back.length), 0, removed);
            StorageManager.saveSettings();
            refresh();
          }
        },
        "success",
        6000,
      );
      return;
    }

    if (e.target.closest("#dkPresetSave")) {
      const input = $("dkPresetName");
      const name =
        (input?.value || "").trim() ||
        `Preset ${customPresets().length + 1}`;
      customPresets().unshift({
        ...mod.generatePresetObject(),
        backgroundType: S().backgroundType || "solid",
        backgroundValue: String(S().backgroundValue || "").slice(0, 1000),
        home: homeSnapshot(),
        id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
        kind: "theme",
        name: name.slice(0, 40),
        saved: Date.now(),
      });
      StorageManager.saveSettings();
      refresh();
      ToastSystem.success("Preset saved", 2400, escapeHtml(name));
      return;
    }

  }

  function commitRename(id) {
    const input = $("dkRenameInput");
    const p = customPresets().find((x) => x.id === id);
    if (p) {
      const next = (input?.value || "").trim().slice(0, 40);
      if (next) p.name = next;
      StorageManager.saveSettings();
    }
    renaming = "";
    scheduleRender();
  }

  function handlePresetsKeydown(e) {
    if (e.target.id !== "dkRenameInput") return;
    if (e.key === "Enter") {
      e.preventDefault();
      commitRename(e.target.dataset.rename);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      renaming = "";
      scheduleRender();
    }
  }

  function applyCollapsed() {
    const dock = $("controlDock");
    const btn = $("dockCollapseBtn");
    if (!dock) return;
    dock.classList.add("is-collapsed");
    const arranging = document.body.classList.contains("grid-arranging");
    const tidyBtn = $("dockTidyBtn");
    if (tidyBtn) tidyBtn.hidden = !arranging;
    if (btn && btn.dataset.state !== String(arranging)) {
      btn.dataset.state = String(arranging);
      btn.classList.add("has-label");
      btn.hidden = !arranging;
      btn.classList.toggle("is-active", arranging);
      btn.title = arranging ? "Done arranging (Enter)" : "Customize Home";
      btn.setAttribute("aria-label", btn.title);
      setSafeHTML(
        btn,
        arranging
          ? `${ICONS.tick}<span class="et-dock-btn-label">Done</span>`
          : `${ICONS.controls}<span class="et-dock-btn-label">Customize</span>`,
      );
    }
  }

  function startArranging() {
    shared()?.closeSideSheet?.();
    close();
    const s = S();
    document.body.classList.add("arrange-tips");
    paintArrangeHint();
    s.layoutLocked = false;
    StorageManager.saveSettings();
    HomeGrid.setEditing(true);
    applyCollapsed();
  }

  function tipsFolded() {
    try {
      return localStorage.getItem("et_arrange_tips") === "folded";
    } catch {
      return false;
    }
  }

  function paintArrangeHint() {
    const hint = $("arrangeHint");
    const toggle = $("arrangeHintToggle");
    if (!hint || !toggle) return;
    const folded = tipsFolded();
    hint.classList.toggle("is-folded", folded);
    toggle.textContent = folded ? "Tips" : "Hide tips";
    toggle.setAttribute("aria-expanded", String(!folded));
  }

  function stopArranging() {
    const s = S();
    s.layoutLocked = true;
    try {
      sessionStorage.removeItem("et-arranging");
    } catch {}
    StorageManager.saveSettings();
    HomeGrid.setEditing(false);
    applyCollapsed();
  }

  let bound = false;

  function init() {
    if (bound || !$("controlDock")) return;
    bound = true;

    applyCollapsed();

    $("arrangeHintToggle")?.addEventListener("click", () => {
      try {
        localStorage.setItem("et_arrange_tips", tipsFolded() ? "open" : "folded");
      } catch {}
      paintArrangeHint();
    });

    $("dockTidyBtn")?.addEventListener("click", () => {
      ToastSystem.info(HomeGrid.tidyLayout() ? "Layout tidied. Ctrl+Z to undo." : "Already tidy");
    });

    $("dockCollapseBtn")?.addEventListener("click", () => {
      if (document.body.classList.contains("grid-arranging")) stopArranging();
      else if (isOpen()) shared()?.closeSideSheet?.();
      else shared()?.openSideSheet?.("customize");
    });

    new MutationObserver(applyCollapsed).observe(document.body, {
      attributes: true,
      attributeFilter: ["class"],
    });

    document.addEventListener("et:theme-applied", () => {
      if (isOpen()) scheduleRender();
    });
  }

  function openWidget(id) {
    const w = widgetById(id);
    if (!w) return;
    shared()?.openSideSheet?.(w.body && w.on(S()) ? `widget:${w.id}` : "widgets");
  }

  function removeWidget(id) {
    const w = widgetById(id);
    if (!w) return;
    setWidgetOn(w.id, false);
    ToastSystem.action(
      `${w.label} removed`,
      "Undo",
      () => setWidgetOn(w.id, true),
      "success",
      6000,
    );
  }

  return {
    init,
    mountSettings,
    widgetPages,
    widgetIcon: (id) => widgetById(id)?.icon || "",
    open,
    close,
    refresh,
    applyCollapsed,
    startArranging,
    stopArranging,
    openWidget,
    removeWidget,
    setWidgetOn,
    setJoined,
    setPinLayout,
    widgetsHtml,
    presetsHtml,
    handleWidgetsClick,
    handleWidgetsChange,
    handleWidgetsInput,
    handlePresetsClick,
    handlePresetsKeydown
  };
})();
window.ControlDock = ControlDock;
