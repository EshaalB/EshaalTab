"use strict";

const WidgetsRenderer = (() => {
  let clockInterval = null;
  let lastClockKey = "";

  const WEATHER_TTL = 30 * 60 * 1000;
  const weatherCache = {
    read() {
      const c = StorageManager.getData().weatherCache;
      return c && typeof c === "object" ? c : null;
    },
    write(patch) {
      const d = StorageManager.getData();
      d.weatherCache = { ...(d.weatherCache || {}), ...patch };
      StorageManager.save();
    },

    coordsFor(city) {
      const c = weatherCache.read();
      return c && c.city === city && c.lat != null ? c : null;
    },
    readingFor(city, unit) {
      const c = weatherCache.coordsFor(city);
      return c && c.data && c.unit === unit ? c : null;
    },
    freshFor(city, unit) {
      const c = weatherCache.readingFor(city, unit);
      return c && Date.now() - (c.time || 0) < WEATHER_TTL ? c : null;
    },
  };

  function init() {
    initClock();
    initWeather();
    initFocusStats();
    initNavSearch();
    PomodoroMode.init();
    applyWidgetVisibility();
  }

  function initClock() {
    if (clockInterval) clockInterval();
    clockInterval = visibleInterval(updateClock, 1000);
  }
  const CLOCK_STYLES = ["classic", "seconds", "stacked", "hands"];
  const clockStyleOf = (s) =>
    CLOCK_STYLES.includes(s.clockStyle) ? s.clockStyle : "classic";

  const pad2 = (n) => String(n).padStart(2, "0");

  function analogClockHtml(now) {
    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    const hand = (deg, len, width, cls) =>
      `<line class="${cls}" x1="50" y1="50" x2="50" y2="${50 - len}" stroke-width="${width}" stroke-linecap="round" transform="rotate(${deg} 50 50)"/>`;
    const ticks = Array.from({ length: 12 }, (_, i) =>
      `<line class="clock-tick" x1="50" y1="7" x2="50" y2="${i % 3 ? 12 : 15}" stroke-width="${i % 3 ? 1.6 : 2.8}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`,
    ).join("");
    return `<svg class="clock-analog" viewBox="0 0 100 100" aria-hidden="true">
      <circle class="clock-face" cx="50" cy="50" r="46" fill="none" stroke-width="2.4"/>
      ${ticks}
      ${hand(hr * 30, 24, 5, "clock-hand clock-hand-hour")}
      ${hand(min * 6, 34, 3.2, "clock-hand clock-hand-min")}
      ${hand(sec * 6, 37, 1.4, "clock-hand clock-hand-sec")}
      <circle class="clock-pin" cx="50" cy="50" r="3.2"/>
    </svg>`;
  }

  function updateClock(force) {
    const dateEl = $("clockDate");
    const timeEl = $("clockTime");
    const greetingEl = $("clockGreeting");
    if (!dateEl || !timeEl) return;
    const now = new Date();

    const pref = StorageManager.getSettings().use12h;
    const hour12 = pref === true ? true : pref === false ? false : undefined;

    const nameVal = capitalName(StorageManager.getSettings().displayName);
    const style = clockStyleOf(StorageManager.getSettings());
    const ticks = style === "seconds" || style === "hands";
    const key = `${now.getHours()}:${now.getMinutes()}${ticks ? ":" + now.getSeconds() : ""}|${style}|${hour12}|${now.toDateString()}|${nameVal}`;
    if (!force && key === lastClockKey) return;
    lastClockKey = key;

    if (greetingEl) {
      const hrs = now.getHours();
      let greetingText = "Good morning";
      if (hrs >= 12 && hrs < 17) {
        greetingText = "Good afternoon";
      } else if (hrs >= 17 && hrs < 22) {
        greetingText = "Good evening";
      } else if (hrs >= 22 || hrs < 5) {
        greetingText = "Good night";
      }
      const name = capitalName(StorageManager.getSettings().displayName);

      const fullText = name ? `${greetingText}, ${name}.` : greetingText;
      greetingEl.textContent = fullText;
    }

    const dateParts = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    }).formatToParts(now);
    const dateText = dateParts.map((p) => p.value).join("");
    if (dateEl.textContent !== dateText) {
      setSafeHTML(dateEl, dateParts.map((p) =>
        `<span class="${p.type === "weekday" ? "clock-day" : "clock-date-part"}">${escapeHtml(p.value)}</span>`,
      ).join(""));
      requestAnimationFrame(fitClockSpacing);
    }

    const parts = new Intl.DateTimeFormat(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12,
    }).formatToParts(now);
    let main = "",
      period = "";
    for (const p of parts) {
      if (p.type === "dayPeriod") period = p.value;
      else main += p.value;
    }
    main = main.trim();
    const formattedMain = escapeHtml(main).replace(
      ":",
      '<span class="clock-colon" aria-hidden="true">:</span>',
    );
    if (style === "hands") {
      setSafeHTML(timeEl, analogClockHtml(now));
      timeEl.setAttribute("aria-label", main + (period ? ` ${period}` : ""));
      return;
    }
    timeEl.removeAttribute("aria-label");

    const ampm = period
      ? `<span class="clock-ampm">${escapeHtml(period)}</span>`
      : "";

    if (style === "stacked") {
      const [hh, mm] = main.split(":");
      setSafeHTML(
        timeEl,
        `<span class="clock-digits clock-stacked"><span>${escapeHtml(hh || "")}</span><span>${escapeHtml(mm || "")}</span></span>${ampm}`,
      );
      return;
    }

    if (style === "seconds") {
      const withSecs = `${main}:${pad2(now.getSeconds())}`;
      const formatted = escapeHtml(withSecs).replace(
        /:/g,
        '<span class="clock-colon" aria-hidden="true">:</span>',
      );
      setSafeHTML(timeEl, `<span class="clock-digits">${formatted}</span>${ampm}`);
      return;
    }

    setSafeHTML(timeEl, `<span class="clock-digits">${formattedMain}</span>${ampm}`);
  }

  function capitalName(raw) {
    const name = String(raw || "").trim();
    return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : "";
  }

  function initFocusStats() {
    const btn = $("pomoToggleBtn");
    if (!btn) return;
    const today = todayKey();
    const data = StorageManager.getData();
    const count = (data.focus && data.focus[today]) || 0;
    const countEl = $("pomoToggleCount");
    if (countEl) {
      const before = Number(countEl.textContent) || 0;
      countEl.textContent = count;
      if (count > before && before > 0) {
        countEl.classList.remove("et-pop");
        void countEl.offsetWidth;
        countEl.classList.add("et-pop");
      }
      countEl.style.display = count > 1 ? "flex" : "none";
    }
    btn.onclick = () => PomodoroMode.enter();
    initBarMenu();
  }

  const q$ = encodeURIComponent;
  const ENGINES = {
    default: {
      name: "Default (Browser)",
      group: "web",
      useSystemDefault: true,

      url: (q) => `https://www.google.com/search?q=${q$(q)}`,
    },
    google: {
      name: "Google",
      group: "web",
      home: "https://www.google.com",
      url: (q) => `https://www.google.com/search?q=${q$(q)}`,
    },
    duckduckgo: {
      name: "DuckDuckGo",
      group: "web",
      home: "https://duckduckgo.com",
      url: (q) => `https://duckduckgo.com/?q=${q$(q)}`,
    },
    yandex: {
      name: "Yandex",
      group: "web",
      home: "https://yandex.com",
      url: (q) => `https://yandex.com/search/?text=${q$(q)}`,
    },
    yahoo: {
      name: "Yahoo",
      group: "web",
      home: "https://search.yahoo.com",
      url: (q) => `https://search.yahoo.com/search?p=${q$(q)}`,
    },
    chatgpt: {
      name: "ChatGPT",
      group: "ai",
      ask: true,
      home: "https://chatgpt.com",
      url: (q) => `https://chatgpt.com/?q=${q$(q)}`,
    },
    claude: {
      name: "Claude",
      group: "ai",
      ask: true,
      home: "https://claude.ai",
      url: (q) => `https://claude.ai/new?q=${q$(q)}`,
    },
    gemini: {
      name: "Gemini",
      group: "ai",
      ask: true,
      home: "https://gemini.google.com",
      url: (q) => `https://gemini.google.com/app?q=${q$(q)}`,
    },
    perplexity: {
      name: "Perplexity",
      group: "ai",
      ask: true,
      home: "https://www.perplexity.ai",
      url: (q) => `https://www.perplexity.ai/search?q=${q$(q)}`,
    },
    research: {
      name: "Brave Research",
      group: "ai",
      ask: true,
      home: "https://search.brave.com",
      url: (q) =>
        `https://search.brave.com/ask?enable_research=true&q=${q$(q)}`,
    },
    youtube: {
      name: "YouTube",
      group: "sites",
      home: "https://www.youtube.com",
      url: (q) => `https://www.youtube.com/results?search_query=${q$(q)}`,
    },
    reddit: {
      name: "Reddit",
      group: "sites",
      home: "https://www.reddit.com",
      url: (q) => `https://www.reddit.com/search/?q=${q$(q)}`,
    },
    pinterest: {
      name: "Pinterest",
      group: "sites",
      home: "https://www.pinterest.com",
      url: (q) => `https://www.pinterest.com/search/pins/?q=${q$(q)}`,
    },
    quora: {
      name: "Quora",
      group: "sites",
      home: "https://www.quora.com",
      url: (q) => `https://www.quora.com/search?q=${q$(q)}`,
    },
  };

  const ENGINE_GROUPS = [
    ["web", "Search engines"],
    ["ai", "AI assistants"],
    ["sites", "Platforms"],
  ];

  const BROWSER_GLYPH =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/></svg>';

  function engineIcon(key, size = 18) {
    const eng = ENGINES[key] || ENGINES.default;
    if (!eng.home) {
      return `<span class="et-eng-ico is-browser" aria-hidden="true" style="--eng-size:${size}px">${BROWSER_GLYPH}</span>`;
    }
    return `<span class="et-eng-ico" aria-hidden="true" style="--eng-size:${size}px"><img class="et-eng-fav" ${faviconAttr(eng.home)} alt="" width="${size}" height="${size}" /><span class="et-eng-letter">${escapeHtml(eng.name.charAt(0))}</span></span>`;
  }

  const hintFor = (key) => {
    const e = ENGINES[key] || ENGINES.default;
    return e.ask ? "Ask or type a URL" : "Search or type a URL";
  };

  function searchWithDefaultEngine(query, newTab = false) {
    try {
      if (HAS_EXT && EXT.search && typeof EXT.search.query === "function") {
        EXT.search.query({
          text: query,
          disposition: newTab ? "NEW_TAB" : "CURRENT_TAB",
        });
        return true;
      }
      if (HAS_EXT && EXT.search && typeof EXT.search.search === "function") {
        EXT.search.search({
          query,
          disposition: newTab ? "NEW_TAB" : "CURRENT_TAB",
        });
        return true;
      }
    } catch {}
    return false;
  }

  function searchWeb(query, newTab = false) {
    const text = String(query || "").trim();
    if (!text) return;
    const eng = ENGINES[StorageManager.getSettings().searchEngine] || ENGINES.default;
    if (eng.useSystemDefault && searchWithDefaultEngine(text, newTab)) return;
    const url = eng.url(text);
    if (newTab) window.open(url, "_blank", "noopener");
    else window.location.assign(url);
  }

  const engineName = () =>
    (ENGINES[StorageManager.getSettings().searchEngine] || ENGINES.default).name;

  function initNavSearch() {
    const bar = $("navSearchBar");
    if (!bar) return;

    const settings = StorageManager.getSettings();
    const enabledList = settings.enabledEngines || Object.keys(ENGINES);
    const availableEngines = Object.entries(ENGINES).filter(([k]) =>
      enabledList.includes(k),
    );
    const renderEngines = availableEngines.length
      ? availableEngines
      : Object.entries(ENGINES);
    let currentEngineKey = ENGINES[settings.searchEngine]
      ? settings.searchEngine
      : "default";

    const current = () => ENGINES[currentEngineKey] || ENGINES.default;

    const optionsHtml =
      ENGINE_GROUPS.map(([group, label]) => {
        const rows = renderEngines.filter(([, eng]) => (eng.group || "web") === group);
        if (!rows.length) return "";
        return `
        <div class="nsb-eng-section" role="group" aria-label="${label}">
          ${rows
            .map(
              ([key, eng]) => `
          <div class="et-search-opt ${key === currentEngineKey ? "active" : ""}" data-engine="${key}" role="option" tabindex="-1" aria-selected="${key === currentEngineKey}" data-tooltip="${escapeHtml(eng.name)}">
            <span class="et-eng-slot" data-eng="${key}"></span>
            <span class="et-search-opt-name">${escapeHtml(eng.name)}</span>
          </div>`,
            )
            .join("")}
        </div>`;
      }).join("") +
      `<button type="button" class="nsb-eng-edit" data-act="edit-engines" tabindex="-1">Edit</button>`;

    setSafeHTML(
      bar,
      `
      <div class="et-search-pill" style="position:relative;">
        <button type="button" class="et-search-engine" id="nsbEngLogo" data-no-tooltip aria-haspopup="listbox" aria-expanded="false" aria-controls="nsbEngMenu" aria-label="Search engine: ${escapeHtml(current().name)}">
          <span class="et-search-engine-icon">${engineIcon(currentEngineKey, 18)}</span>
          <svg class="et-search-engine-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="nsb-eng-menu" id="nsbEngMenu" role="listbox" aria-label="Search engines">
          ${optionsHtml}
        </div>
        <input type="text" class="et-search-input" id="nsbInput" aria-label="Search or type a URL" placeholder="${hintFor(currentEngineKey)}" autocomplete="off" spellcheck="false" />
        <kbd class="et-search-kbd" aria-hidden="true">Ctrl K</kbd>
        <button class="et-search-submit" id="nsbSearchBtn" type="button" title="Search" aria-label="Search" tabindex="-1">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </button>
      </div>`,
    );
    wireFavicons(bar);

    const input = $("nsbInput");
    const searchBtn = $("nsbSearchBtn");
    const logoBtn = $("nsbEngLogo");
    const menu = $("nsbEngMenu");

    bar.onmousedown = (e) => {
      if (input && !e.target.closest("button, .nsb-eng-menu")) {
        e.preventDefault();
        input.focus();
      }
    };

    if (logoBtn && menu) {
      let closeTimeout = null;

      let held = false;

      const pill = logoBtn.closest(".et-search-pill") || bar;
      const options = () => [...menu.querySelectorAll(".et-search-opt")];

      const placeMenu = () => {
        const anchor = pill.getBoundingClientRect();
        const scale = anchor.height / (pill.offsetHeight || anchor.height) || 1;
        menu.style.maxHeight = "";
        const natural = menu.scrollHeight * scale;
        const gap = 12;
        const below = window.innerHeight - anchor.bottom - gap;
        const above = anchor.top - gap;
        const up = natural > below && above > below;
        menu.classList.toggle("is-up", up);
        const room = Math.max(120, up ? above : below);
        if (natural > room) menu.style.maxHeight = `${Math.floor(room / scale)}px`;
      };

      const openMenu = (hold = false) => {
        if (closeTimeout) clearTimeout(closeTimeout);

        if (!menu.__icons) {
          menu.__icons = true;
          menu.querySelectorAll(".et-eng-slot").forEach((slot) => {
            setSafeHTML(slot, engineIcon(slot.dataset.eng, 18));
          });
          wireFavicons(menu);
        }
        held = held || hold;
        menu.classList.add("open");
        placeMenu();
        if (pill) pill.classList.add("menu-open");
        logoBtn.setAttribute("aria-expanded", "true");
        logoBtn.classList.add("active");
      };

      const closeMenu = (immediate = false) => {
        if (closeTimeout) clearTimeout(closeTimeout);
        const resetState = () => {
          held = false;
          menu.classList.remove("open");
          if (pill) pill.classList.remove("menu-open");
          logoBtn.setAttribute("aria-expanded", "false");
          logoBtn.classList.remove("active");
        };
        if (immediate) {
          resetState();
        } else if (!held) {
          closeTimeout = setTimeout(resetState, 200);
        }
      };

      const focusOption = (index) => {
        const opts = options();
        if (!opts.length) return;
        const opt = opts[(index + opts.length) % opts.length];
        opt.focus({ preventScroll: true });
        opt.scrollIntoView({ block: "nearest" });
      };

      const openFromKeyboard = (where) => {
        openMenu(true);
        const opts = options();
        const active = opts.findIndex((o) => o.dataset.engine === currentEngineKey);
        focusOption(where === "last" ? opts.length - 1 : Math.max(active, 0));
      };

      const selectEngine = (engKey) => {
        if (!ENGINES[engKey]) return;
        currentEngineKey = engKey;
        settings.searchEngine = engKey;
        StorageManager.save();
        const iconHost = logoBtn.querySelector(".et-search-engine-icon");
        if (iconHost) {
          setSafeHTML(iconHost, engineIcon(engKey, 18));
          wireFavicons(iconHost);
        }
        logoBtn.setAttribute("aria-label", `Search engine: ${ENGINES[engKey].name}`);
        input.placeholder = hintFor(engKey);
        options().forEach((o) => {
          const on = o.dataset.engine === engKey;
          o.classList.toggle("active", on);
          o.setAttribute("aria-selected", String(on));
        });
        closeMenu(true);
        input.focus();
      };

      logoBtn.dataset.popoverTrigger = "search-engine";
      logoBtn.addEventListener("click", (e) => {
        const isOpen = menu.classList.contains("open");

        if (e.detail === 0) {
          if (isOpen) closeMenu(true);
          else openFromKeyboard();
          return;
        }
        if (isOpen && held) closeMenu(true);
        else openMenu(true);
      });

      logoBtn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          openFromKeyboard(e.key === "ArrowUp" ? "last" : "active");
        } else if (e.key === "Escape" && menu.classList.contains("open")) {
          e.preventDefault();
          e.stopPropagation();
          closeMenu(true);
        }
      });

      menu.addEventListener("click", (e) => {
        if (e.target.closest('[data-act="edit-engines"]')) {
          e.stopPropagation();
          closeMenu(true);
          SettingsRenderer.openSideSheet("search");
          return;
        }
        const opt = e.target.closest(".et-search-opt");
        if (!opt) return;
        e.stopPropagation();
        selectEngine(opt.dataset.engine);
      });

      const neighbour = (opts, from, key) => {
        const i = opts.indexOf(from);
        if (key === "ArrowLeft") return opts[i - 1] || null;
        if (key === "ArrowRight") return opts[i + 1] || null;
        const r0 = from.getBoundingClientRect();
        const cx = r0.left + r0.width / 2;
        const cy = r0.top + r0.height / 2;
        const down = key === "ArrowDown";
        let best = null;
        let bestScore = Infinity;
        for (const o of opts) {
          if (o === from) continue;
          const r = o.getBoundingClientRect();
          const dy = r.top + r.height / 2 - cy;
          if (down ? dy <= 4 : dy >= -4) continue;
          const score = Math.abs(dy) * 4 + Math.abs(r.left + r.width / 2 - cx);
          if (score < bestScore) {
            bestScore = score;
            best = o;
          }
        }
        return best;
      };

      menu.addEventListener("keydown", (e) => {
        const opts = options();
        const i = opts.indexOf(document.activeElement);
        const handled = () => {
          e.preventDefault();
          e.stopPropagation();
        };
        switch (e.key) {
          case "ArrowDown":
          case "ArrowUp":
          case "ArrowLeft":
          case "ArrowRight": {
            handled();
            if (i < 0) {
              focusOption(0);
              break;
            }
            const next = neighbour(opts, opts[i], e.key);
            if (next) {
              next.focus({ preventScroll: true });
              next.scrollIntoView({ block: "nearest" });
            }
            break;
          }
          case "Home":
            handled();
            focusOption(0);
            break;
          case "End":
            handled();
            focusOption(opts.length - 1);
            break;
          case "Enter":
          case " ":
            if (i >= 0) {
              handled();
              selectEngine(opts[i].dataset.engine);
            }
            break;
          case "Escape":
            handled();
            closeMenu(true);
            logoBtn.focus();
            break;
          case "Tab":
            closeMenu(true);
            break;
        }
      });

      PopoverRegistry.register("search-engine", () => menu, () =>
        closeMenu(true),
      );
    }

    const executeSearch = (event) => {
      const val = input ? input.value.trim() : "";
      if (!val) return;
      const newTab = !!(
        event?.ctrlKey ||
        event?.metaKey ||
        event?.shiftKey ||
        event?.button === 1
      );
      const isUrl =
        /^https?:\/\//i.test(val) ||
        /^localhost(:[0-9]+)?/i.test(val) ||
        /^[a-z0-9-]+(\.[a-z0-9-]+)+\/?.*/i.test(val);

      if (isUrl) {
        const targetUrl = /^https?:\/\//i.test(val) ? val : "https://" + val;
        if (newTab) window.open(targetUrl, "_blank", "noopener");
        else window.location.assign(targetUrl);
        input.value = "";
        return;
      }

      const eng = ENGINES[currentEngineKey] || ENGINES.default;
      if (eng.useSystemDefault && searchWithDefaultEngine(val, newTab)) {
        input.value = "";
        return;
      }
      const targetUrl = eng.url(val);
      if (newTab) window.open(targetUrl, "_blank", "noopener");
      else window.location.assign(targetUrl);
      input.value = "";
    };

    if (searchBtn) {
      searchBtn.addEventListener("mousedown", (e) => e.preventDefault());
      searchBtn.addEventListener("click", executeSearch);
    }

    if (input) {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") executeSearch(e);
      });
    }
  }

  function attachCityPicker(input, { onPick } = {}) {
    if (!input || input.__cityPicker) return;
    input.__cityPicker = true;

    const wrap = document.createElement("span");
    wrap.className = "et-city-wrap";
    input.replaceWith(wrap);
    wrap.appendChild(input);

    const listId = `${input.id || "city"}-places`;
    const list = document.createElement("div");
    list.id = listId;
    list.className = "et-city-list";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Matching places");
    list.hidden = true;
    wrap.appendChild(list);

    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", listId);
    input.autocomplete = "off";
    input.spellcheck = false;

    let results = [];
    let active = -1;
    let timer = null;
    let controller = null;
    const cache = new Map();

    const close = () => {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      active = -1;
    };

    const describe = (r) =>
      [r.admin1 && r.admin1 !== r.name ? r.admin1 : "", r.country]
        .filter(Boolean)
        .join(", ");

    const highlight = (i, scroll = false) => {
      active = i;
      list.querySelectorAll(".et-city-opt").forEach((el, n) => {
        const on = n === i;
        el.classList.toggle("is-active", on);
        el.setAttribute("aria-selected", String(on));
        if (on && scroll) el.scrollIntoView({ block: "nearest" });
      });
      if (i >= 0) input.setAttribute("aria-activedescendant", `${listId}-${i}`);
      else input.removeAttribute("aria-activedescendant");
    };

    const paint = () => {
      if (!results.length) {
        setSafeHTML(list, `<div class="et-city-empty">No matching places</div>`);
        list.hidden = false;
        input.setAttribute("aria-expanded", "false");
        return;
      }
      setSafeHTML(
        list,
        results
          .map(
            (r, i) => `
          <div class="et-city-opt" id="${listId}-${i}" role="option" aria-selected="false" data-i="${i}">
            <span class="et-city-name">${escapeHtml(r.name)}</span>
            <span class="et-city-meta">${escapeHtml(describe(r))}</span>
          </div>`,
          )
          .join(""),
      );
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      highlight(0);
    };

    const pick = (i) => {
      const r = results[i];
      if (!r) return;
      input.value = r.name;
      close();
      weatherCache.write({
        city: r.name,
        lat: r.latitude,
        lon: r.longitude,
        name: r.name,
        data: null,
        time: 0,
      });
      onPick?.({ city: r.name, place: r });
    };

    const searching = () => {
      setSafeHTML(list, `<div class="et-city-empty">Searching…</div>`);
      list.hidden = false;
    };

    const search = async (q) => {
      const key = q.toLowerCase();
      if (cache.has(key)) {
        results = cache.get(key);
        paint();
        return;
      }
      controller?.abort();
      controller = new AbortController();
      const lang = String(navigator.language || "en").slice(0, 2).toLowerCase();
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=${encodeURIComponent(lang)}&format=json`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`Geocoding ${res.status}`);
        const json = await res.json();

        if (input.value.trim() !== q || document.activeElement !== input) return;

        const seen = new Set();
        results = (Array.isArray(json.results) ? json.results : []).filter((r) => {
          const id = `${r.name}|${r.admin1 || ""}|${r.country || ""}`;
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });
        cache.set(key, results);
        paint();
      } catch (e) {
        if (e?.name !== "AbortError") close();
      }
    };

    input.addEventListener("input", () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length >= 2 && !DataConsent.has("locationInfo")) {
        DataConsent.ask("locationInfo").then((ok) => ok && input.dispatchEvent(new Event("input")));
        return;
      }
      if (q.length < 2) {
        controller?.abort();
        results = [];
        close();
        return;
      }
      const key = q.toLowerCase();
      const narrowed = results.filter((r) => r.name.toLowerCase().startsWith(key));
      if (cache.has(key)) return search(q);
      if (narrowed.length) {
        results = narrowed;
        paint();
      } else searching();
      timer = setTimeout(() => search(q), 120);
    });

    input.addEventListener("keydown", (e) => {
      if (list.hidden || !results.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        highlight((active + step + results.length) % results.length, true);
      } else if (e.key === "Enter" && active >= 0) {
        e.preventDefault();
        e.stopPropagation();
        pick(active);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    });

    list.addEventListener("mousedown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => {
      const opt = e.target.closest(".et-city-opt");
      if (opt) pick(Number(opt.dataset.i));
    });
    list.addEventListener("pointermove", (e) => {
      const opt = e.target.closest(".et-city-opt");
      if (opt && Number(opt.dataset.i) !== active) highlight(Number(opt.dataset.i));
    });
    input.addEventListener("blur", () => setTimeout(close, 120));
  }

  function initWeather() {
    const weatherEl = $("weatherWidget");
    if (!weatherEl) return;

    weatherEl.tabIndex = 0;
    weatherEl.onkeydown = (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      changeCity();
    };
    weatherEl.onclick = null;
    weatherEl.classList.remove("is-actionable");
    weatherEl.removeAttribute("role");
    const settings = StorageManager.getSettings();
    if (!settings.weatherCity) {
      setSafeHTML(weatherEl, `${weatherIcon(0, true).svg} <span class="et-weather-empty">Add your city</span>`);
      weatherEl.setAttribute("role", "button");
      weatherEl.classList.add("is-actionable");
      weatherEl.onclick = changeCity;
      return;
    }
    if (!DataConsent.has("locationInfo")) {
      setSafeHTML(weatherEl, `${weatherIcon(0, true).svg} <span class="et-weather-empty">Allow weather for ${escapeHtml(settings.weatherCity)}</span>`);
      weatherEl.setAttribute("role", "button");
      weatherEl.classList.add("is-actionable");
      weatherEl.onclick = () => DataConsent.ask("locationInfo").then((ok) => ok && initWeather());
      return;
    }
    const unit = settings.weatherUnit === "f" ? "f" : "c";
    const fresh = weatherCache.freshFor(settings.weatherCity, unit);
    if (fresh) {
      renderWeatherData(fresh.data, fresh.name || settings.weatherCity);
      return;
    }
    fetchWeather(settings.weatherCity, unit);
  }

  function changeCity() {
    {
      const s = StorageManager.getSettings();
      showCustomModal(
        "Weather location",
        `
        <div class="dialog-field">
          <label class="dialog-label" for="dlgCity">City</label>
          <input type="text" id="dlgCity" class="dialog-input" value="${escapeHtml(s.weatherCity || "")}" placeholder="Start typing a city" />
        </div>`,
        () => {
          const input = $("dlgCity");
          const val = (input?.value || "").trim();
          if (!val) {
            markInvalid(input, true);
            input?.focus();
            return false;
          }
          s.weatherCity = val;
          s.widgets.weather = true;
          StorageManager.save();
          initWeather();
          applyWidgetVisibility();
          ToastSystem.success(`Weather set to ${val}`);
          return true;
        },
        "Use city",
      );
      const input = $("dlgCity");

      attachCityPicker(input, { onPick: () => $("modalOkBtn")?.click() });
      input?.focus();
      input?.select();
    }
  }


  async function fetchWeather(city, unit) {
    const weatherEl = $("weatherWidget");
    if (!weatherEl) return;
    const cleanCity = String(city || "").trim();
    if (!DataConsent.has("locationInfo")) return;
    if (!cleanCity) {
      setSafeHTML(
        weatherEl,
        `${weatherIcon(0, true).svg} <span class="et-weather-empty">Add your city</span>`,
      );
      return;
    }
    try {
      let coords = weatherCache.coordsFor(cleanCity);
      if (!coords) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=en&format=json`,
        );
        if (!geoRes.ok) throw new Error(`Geocoding ${geoRes.status}`);
        const geoData = await geoRes.json();
        if (!geoData.results || !geoData.results.length) {
          setSafeHTML(
            weatherEl,
            `${weatherIcon(0, true).svg} <span>City Not Found</span>`,
          );
          return;
        }
        const { latitude, longitude, name } = geoData.results[0];

        coords = {
          city: cleanCity,
          lat: latitude,
          lon: longitude,
          name,
          data: null,
          time: 0,
        };
        weatherCache.write(coords);
      }

      const unitParam = unit === "f" ? "&temperature_unit=fahrenheit" : "";
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current_weather=true${unitParam}`,
      );
      if (!weatherRes.ok) throw new Error(`Weather ${weatherRes.status}`);
      const weatherData = await weatherRes.json();
      if (!weatherData?.current_weather) throw new Error("Weather reply had no reading");
      weatherCache.write({ data: weatherData, unit, time: Date.now() });
      renderWeatherData(weatherData, coords.name || city);
    } catch (e) {
      const stale = weatherCache.readingFor(city, unit);
      if (stale) renderWeatherData(stale.data, stale.name || city);
      else
        setSafeHTML(
          weatherEl,
          `${weatherIcon(0, true).svg} <span>Offline</span>`,
        );
    }
  }

  const WX_CLOUD = (fill = "#F4F7FB", stroke = "#94A3B8", dy = 0) =>
    `<path transform="translate(0 ${dy})" d="M7.2 19h10a4.3 4.3 0 0 0 .6-8.56A6 6 0 0 0 6.5 9.2 4.9 4.9 0 0 0 7.2 19z" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>`;
  const WX_SUN = `<circle cx="12" cy="12" r="4.6" fill="#FFC53D"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M5.4 18.6 7 17M17 7l1.6-1.6" stroke="#FFB020" stroke-width="2" stroke-linecap="round"/>`;
  const WX_MOON = `<path d="M15.6 3.3a8.6 8.6 0 1 0 5.2 13.7A7.1 7.1 0 0 1 15.6 3.3z" fill="#FFD66B" stroke="#E8B53A" stroke-width="0.8"/>`;
  const WX_SMALL_SUN = `<circle cx="8.6" cy="8.2" r="3.7" fill="#FFC53D"/><path d="M8.6 1.9v1.5M2.3 8.2h1.5M4.1 3.7l1.1 1.1M13.1 3.7 12 4.8" stroke="#FFB020" stroke-width="1.7" stroke-linecap="round"/>`;
  const WX_SMALL_MOON = `<path d="M10.8 2.6a5.6 5.6 0 1 0 3.3 9.1 4.6 4.6 0 0 1-3.3-9.1z" fill="#FFD66B" stroke="#E8B53A" stroke-width="0.7"/>`;

  function weatherIcon(code, isDay = true) {
    const c = Number(code) || 0;
    let label = "Clear";
    let body;
    if (c === 0) {
      body = isDay ? WX_SUN : WX_MOON;
    } else if (c === 1 || c === 2) {
      label = c === 1 ? "Mostly clear" : "Partly cloudy";
      body = (isDay ? WX_SMALL_SUN : WX_SMALL_MOON) + `<g transform="translate(2.2 1.6) scale(0.92)">${WX_CLOUD()}</g>`;
    } else if (c === 3) {
      label = "Overcast";
      body = `<g transform="translate(-2 -3.2) scale(0.9)">${WX_CLOUD("#CBD5E1", "#94A3B8")}</g>` + WX_CLOUD();
    } else if (c === 45 || c === 48) {
      label = "Fog";
      body = WX_CLOUD("#F4F7FB", "#94A3B8", -3) + `<path d="M4.5 19.5h11M8.5 22.5h11" stroke="#94A3B8" stroke-width="1.9" stroke-linecap="round"/>`;
    } else if (c >= 51 && c <= 57) {
      label = "Drizzle";
      body = WX_CLOUD("#F4F7FB", "#94A3B8", -3) + `<path d="M9 18.8l-.7 2M13 18.8l-.7 2M17 18.8l-.7 2" stroke="#4FB3F6" stroke-width="1.8" stroke-linecap="round"/>`;
    } else if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) {
      label = c >= 80 ? "Rain showers" : "Rain";
      body = WX_CLOUD("#E2E8F0", "#8492A6", -3) + `<path d="M8.6 18.6l-1.2 3.4M12.6 18.6l-1.2 3.4M16.6 18.6l-1.2 3.4" stroke="#2F9BF0" stroke-width="2.1" stroke-linecap="round"/>`;
    } else if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
      label = "Snow";
      body = WX_CLOUD("#F8FAFC", "#94A3B8", -3) + `<g fill="#7CC4F5" stroke="#4E9FD6" stroke-width="0.5"><circle cx="8.4" cy="20" r="1.4"/><circle cx="12.4" cy="22.2" r="1.4"/><circle cx="16.4" cy="20" r="1.4"/></g>`;
    } else if (c >= 95) {
      label = "Thunderstorm";
      body = WX_CLOUD("#B7C2D0", "#6B7A8F", -3) + `<path d="M12.9 14.3 9.8 19h2.7l-1.5 4.5 4.6-6.2h-2.8l1.7-3z" fill="#FFC53D" stroke="#D99A00" stroke-width="0.6" stroke-linejoin="round"/>`;
    } else {
      label = "Cloudy";
      body = WX_CLOUD();
    }
    return {
      label,
      svg: `<svg class="et-wx" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`,
    };
  }

  function renderWeatherData(weatherData, name) {
    const weatherEl = $("weatherWidget");
    if (!weatherEl || !weatherData.current_weather) return;
    const current = weatherData.current_weather;
    const settings = StorageManager.getSettings();
    const unitSymbol = settings.weatherUnit === "f" ? "°F" : "°C";
    const temp = Math.round(current.temperature);
    const { svg, label } = weatherIcon(current.weathercode, current.is_day !== 0);

    weatherEl.title = `${label} in ${name}. Right-click to change city`;
    weatherEl.setAttribute(
      "aria-label",
      `${label}, ${temp}${unitSymbol} in ${name}. Press Enter to change city`,
    );
    const stacked = settings.weatherStyle === "stacked";
    const city = String(name || "").split(",")[0].trim();
    setSafeHTML(weatherEl, `${svg}<span>${temp}${stacked ? "°" : unitSymbol}</span>${stacked && city ? `<span class="et-wx-city">${escapeHtml(city)}</span>` : ""}`);
  }

  const BAR_ITEMS = [
    {
      id: "library",
      btn: "sessionsBtn",
      label: "Library",
      on: (w) => w.library !== false,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 4v5"/></svg>',
      open: () => SessionsRenderer.open(),
    },
    {
      id: "focusTimer",
      btn: "pomoToggleBtn",
      label: "Focus timer",
      on: (w) => w.focusTimer !== false,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/></svg>',
      open: () => PomodoroMode.enter(),
    },
    {
      id: "workspace",
      btn: "workspaceBtn",
      label: "Google apps",
      on: (w) => w.workspace !== false,
      icon: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5h3v3H5zM10.500 5h3v3h-3zM16 5h3v3h-3zM5 10.500h3v3H5zM10.500 10.500h3v3h-3zM16 10.500h3v3h-3zM5 16h3v3H5zM10.500 16h3v3h-3zM16 16h3v3h-3z"/></svg>',
      open: () => WorkspaceWidget.open(),
    },
    {
      id: "gmail",
      btn: "gmailShortcut",
      label: "Gmail",
      on: (w) => w.gmail !== false,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
      open: () => $("gmailShortcut")?.click(),
    },
    {
      id: "palette",
      btn: "searchSideBtn",
      label: "Quick search",
      on: (w) => w.palette === true,
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
      open: () => $("searchSideBtn")?.click(),
    },
  ];

  const BAR_IDS = [...BAR_ITEMS.map((it) => it.id), "settings"];

  function onBar(id, s = StorageManager.getSettings()) {
    return s.topbarItems === "bar" || (s.topbarPinned || []).includes(id);
  }

  function placeOnBar(id, out) {
    const s = StorageManager.getSettings();
    const next = new Set(BAR_IDS.filter((x) => onBar(x, s)));
    (id === "all" ? BAR_IDS : [id]).forEach((x) => (out ? next.add(x) : next.delete(x)));
    s.topbarItems = "menu";
    s.topbarPinned = BAR_IDS.filter((x) => next.has(x));
    StorageManager.saveSettings();
    applyWidgetVisibility();
  }

  function initBarMenu() {
    const btn = $("barMenuBtn");
    btn?.addEventListener("click", (e) => {
      e.stopPropagation();
      PopoverRegistry.closeAll();
      const menu = document.querySelector(".board-menu.is-shown");
      if (menu?.getAttribute("aria-label") === "Shortcuts" && menu.style.display === "block") {
        ContextMenu.hide(true);
        return;
      }
      const w = StorageManager.getSettings().widgets || {};
      const r = btn.getBoundingClientRect();
      ContextMenu.openList(
        r.right,
        r.bottom + 8,
        [
          ...BAR_ITEMS.filter((it) => it.on(w) && !onBar(it.id)).map((it) => ({ label: it.label, icon: it.icon, onClick: it.open })),
          { separator: true },
          {
            label: "Edit shortcuts",
            icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
            onClick: () => {
              SettingsRenderer.openSideSheet("topbar");
            },
          },
          !onBar("settings") && {
            label: "Settings",
            icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 17H5M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>',
            onClick: () => SettingsRenderer.openSideSheet(null),
          },
        ].filter(Boolean),
        { alignEnd: true, label: "Shortcuts" },
      );
    });
  }

  const BAR_WORDS = { sessionsBtn: "Library", pomoToggleBtn: "Focus", gmailShortcut: "Gmail", workspaceBtn: "Apps", searchSideBtn: "Search", topSettingsBtn: "Settings", barMenuBtn: "More" };
  const TAB_ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    boards: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
    notes: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.4z"/><path d="M13 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  };

  function applyBarLabels(s) {
    const l = s.topbarLabels || {};
    document.body.classList.toggle("bar-left-words", l.left === "words");
    document.body.classList.toggle("bar-center-icons", l.center === "icons");
    document.body.classList.toggle("bar-right-words", l.right === "words");
    Object.entries(BAR_WORDS).forEach(([id, word]) => {
      const btn = $(id);
      if (!btn || btn.querySelector(".et-bar-word")) return;
      const span = document.createElement("span");
      span.className = "et-bar-word";
      span.textContent = word;
      btn.append(span);
    });
    document.querySelectorAll(".et-main-tab[data-tab]").forEach((tab) => {
      if (tab.querySelector(".et-tab-word")) return;
      const word = document.createElement("span");
      word.className = "et-tab-word";
      word.textContent = tab.textContent.trim();
      const icon = document.createElement("span");
      icon.className = "et-tab-icon";
      icon.setAttribute("aria-hidden", "true");
      setSafeHTML(icon, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TAB_ICONS[tab.dataset.tab] || ""}</svg>`);
      tab.replaceChildren(icon, word);
      tab.title = word.textContent;
    });
  }

  function applyWidgetVisibility() {
    const s = StorageManager.getSettings();
    const w = s.widgets || {};
    const clock = $("clockWidget");
    const cornerLeft = $("homeCornerLeft");
    const weatherHost = $("homeWeather");
    const search = $("navSearchBar");
    const weather = $("weatherWidget");
    const pinned = $("homePinned");
    const workspace = $("workspaceBtn");

    if (clock) clock.style.display = w.clock !== false ? "" : "none";
    const greetingEl = $("clockGreeting");
    if (greetingEl) greetingEl.style.display = w.greeting === false ? "none" : "";
    if ($("greetingWidget")) $("greetingWidget").style.display = w.greeting === false ? "none" : "";
    if (search) search.style.display = w.navSearch !== false ? "" : "none";
    if (weather) weather.style.display = w.weather ? "" : "none";

    const dateInline = s.dateWithClock !== false && w.clock !== false;
    const dateEl = $("clockDate");
    const dateHost = $("homeDate");
    if (dateEl && cornerLeft && dateHost) {
      const target = dateInline ? cornerLeft : dateHost;
      if (dateEl.parentElement !== target) target.appendChild(dateEl);
    }
    if (dateEl) dateEl.style.display = w.date === true ? "" : "none";
    if (cornerLeft) cornerLeft.classList.toggle("is-off", !(w.date === true && dateInline));
    if (dateHost) dateHost.style.display = w.date === true && !dateInline ? "" : "none";
    const inline = s.weatherWithDate !== false && w.clock !== false && (dateInline || w.date !== true);
    const withDetachedDate = s.weatherWithDate !== false && w.date === true && !dateInline;
    const meta = $("clockMeta");
    let cornerRight = $("homeCornerRight");
    if (!cornerRight && meta) {
      cornerRight = document.createElement("span");
      cornerRight.className = "et-home-corner et-home-corner-right";
      cornerRight.id = "homeCornerRight";
      meta.appendChild(cornerRight);
    }
    if (weather && cornerRight && weatherHost) {
      const target = inline ? cornerRight : withDetachedDate ? dateHost : weatherHost;
      if (weather.parentElement !== target) target.appendChild(weather);
    }
    if (cornerRight) cornerRight.classList.toggle("is-off", !(inline && w.weather));
    if (weatherHost) weatherHost.style.display = w.weather && !inline && !withDetachedDate ? "" : "none";
    if (workspace)
      workspace.style.display = w.workspace !== false ? "" : "none";
    [
      ["sessionsBtn", "library"],
      ["gmailShortcut", "gmail"],
      ["pomoToggleBtn", "focusTimer"],
      ["searchSideBtn", "palette"],
    ].forEach(([id, key]) => {
      const btn = $(id);
      const shown = key === "palette" ? w.palette === true : w[key] !== false;
      if (btn) btn.style.display = shown ? "" : "none";
    });
    const menuOn = BAR_ITEMS.some((it) => it.on(w) && !onBar(it.id, s));
    document.body.classList.toggle("topbar-menu", menuOn);
    BAR_ITEMS.forEach((it) => $(it.btn)?.classList.toggle("is-in-menu", !onBar(it.id, s)));
    $("topSettingsBtn")?.classList.toggle("is-in-menu", menuOn && !onBar("settings", s));
    applyBarLabels(s);
    const dockEmpty = !!s.hidePinnedOnHome && w.pinnedBoards !== true;
    if (pinned) pinned.style.display = dockEmpty ? "none" : pinned.dataset.display || "flex";
    document.body.classList.toggle("hide-pinned-home", dockEmpty);
    document.body.classList.add("clock-pos-center");

    applyClockAppearance(s);

    if (typeof HomeGrid !== "undefined") HomeGrid.apply();

    updateClock(true);
  }

  function applyClockAppearance(s) {
    const root = document.documentElement.style;
    const face = clockFont(s.clockFont);
    root.setProperty("--clock-font", face.stack);
    root.setProperty("--clock-weight", String(face.weight));
    root.setProperty("--clock-tracking", face.spacing);
    ["clock", "greeting", "date", "weather", "tasks"].forEach((part) => {
      const stored = s[`${part}Shadow`];
      const v = stored === "auto" ? "soft" : ["off", "soft", "strong", "inner", "engraved"].includes(stored) ? stored : "off";
      const color = /^#[0-9a-f]{6}$/i.test(s[`${part}ShadowColor`] || "") ? s[`${part}ShadowColor`] : "#000000";
      const { r, g, b } = Contrast.toRgb(color);
      const rgb = `${r}, ${g}, ${b}`;
      const shadow = v === "off" ? "none"
        : v === "soft" ? `drop-shadow(0 0 18px rgba(${rgb}, 0.32))`
        : v === "strong" ? `drop-shadow(0 2px 2px rgba(${rgb}, 0.5)) drop-shadow(0 8px 18px rgba(${rgb}, 0.4))`
        : "none";
      root.setProperty(`--${part}-inner-rgb`, rgb);
      root.setProperty(`--${part}-shadow`, shadow);
      ["off", "soft", "strong", "inner", "engraved"].forEach((k) =>
        document.body.classList.toggle(`shadow-${part}-${k}`, v === k),
      );
    });
    document.body.classList.toggle("clock-solid", s.clockFill !== "gradient");
    [
      ["greetingFont", "--greeting-font", "has-greeting-font"],
      ["weatherFont", "--weather-font", "has-weather-font"],
      ["tasksFont", "--tasks-font", "has-tasks-font"],
    ].forEach(([key, prop, cls]) => {
      root.setProperty(prop, clockFont(s[key]).stack);
      document.body.classList.add(cls);
    });

    document.body.classList.toggle("weather-style-stacked", s.weatherStyle === "stacked");
    document.body.classList.toggle("tasks-bare", s.tasksBackdrop !== "on");
    const presetInk = window.SettingsShared?.presetColours?.(s, true)?.ink || "";
    const ground = window.SettingsShared?.inkGround?.(s);
    const guard = (c) => window.SettingsShared?.guardInk?.(c, 45, s, ground) || c;
    const accentText = () => {
      const inline = document.documentElement.style;
      const v = (inline.getPropertyValue("--accent-wp") || inline.getPropertyValue("--accent-ink") || inline.getPropertyValue("--accent-color")).trim();
      return /^#[0-9a-f]{6}$/i.test(v) ? guard(v) : presetInk;
    };
    const custom = s.clockFill === "accent"
      ? accentText()
      : /^#[0-9a-f]{6}$/i.test(s.clockColor || "")
        ? s.clockColor
        : presetInk;
    if (custom) root.setProperty("--clock-color", custom);
    else root.removeProperty("--clock-color");

    const grad = window.SettingsShared?.clockGradient?.(s) || s.clockGradient;
    const hex = (v) => /^#[0-9a-f]{6}$/i.test(v || "");
    const gradOn =
      s.clockFill === "gradient" && grad && hex(grad.from) && hex(grad.to);
    if (gradOn) {
      root.setProperty(
        "--clock-gradient",
        `linear-gradient(${Number.isFinite(Number(grad.angle)) ? Number(grad.angle) : 90}deg, ${grad.from}, ${grad.to})`,
      );
    } else {
      root.removeProperty("--clock-gradient");
    }
    document.body.classList.toggle("clock-gradient", !!gradOn);

    const style = CLOCK_STYLES.includes(s.clockStyle) ? s.clockStyle : "classic";
    CLOCK_STYLES.forEach((v) =>
      document.body.classList.toggle(`clock-style-${v}`, v === style),
    );

    const scale = Number.isFinite(s.clockScale)
      ? Math.min(130, Math.max(60, s.clockScale))
      : 100;
    root.setProperty("--clock-scale", String(scale / 100));
    const pct = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 100) / 100;
    root.setProperty("--greeting-scale", String(pct(s.greetingScale, 28, 450)));
    root.setProperty("--meta-scale", "1");
    root.setProperty("--weather-scale", "1");

    [
      ["greetingColor", "--greeting-color", "has-greeting-color"],
      ["clockColor", "--meta-color", "has-meta-color"],
      ["dayColor", "--day-color", "has-day-color"],
      ["dateColor", "--date-color", "has-date-color"],
      ["weatherColor", "--weather-color", "has-weather-color"],
      ["tasksColor", "--tasks-color", "has-tasks-color"],
    ].forEach(([key, prop, cls]) => {
      const part = { greetingColor: "greeting", weatherColor: "weather" }[key];
      const followsClock = part && (window.SettingsShared?.widgetFill(part, s) || "solid") === "clock";
      const val = followsClock ? custom
        : key === "clockColor" && s.clockFill === "accent" ? custom
        : /^#[0-9a-f]{6}$/i.test(s[key] || "") ? s[key]
        : key === "tasksColor" ? ""
        : ["greetingColor", "clockColor", "weatherColor"].includes(key) ? presetInk : "";
      if (val) root.setProperty(prop, val);
      else root.removeProperty(prop);
      document.body.classList.toggle(cls, !!val);
    });

    ["greeting", "weather", "date"].forEach((part) => {
      const fill = window.SettingsShared?.widgetFill(part, s) || "solid";
      const follows = fill === "clock";
      const gradient = window.SettingsShared?.widgetGradient(part, s);
      const useGradient = (fill === "gradient" || (follows && gradOn)) && gradient && hex(gradient.from) && hex(gradient.to);
      const color = follows ? custom : hex(s[`${part}Color`]) ? s[`${part}Color`] : part === "date" ? custom : presetInk;
      if (color) root.setProperty(`--${part}-color`, color);
      else root.removeProperty(`--${part}-color`);
      if (useGradient) root.setProperty(`--${part}-gradient`, `linear-gradient(${Math.min(360, Math.max(0, Number(gradient.angle) || 0))}deg, ${gradient.from}, ${gradient.to})`);
      else root.removeProperty(`--${part}-gradient`);
      document.body.classList.toggle(`${part}-gradient`, !!useGradient);
      document.body.classList.toggle(`${part}-solid`, fill === "solid");
      document.body.classList.toggle(`${part}-follow-clock`, follows);
    });

    watchClockSpacing();
    scheduleFit();
  }

  let fitQueued = 0;
  function scheduleFit() {
    if (fitQueued) return;
    fitQueued = requestAnimationFrame(() => {
      fitQueued = 0;
      fitClockSpacing();
      if (typeof HomeGrid !== "undefined") HomeGrid.reflow?.();
    });
  }

  const inkCanvas = document.createElement("canvas").getContext("2d");
  const inkCache = new Map();

  function inkBands(el, sample) {
    const cs = getComputedStyle(el);
    inkCanvas.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ("letterSpacing" in inkCanvas) inkCanvas.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
    const key = inkCanvas.font + "|" + inkCanvas.letterSpacing + "|" + sample;
    let m = inkCache.get(key);
    if (!m) {
      const t = inkCanvas.measureText(sample);
      m = { fontBoundingBoxAscent: t.fontBoundingBoxAscent, fontBoundingBoxDescent: t.fontBoundingBoxDescent, actualBoundingBoxAscent: t.actualBoundingBoxAscent, actualBoundingBoxDescent: t.actualBoundingBoxDescent, actualBoundingBoxLeft: t.actualBoundingBoxLeft, actualBoundingBoxRight: t.actualBoundingBoxRight, width: t.width };
      if (inkCache.size > 64) inkCache.clear();
      if (document.fonts?.status !== "loading") inkCache.set(key, m);
    }
    const ascent = m.fontBoundingBoxAscent;
    const descent = m.fontBoundingBoxDescent;
    if (!(ascent > 0)) return null;
    const lineHeight = parseFloat(cs.lineHeight);
    const line = Number.isFinite(lineHeight) ? lineHeight : ascent + descent;
    const baseline = (line - (ascent + descent)) / 2 + ascent;
    const box = el.offsetHeight || line;
    return {
      top: Math.max(0, baseline - m.actualBoundingBoxAscent),
      bottom: Math.max(0, box - baseline - m.actualBoundingBoxDescent),
      left: Math.max(0, -m.actualBoundingBoxLeft),
      right: Math.max(0, m.width - m.actualBoundingBoxRight),
    };
  }

  function fitClockSpacing() {
    const clock = $("clockWidget");
    const time = $("clockTime");
    const greeting = $("clockGreeting");
    if (!clock || !time) return;
    const digits = time.querySelector(".clock-digits");
    const clockInk = inkBands(time, (digits || time).textContent.trim() || "00:00");
    if (clockInk) {
      clock.style.setProperty("--clock-ink-top", `${clockInk.top.toFixed(1)}px`);
      clock.style.setProperty("--clock-ink-bottom", `${clockInk.bottom.toFixed(1)}px`);
      clock.style.setProperty("--clock-ink-left", `${clockInk.left.toFixed(1)}px`);
      clock.style.setProperty("--clock-ink-right", `${clockInk.right.toFixed(1)}px`);
    }

    const greetInk = greeting ? inkBands(greeting, "H") : null;
    if (greetInk)
      clock.style.setProperty("--greeting-ink-top", `${greetInk.top.toFixed(1)}px`);

    const meta = $("clockMeta");
    const metaW = meta?.offsetWidth || 0;
    const timeW = time.offsetWidth;
    const digital = !document.body.classList.contains("clock-style-hands") && !document.body.classList.contains("clock-style-stacked");
    if (!digital) clock.style.removeProperty("--meta-fit");
    else if (metaW && timeW) {
      const was = parseFloat(clock.style.getPropertyValue("--meta-fit")) || 1;
      const fit = Math.min(1, timeW / (metaW / was));
      if (Math.abs(fit - was) > 0.01) clock.style.setProperty("--meta-fit", fit.toFixed(3));
    }
  }

  let clockSpacingWatched = false;
  function watchClockSpacing() {
    if (clockSpacingWatched) return;
    clockSpacingWatched = true;

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(() => scheduleFit());
      [$("clockTime"), $("clockGreeting"), $("clockMeta")].forEach((el) => el && observer.observe(el));
    }
    document.fonts?.addEventListener?.("loadingdone", () => { inkCache.clear(); scheduleFit(); });
  }

  return {
    init,
    updateClock,
    initWeather,
    initFocusStats,
    initNavSearch,
    applyWidgetVisibility,
    onBar,
    placeOnBar,
    applyClockAppearance,
    getEngines: () => ENGINES,
    engineIcon,
    attachCityPicker,
    changeCity,
    searchWeb,
    engineName,
    clockStyleOf,
  };
})();

const WelcomeScreen = (() => {
  const STARTERS = {
    work: {
      name: "Work",
      links: [
        ["Gmail", "https://mail.google.com"],
        ["Calendar", "https://calendar.google.com"],
        ["Drive", "https://drive.google.com"],
        ["Slack", "https://app.slack.com"],
        ["Notion", "https://www.notion.so"],
        ["Teams", "https://teams.microsoft.com"],
        ["Outlook", "https://outlook.office.com"],
        ["Zoom", "https://zoom.us"],
        ["GitHub", "https://github.com"],
      ],
    },
    study: {
      name: "Study",
      links: [
        ["Classroom", "https://classroom.google.com"],
        ["Docs", "https://docs.google.com"],
        ["Wikipedia", "https://www.wikipedia.org"],
        ["Scholar", "https://scholar.google.com"],
        ["Khan Academy", "https://www.khanacademy.org"],
        ["Quizlet", "https://quizlet.com"],
        ["Desmos", "https://www.desmos.com/calculator"],
        ["Translate", "https://translate.google.com"],
        ["Grammarly", "https://app.grammarly.com"],
      ],
    },
  };
  const PICKS = [
    ["ai", "AI"],
    ["social", "Social"],
    ["work", "Work"],
    ["study", "Study"],
    ["tasks", "Tasks"],
  ];
  const DEFAULT_PICKS = ["ai", "social"];
  const picks = new Set(DEFAULT_PICKS);
  let canPick = false;

  const picksChanged = () => picks.size !== DEFAULT_PICKS.length || DEFAULT_PICKS.some((k) => !picks.has(k));

  const shape = (boards) => JSON.stringify(boards.map((b) => [b.name, (b.bookmarks || []).map((bm) => bm.url)]));
  const untouched = () => shape(BoardManager.getAll()) === shape(StorageManager.DEFAULT_DATA.boards);

  function applyPicks() {
    if (!canPick || !picksChanged() || !untouched()) return;
    const data = StorageManager.getData();
    const [ai, social] = data.boards;
    const made = ["work", "study"]
      .filter((k) => picks.has(k))
      .map((k) => ({
        id: uuid(),
        name: STARTERS[k].name,
        color: null,
        pinnedToHome: false,
        bookmarks: STARTERS[k].links.map(([title, url]) => ({ id: uuid(), title, url, tags: [] })),
      }));
    const boards = [...made, ...(picks.has("ai") ? [ai] : []), ...(picks.has("social") ? [social] : [])];
    let room = BookmarkManager.PIN_LIMIT;
    boards.forEach((board, i) => {
      board.col = i;
      board.order = 0;
      board.pinnedToHome = i === 0;
      const want = boards.length === 1 || board === ai ? 5 : made.includes(board) ? 3 : 0;
      const take = Math.min(want, room);
      room -= take;
      board.bookmarks.forEach((bm, n) => {
        if (n < take) bm.pinnedToHome = true;
        else delete bm.pinnedToHome;
      });
    });
    data.boards = boards;
    if (picks.has("tasks")) StorageManager.getSettings().widgets.notesTodos = true;
    StorageManager.save();
    BoardRenderer.renderBoards();
    HomeRenderer.render();
    PinnedBoards.render();
    HomeGrid.onWidgetsChanged();
  }

  function finish(name) {
    applyPicks();
    if ($("welcomeIcons")?.checked)
      DataConsent.ask("bookmarksInfo").then((ok) => {
        if (!ok) return;
        StorageManager.getSettings().remoteFavicons = true;
        StorageManager.getSettings().remoteFaviconsChoice = true;
        StorageManager.saveSettings();
        BoardRenderer.renderBoards();
        HomeRenderer.renderPinned();
      });
    const settings = StorageManager.getSettings();
    const clean = String(name || "")
      .trim()
      .slice(0, 40);
    if (clean) settings.displayName = clean;
    settings.welcomeSeen = true;
    StorageManager.saveSettings();

    const screen = $("welcomeScreen");
    if (screen) screen.hidden = true;

    try {
      WidgetsRenderer.updateClock(true);
    } catch {}
  }

  function maybeShow() {
    const settings = StorageManager.getSettings();
    if (settings.welcomeSeen || (settings.displayName || "").trim())
      return false;

    const screen = $("welcomeScreen");
    const input = $("welcomeName");
    const button = $("welcomeContinue");
    if (!screen || !input || !button) return false;

    screen.hidden = false;
    const icons = $("welcomeIconsRow");
    if (icons) icons.hidden = !DataConsent.gated || DataConsent.has("bookmarksInfo");

    const sync = () => {
      const answered = !!input.value.trim() || picksChanged();
      button.textContent = answered ? "Continue" : "Skip for now";
      button.classList.toggle("is-skip", !answered);
    };

    canPick = untouched();
    const start = $("welcomeStart");
    const row = $("welcomePicks");
    if (start && row) {
      start.hidden = !canPick;
      setSafeHTML(
        row,
        PICKS.map(([key, label]) => `<button type="button" class="et-welcome-pick" data-pick="${key}" aria-pressed="${picks.has(key)}">${label}</button>`).join(""),
      );
      row.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-pick]");
        if (!chip) return;
        const key = chip.dataset.pick;
        if (!picks.delete(key)) picks.add(key);
        chip.setAttribute("aria-pressed", String(picks.has(key)));
        sync();
      });
    }

    input.addEventListener("input", sync);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finish(input.value);
      }

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish("");
      }
    });
    button.addEventListener("click", () => finish(input.value));

    sync();

    requestAnimationFrame(() => input.focus());
    return true;
  }

  return { maybeShow };
})();
