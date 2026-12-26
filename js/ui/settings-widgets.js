"use strict";

(() => {
  const S = window.SettingsShared;
  const {
    effectiveAccent,
    applyTheme,
    applyPresetShell,
    applyWallpaper,
    applyWallpaperStyle,
    applyWallpaperOverlay,
    applyWallpaperVignette,
    applyWallpaperBlur,
  } = S;
  const renderSideSheetContent = (...a) => S.renderSideSheetContent(...a);

  const paintNextFrame = S.createFrameScheduler();

  function bindWidgetEvents() {
    const live = () => StorageManager.getSettings();
    const data = StorageManager.getData();

    const WP_SLIDERS = [
      ["stWpZoom", "wallpaperZoom", "stWpZoomVal", 100],
      ["stWpPosX", "wallpaperPosX", "stWpPosXVal", 50],
      ["stWpPosY", "wallpaperPosY", "stWpPosYVal", 50],
      ["stWpVivid", "wallpaperVivid", "stWpVividVal", 0],
    ];
    const setSlider = (id, key, labelId, value) => {
      live()[key] = value;
      const input = $(id);
      if (input) input.value = String(value);
      const label = $(labelId);
      if (label) label.textContent = `${value}%`;
    };

    $("stWpFit")?.addEventListener("change", (e) => {
      live().wallpaperFit = e.target.value;
      WP_SLIDERS.filter(([id]) => id !== "stWpVivid").forEach(([id, key, labelId, def]) => setSlider(id, key, labelId, def));
      StorageManager.saveSettings();
      applyWallpaperStyle();
    });

    document.querySelectorAll("[data-wp-reset]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const row = WP_SLIDERS.find(([id]) => id === btn.dataset.wpReset);
        if (!row) return;
        setSlider(row[0], row[1], row[2], row[3]);
        StorageManager.saveSettings();
        applyWallpaperStyle();
        applyWallpaperVignette();
      }),
    );

    for (const [id, key, labelId] of WP_SLIDERS.filter(([id]) => id !== "stWpVivid")) {
      $(id)?.addEventListener("input", (e) => {
        live()[key] = parseInt(e.target.value, 10);
        const label = $(labelId);
        if (label) label.textContent = `${e.target.value}%`;
        StorageManager.saveSettings();
        paintNextFrame("wallpaper", applyWallpaperStyle);
      });
    }

    $("stWpOverlayToggle")?.addEventListener("change", (e) => {
      live().wallpaperOverlay = e.target.checked;
      const row = $("stWpOverlayOpacityRow");
      if (row) row.style.display = e.target.checked ? "flex" : "none";
      StorageManager.saveSettings();

      applyTheme();
    });

    $("stWpOverlayOpacity")?.addEventListener("input", (e) => {
      live().wallpaperOverlayOpacity = parseInt(e.target.value, 10);
      const label = $("stWpOverlayOpacityVal");
      if (label) label.textContent = `${e.target.value}%`;
      StorageManager.saveSettings();
      paintNextFrame("overlay", applyWallpaperOverlay);
    });

    $("stWpVivid")?.addEventListener("input", (e) => {
      live().wallpaperVivid = parseInt(e.target.value, 10);
      const label = $("stWpVividVal");
      if (label) label.textContent = `${e.target.value}%`;
      StorageManager.saveSettings();
      paintNextFrame("vivid", applyWallpaperVignette);
    });

    $("stWpBlurToggle")?.addEventListener("change", (e) => {
      live().wallpaperBlur = e.target.checked;
      const row = $("stWpBlurAmountRow");
      if (row) row.style.display = e.target.checked ? "flex" : "none";
      StorageManager.saveSettings();
      paintNextFrame("wpblur", applyWallpaperBlur);
    });

    $("stWpBlurAmount")?.addEventListener("input", (e) => {
      live().wallpaperBlurAmount = parseInt(e.target.value, 10);
      const label = $("stWpBlurAmountVal");
      if (label) label.textContent = `${e.target.value}%`;
      StorageManager.saveSettings();
      paintNextFrame("wpblur", applyWallpaperBlur);
    });

    $("stWpMuteToggle")?.addEventListener("change", (e) => {
      live().wallpaperMuted = e.target.checked;
      StorageManager.saveSettings();
      applyWallpaperStyle();
    });

    $("stWpVolume")?.addEventListener("input", (e) => {
      live().wallpaperVolume = parseInt(e.target.value, 10) / 100;
      const label = $("stWpVolumeVal");
      if (label) label.textContent = `${e.target.value}%`;
      StorageManager.saveSettings();
      paintNextFrame("wallpaper", applyWallpaperStyle);
    });

    let switching = false;
    $$(".wp-gallery-item").forEach((item) => {
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          item.click();
        }
      });
      item.addEventListener("click", async (e) => {
        if (e.target.closest(".wp-gallery-del") || switching) return;
        if (item.dataset.wpVal === live().backgroundValue) return;
        switching = true;
        const hadWallpaper = ["image", "video"].includes(live().backgroundType);
        try {
          await applyWallpaper(item.dataset.wpType, item.dataset.wpVal);
        } finally {
          switching = false;
        }
        if (!hadWallpaper) renderSideSheetContent();
        else $$(".wp-gallery-item").forEach((el) => el.classList.toggle("active", el.dataset.wpVal === item.dataset.wpVal));
        ToastSystem.success("Wallpaper switched");
      });
    });

    $$(".wp-gallery-del").forEach((button) => {
      button.addEventListener("click", async (e) => {
        e.stopPropagation();
        const value = button.dataset.wpDel;
        if (!value) return;
        data.wallpapers = (data.wallpapers || []).filter(
          (wallpaper) => wallpaper.value !== value,
        );
        if (StorageManager.isMediaRef(value)) {
          await StorageManager.delMedia(StorageManager.refId(value));
        }
        if (live().backgroundValue === value) {
          const next = data.wallpapers[data.wallpapers.length - 1];
          if (next) await applyWallpaper(next.type, next.value);
          else {
            const fallback =
              live().solidSeed ||
              (live().mode === "light" ? "#f8fafc" : "#0d1117");
            await applyWallpaper("solid", fallback);
          }
        }
        StorageManager.save();
        renderSideSheetContent();
        ToastSystem.info("Wallpaper removed");
      });
    });

    $$("[data-corner]").forEach((btn) => btn.addEventListener("click", () => {
      live().cornerRadius = btn.dataset.corner;
      StorageManager.saveSettings();
      applyPresetShell();
      $$("[data-corner]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    }));
    const renderFonts = () => {
      const grid = $("stFontGrid");
      if (!grid) return;
      const current = live().fontFamily || "helvetica";

      setSafeHTML(grid, APP_FONTS.map(f => `
        <button type="button" class="st-font-card ${f.value === current ? 'is-active' : ''}" data-font="${f.value}" style="font-family: ${f.stack};">
          <span class="st-font-preview" style="font-size:${f.preview || 15}px">${escapeHtml(f.label)}</span>
        </button>
      `).join(""));

      $$(".st-font-card").forEach(card => {
        card.addEventListener("click", () => {
          live().fontFamily = card.dataset.font;
          StorageManager.saveSettings();
          applyPresetShell();
          renderFonts();
        });
      });
    };
    renderFonts();
  }

  function render(settings, data) {
    const w = settings.widgets || {};

    const hasWallpaper = ["image", "video"].includes(settings.backgroundType);
    const packaged = S.packagedWallpapers();
    const packagedValues = new Set(packaged.map((p) => p.value));
    const saved = [...(data?.wallpapers || [])].reverse().filter((w) => !packagedValues.has(w.value) && !/wallpaper\/[\w-]+\.webp$/.test(w.value));
    const tile = (wp, removable) => `<div class="wp-gallery-item ${wp.value === settings.backgroundValue ? "active" : ""}" data-wp-val="${escapeHtml(wp.value)}" data-wp-type="${wp.type}" role="button" tabindex="0" aria-label="${escapeHtml(wp.name || "Wallpaper")}"><div class="wp-gallery-thumb" data-wp-thumb="${escapeHtml(wp.value)}" data-wp-thumb-type="${wp.type}"></div>${removable ? `<button class="wp-gallery-del" data-wp-del="${escapeHtml(wp.value)}" aria-label="Delete wallpaper" data-no-tooltip><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg></button>` : ""}</div>`;
    return `
        <div class="st-container">
          <div class="st-accordion is-expanded" data-page="appearance" data-accordion-key="general appearance">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Corners and font</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card" style="display:flex; flex-direction:column; gap:12px;">
                <div class="st-row" style="flex-direction:column; align-items:stretch; gap:8px;">
                  <span class="st-label" id="stCornerLabel">Corner style</span>
                  <div class="st-corner-seg" role="group" aria-labelledby="stCornerLabel">
                    ${[...CORNER_STYLES].reverse().map(({ value, label }) => {
                      const on = cornerStyle(settings.cornerRadius).value === value;
                      return `<button type="button" class="mynt-seg-btn${on ? " active" : ""}" data-corner="${value}" aria-pressed="${on}">${escapeHtml(label)}</button>`;
                    }).join("")}
                  </div>
                </div>
                <div class="st-row" style="flex-direction:column; align-items:flex-start; gap:8px; padding-bottom: 12px;">
                  <label class="st-label">App font</label>
                  <div class="st-font-grid" id="stFontGrid"></div>
                </div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded wp-library" data-page="wallpaper">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Wallpapers</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card wp-library-card">
                ${saved.length ? `<h3>Saved</h3><div class="wp-gallery-grid wp-saved-grid">${saved.map((w) => tile(w, true)).join("")}</div>` : ""}
                ${saved.length ? `<h3>Included</h3>` : ""}
                <div class="wp-gallery-grid">${packaged.map((w) => tile(w, false)).join("")}</div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="wallpaper">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Wallpaper customisation</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              ${
                !hasWallpaper
                  ? `<div class="st-card"><div class="st-hint">Turn on a wallpaper to adjust it here.</div></div>`
                  : `
              <div class="st-card" style="display:flex; flex-direction:column; gap:12px;">
                <div class="st-row">
                  <span class="st-label">Fit</span>
                  ${CustomSelect.render({ id: "stWpFit", value: settings.wallpaperFit || "cover", options: [{ value: "cover", label: "Cover (fill screen)" }, { value: "contain", label: "Contain (fit screen)" }], style: "width:190px;" })}
                </div>
                <div class="se-label et-wp-slider-head"><span>Zoom</span><span class="et-wp-slider-tools"><span id="stWpZoomVal" data-slider-val="stWpZoom" data-slider-suffix="%">${settings.wallpaperZoom || 100}%</span><button type="button" class="et-wp-reset" data-wp-reset="stWpZoom" aria-label="Reset zoom" title="Reset">Reset</button></span></div>
                <input type="range" class="se-slider" id="stWpZoom" aria-label="Zoom" min="10" max="500" step="5" value="${settings.wallpaperZoom || 100}" />
                <div class="se-label et-wp-slider-head"><span>Horizontal position</span><span class="et-wp-slider-tools"><span id="stWpPosXVal" data-slider-val="stWpPosX" data-slider-suffix="%">${settings.wallpaperPosX ?? 50}%</span><button type="button" class="et-wp-reset" data-wp-reset="stWpPosX" aria-label="Reset horizontal position" title="Reset">Reset</button></span></div>
                <input type="range" class="se-slider" id="stWpPosX" aria-label="Horizontal position" min="-250" max="350" value="${settings.wallpaperPosX ?? 50}" />
                <div class="se-label et-wp-slider-head"><span>Vertical position</span><span class="et-wp-slider-tools"><span id="stWpPosYVal" data-slider-val="stWpPosY" data-slider-suffix="%">${settings.wallpaperPosY ?? 50}%</span><button type="button" class="et-wp-reset" data-wp-reset="stWpPosY" aria-label="Reset vertical position" title="Reset">Reset</button></span></div>
                <input type="range" class="se-slider" id="stWpPosY" aria-label="Vertical position" min="-250" max="350" value="${settings.wallpaperPosY ?? 50}" />

                <label class="st-row" style="cursor:pointer;"><span class="st-label">Dim the wallpaper</span><input type="checkbox" id="stWpOverlayToggle" ${settings.wallpaperOverlay ? "checked" : ""} /></label>
                <div id="stWpOverlayOpacityRow" style="display:${settings.wallpaperOverlay ? "flex" : "none"}; flex-direction:column; gap:6px;">
                  <div class="se-label" style="display:flex; justify-content:space-between;"><span>Amount</span><span id="stWpOverlayOpacityVal" data-slider-val="stWpOverlayOpacity" data-slider-suffix="%">${settings.wallpaperOverlayOpacity ?? 35}%</span></div>
                  <input type="range" class="se-slider" id="stWpOverlayOpacity" aria-label="Wallpaper dimming amount" min="0" max="90" step="5" value="${settings.wallpaperOverlayOpacity ?? 35}" />
                </div>

                <div class="se-label et-wp-slider-head"><span>Vivid colours</span><span class="et-wp-slider-tools"><span id="stWpVividVal" data-slider-val="stWpVivid" data-slider-suffix="%">${settings.wallpaperVivid ?? 0}%</span><button type="button" class="et-wp-reset" data-wp-reset="stWpVivid" aria-label="Reset vivid colours" title="Reset">Reset</button></span></div>
                <input type="range" class="se-slider" id="stWpVivid" aria-label="Vivid colours" min="0" max="100" step="5" value="${settings.wallpaperVivid ?? 0}" />
                <div class="st-hint">Richer colour and contrast for washed-out wallpapers.</div>

                <label class="st-row" style="cursor:pointer;"><span class="st-label">Blur on Home</span><input type="checkbox" id="stWpBlurToggle" ${settings.wallpaperBlur ? "checked" : ""} /></label>
                <div id="stWpBlurAmountRow" style="display:${settings.wallpaperBlur ? "flex" : "none"}; flex-direction:column; gap:6px;">
                  <div class="se-label" style="display:flex; justify-content:space-between;"><span>Amount</span><span id="stWpBlurAmountVal" data-slider-val="stWpBlurAmount" data-slider-suffix="%">${settings.wallpaperBlurAmount ?? 40}%</span></div>
                  <input type="range" class="se-slider" id="stWpBlurAmount" min="0" max="100" step="1" value="${settings.wallpaperBlurAmount ?? 40}" />
                </div>
                ${settings.backgroundType === "video" ? `<label class="st-row" style="cursor:pointer;"><span class="st-label">Mute video</span><input type="checkbox" id="stWpMuteToggle" ${settings.wallpaperMuted !== false ? "checked" : ""} /></label><div class="se-label" style="display:flex; justify-content:space-between;"><span>Volume</span><span id="stWpVolumeVal" data-slider-val="stWpVolume" data-slider-suffix="%">${Math.round((settings.wallpaperVolume ?? 0.5) * 100)}%</span></div><input type="range" class="se-slider" id="stWpVolume" min="0" max="100" step="5" value="${Math.round((settings.wallpaperVolume ?? 0.5) * 100)}" />` : ""}
              </div>
              `
              }

            </div>
          </div>

        </div>
    `;
  }

  S.registerTab("widgets", { render, bind: bindWidgetEvents });
})();
