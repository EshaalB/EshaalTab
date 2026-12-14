"use strict";

(() => {
  const S = window.SettingsShared;
  const {
    presetById,
    HEX6,
    MAX_WALLPAPERS,
    MAX_VIDEO_BYTES,
    liveVar,
    effectiveAccent,
    systemDark,
    rememberWallpaper,
    readAsDataUrl,
    downscaleImage,
    optimiseVideo,
    localiseImage,
    resolveMode,
    hexToRgb,
    contrastText,
    derivePalette,
    applySeed,
    applyPresetShell,
    applyTheme,
    applyWallpaper,
    applyWallpaperStyle,
    applyWallpaperOverlay,
    applyWallpaperBlur,
    applyCursor,
    setMode,
  } = S;
  const renderSideSheetContent = (...a) => S.renderSideSheetContent(...a);
  const paintNextFrame = S.createFrameScheduler();
  const PRESET_STYLE_KEYS = [
    "accent2", "accentGradient", "clockColor", "clockFill", "clockGradient", "clockFont",
    "greetingColor", "greetingFont", "dayColor", "dateColor", "weatherColor", "weatherFont", "tasksColor",
    "clockShadow", "greetingShadow", "dateShadow", "weatherShadow", "tasksShadow",
    "clockShadowColor", "greetingShadowColor", "dateShadowColor", "weatherShadowColor", "tasksShadowColor",
    "greetingFill", "greetingGradient", "weatherFill", "weatherGradient", "dateFill", "dateGradient",
    "boardsBackground", "notesBackground", "tasksBackground", "searchBackground", "topbarBackground", "surfaceOpacity", "solidAmbient", "fontFamily",
  ];

  function applyPreset(id) {
    const s = StorageManager.getSettings();
    const p = presetById(id);
    s.preset = p ? id : "";
    let wallpaperDropped = false;

    delete s.accentOverride;

    delete s.wpExtractedAccent;
    if (p) {
      s.solidSeed = p.seed || p.accent;
      if (p.seed) s.solidExact = true;
      else delete s.solidExact;
      s.accentColor = p.accent;

      s.accent2 = p.accent2 || "";
      s.accentGradient = !!p.accent2 && p.accent2 !== p.accent;
      s.clockColor = "";
      s.clockFill = s.accentGradient ? "gradient" : "solid";
      s.clockGradient = { ...S.presetColours(s).gradient, auto: true };
      s.dayColor = "";
      s.dateColor = "";
      s.greetingColor = "";
      s.weatherColor = "";
      s.tasksColor = "";
      s.boardsBackground = "";
      s.notesBackground = "";
      s.notesBannerColor = "";
      s.tasksBackground = "";
      s.searchBackground = "";
      s.topbarBackground = "";
    }

    StorageManager.save();
    applyPresetShell();
    applyTheme();
    return wallpaperDropped;
  }

  const LOCAL_MEDIA = /^(ref:[\w-]+|(chrome|moz)-extension:\/\/[^/]+\/wallpaper\/[\w.-]+)$/i;

  function applyPresetData(p, { local = false } = {}) {
    if (!p || typeof p !== "object") return false;
    const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
    const s = StorageManager.getSettings();

    if (["light", "dark", "system"].includes(p.mode)) {
      s.mode = p.mode;
      s.modeLocked = true;
    }
    if (HEX.test(p.accent || "")) s.accentColor = p.accent;
    if (HEX.test(p.solidSeed || "")) s.solidSeed = p.solidSeed;
    if (typeof p.solidExact === "boolean") s.solidExact = p.solidExact;
    else delete s.solidExact;
    if (["solid", "image", "video"].includes(p.backgroundType))
      s.backgroundType = p.backgroundType;
    if (
      typeof p.backgroundValue === "string" &&
      p.backgroundValue.length < 1000 &&
      (HEX.test(p.backgroundValue) || /^https?:\/\//i.test(p.backgroundValue) || (local && LOCAL_MEDIA.test(p.backgroundValue)))
    ) {
      const home = HAS_EXT && EXT.runtime?.getURL ? EXT.runtime.getURL("") : "";
      s.backgroundValue = home ? p.backgroundValue.replace(/^(chrome|moz)-extension:\/\/[^/]+\//i, home) : p.backgroundValue;
    }
    if (typeof p.boardOpacity === "number" && isFinite(p.boardOpacity)) {
      s.boardOpacity = Math.min(1, Math.max(0, p.boardOpacity));
      s.interfaceOpacity = Math.round(s.boardOpacity * 100);
    }
    if (CORNER_RADII.includes(p.cornerRadius)) s.cornerRadius = p.cornerRadius;
    const colourPreset = p.colourPreset || p.id;
    s.preset = presetById(colourPreset) ? colourPreset : "";
    delete s.accentOverride;
    const checked = StorageManager.sanitizeSettings(p);
    PRESET_STYLE_KEYS.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(p, key) && checked[key] !== undefined)
        s[key] = checked[key];
    });

    StorageManager.saveSettings();
    applyPresetShell();
    applyTheme();
    return true;
  }

  function generatePresetObject() {
    const s = StorageManager.getSettings();
    return {
      v: 2,
      id: s.preset,
      colourPreset: s.preset,
      name: "Custom Preset",
      mode: s.mode,
      accent: effectiveAccent(),
      solidSeed: s.solidSeed || s.accentColor,
      solidExact: !!s.solidExact,
      backgroundType: s.backgroundType || "solid",
      backgroundValue:
        typeof s.backgroundValue === "string" &&
        /^(#|https?:\/\/)/i.test(s.backgroundValue) &&
        s.backgroundValue.length < 1000
          ? s.backgroundValue
          : "",
      boardOpacity: (s.interfaceOpacity ?? 8) / 100,
      cornerRadius: cornerStyle(s.cornerRadius).value,
      ...Object.fromEntries(PRESET_STYLE_KEYS.filter((key) => s[key] !== undefined).map((key) => [key, structuredClone(s[key])])),
    };
  }

  const toBase64 = (text) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(text)));

  const fromBase64 = (b64) =>
    new TextDecoder().decode(
      Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)),
    );

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  async function exportPresetCode() {
    let str;
    try {
      str = "ESH-" + toBase64(JSON.stringify(generatePresetObject()));
    } catch {
      ToastSystem.error("Could not build a theme code from these settings.");
      return;
    }
    if (await copyText(str)) {
      ToastSystem.success("Theme code copied", 3000, "Paste it anywhere to share this look.");
      return;
    }
    showCustomModal(
      "Your theme code",
      `<p class="dialog-message">Copying was blocked, so here it is to copy by hand.</p>
       <div class="dialog-field">
         <input type="text" id="dlgThemeCode" class="dialog-input" readonly value="${escapeHtml(str)}" />
       </div>`,
      () => true,
      "Done",
    );
    $("dlgThemeCode")?.select();
  }

  function importPresetString(str) {
    str = (str || "").trim();
    if (!str) return false;
    let jsonStr = str;
    if (str.startsWith("ESH-")) {
      try {
        jsonStr = fromBase64(str.slice(4));
      } catch {
        try {
          jsonStr = atob(str.slice(4));
        } catch {}
      }
    }
    try {
      const data = JSON.parse(jsonStr);
      if (applyPresetData(data)) {
        ToastSystem.success("Theme applied");
        renderSideSheetContent();
        return true;
      }
    } catch {
      ToastSystem.error("That isn't a valid look code.");
    }
    return false;
  }

  const SAMPLE = 64;

  const BAND = 0.2;

  function kMeansPalette(points, k = 6, rounds = 10) {
    if (points.length < k) return [];
    const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    const centres = [points[Math.floor(points.length / 2)]];
    while (centres.length < k) {
      let far = points[0];
      let best = -1;
      for (const p of points) {
        const d = Math.min(...centres.map((c) => dist(p, c)));
        if (d > best) {
          best = d;
          far = p;
        }
      }
      centres.push(far);
    }
    let groups = [];
    for (let r = 0; r < rounds; r++) {
      groups = centres.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
      for (const p of points) {
        let at = 0;
        let near = Infinity;
        centres.forEach((c, i) => {
          const d = dist(p, c);
          if (d < near) {
            near = d;
            at = i;
          }
        });
        const g = groups[at];
        g.r += p[0];
        g.g += p[1];
        g.b += p[2];
        g.n++;
      }
      let moved = 0;
      groups.forEach((g, i) => {
        if (!g.n) return;
        const next = [g.r / g.n, g.g / g.n, g.b / g.n];
        moved += dist(next, centres[i]);
        centres[i] = next;
      });
      if (moved < 1) break;
    }
    return groups
      .map((g, i) => ({ r: centres[i][0], g: centres[i][1], b: centres[i][2], n: g.n }))
      .filter((g) => g.n);
  }

  function analyzeWallpaper(data, size) {
    const buckets = new Map();
    const points = [];
    const stride = Math.max(1, Math.round(size / 48));
    const bandRows = Math.max(1, Math.round(size * BAND));

    const bands = [0, 1, 2, 3].map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    let sumY = 0,
      sumY2 = 0;

    for (let y = 0; y < size; y++) {
      const band = y < bandRows ? 0 : y >= size - bandRows ? 2 : 1;
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        if (data[i + 3] < 125) continue;
        const r = data[i],
          g = data[i + 1],
          b = data[i + 2];

        for (const t of [band, 3]) {
          bands[t].r += r;
          bands[t].g += g;
          bands[t].b += b;
          bands[t].n++;
        }

        const Y = Contrast.lum(`rgb(${r},${g},${b})`);
        sumY += Y;
        sumY2 += Y * Y;

        if (x % stride === 0 && y % stride === 0) points.push([r, g, b]);
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let e = buckets.get(key);
        if (!e) buckets.set(key, (e = { r: 0, g: 0, b: 0, n: 0 }));
        e.r += r;
        e.g += g;
        e.b += b;
        e.n++;
      }
    }

    const n = bands[3].n;
    const mean = n ? sumY / n : 0.2;
    const spread = n ? Math.sqrt(Math.max(0, sumY2 / n - mean * mean)) : 0.1;

    const avg = (t) =>
      t.n
        ? Contrast.toHex({ r: t.r / t.n, g: t.g / t.n, b: t.b / t.n })
        : "#4a4a52";

    const palette = rankColours(kMeansPalette(points));
    return {
      accent: palette[0] || pickAccent(buckets),
      palette,
      top: avg(bands[0]),
      middle: avg(bands[1]),
      bottom: avg(bands[2]),
      overall: avg(bands[3]),
      spread,
    };
  }

  function rankColours(groups) {
    return groups
      .map((e) => {
        const mx = Math.max(e.r, e.g, e.b);
        const mn = Math.min(e.r, e.g, e.b);
        const chroma = mx === 0 ? 0 : (mx - mn) / mx;
        const lum = (0.2126 * e.r + 0.7152 * e.g + 0.0722 * e.b) / 255;
        const usable = Math.max(0.04, 1 - Math.pow((lum - 0.5) / 0.5, 4));
        return { hex: Contrast.toHex({ r: e.r, g: e.g, b: e.b }), score: e.n * (chroma * chroma * 3 + 0.05) * usable };
      })
      .sort((a, b) => b.score - a.score)
      .map((c) => c.hex)
      .slice(0, 5);
  }

  function pickAccent(buckets) {
    let best = null,
      bestScore = -1;
    for (const e of buckets.values()) {
      const r = e.r / e.n,
        g = e.g / e.n,
        b = e.b / e.n;
      const mx = Math.max(r, g, b),
        mn = Math.min(r, g, b);
      const chroma = mx === 0 ? 0 : (mx - mn) / mx;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

      const usable = Math.max(0.04, 1 - Math.pow((lum - 0.5) / 0.5, 4));
      const score = e.n * (chroma * chroma * 3 + 0.05) * usable;
      if (score > bestScore) {
        bestScore = score;
        best = Contrast.toHex({ r, g, b });
      }
    }
    return best || DEFAULT_ACCENT;
  }

  function applyExtracted(data, size, toneOnly = false) {
    const tone = analyzeWallpaper(data, size);
    const settings = StorageManager.getSettings();
    if (!toneOnly) {
      delete settings.accentOverride;

      const accent = Contrast.tint(
        tone.accent,
        Contrast.isLight(tone.overall) ? "light" : "dark",
      );

      settings.wpExtractedAccent = accent;
    }
    const kept = [];
    tone.palette
      .map((c) => Contrast.tint(c, Contrast.isLight(tone.overall) ? "light" : "dark"))
      .forEach((c) => {
        const p = Contrast.toRgb(c);
        const near = kept.some((k) => {
          const q = Contrast.toRgb(k);
          return (p.r - q.r) ** 2 + (p.g - q.g) ** 2 + (p.b - q.b) ** 2 < 900;
        });
        if (!near) kept.push(c);
      });
    settings.wpPalette = kept;
    settings.wpTone = {
      top: tone.top,
      middle: tone.middle,
      bottom: tone.bottom,
      overall: tone.overall,
      spread: tone.spread,
    };
    if (!toneOnly && settings.mode !== "system" && !settings.modeLocked) {
      settings.mode = Contrast.isLight(tone.overall) ? "light" : "dark";
    }
    if (!toneOnly) settings.preset = "wallpaper";
    StorageManager.save();
    applyTheme();
    renderSideSheetContent();
  }

  async function autoExtractColor(rawMediaUrl, isVideo = false, toneOnly = false) {
    if (!rawMediaUrl) return;
    let mediaUrl = rawMediaUrl;
    if (typeof mediaUrl === "string" && mediaUrl.startsWith("ref:")) {
      try {
        mediaUrl = await StorageManager.resolveMedia(mediaUrl);
      } catch (e) {
        return;
      }
    }

    if (
      !mediaUrl ||
      (typeof mediaUrl === "string" && mediaUrl.startsWith("ref:"))
    )
      return;

    try {
      const isVideoFile =
        isVideo ||
        /\.(mp4|webm|ogg)$/i.test(mediaUrl) ||
        mediaUrl.startsWith("data:video/") ||
        mediaUrl.startsWith("blob:");

      if (isVideoFile) {
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://")) {
          video.crossOrigin = "Anonymous";
        }
        video.src = mediaUrl;

        const processVideoFrame = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = SAMPLE;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, SAMPLE, SAMPLE);
            applyExtracted(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data, SAMPLE, toneOnly);
          } catch (err) {}
        };

        video.onloadeddata = () => {
          try {
            video.currentTime = Math.min(
              1,
              video.duration && !isNaN(video.duration) ? video.duration / 2 : 0,
            );
          } catch (e) {
            processVideoFrame();
          }
        };
        video.onseeked = processVideoFrame;
        return;
      }

      let blobUrl = mediaUrl;
      let isObjectUrl = false;
      if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://")) {
        try {
          const res = await fetch(mediaUrl);
          const blob = await res.blob();
          blobUrl = URL.createObjectURL(blob);
          isObjectUrl = true;
        } catch (err) {}
      }

      const img = new Image();
      if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://")) {
        img.crossOrigin = "Anonymous";
      }

      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = SAMPLE;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
          applyExtracted(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data, SAMPLE, toneOnly);
          if (isObjectUrl) URL.revokeObjectURL(blobUrl);
        } catch (e) {}
      };
      img.src = blobUrl;
    } catch (e) {}
  }

  const liveRef = (get) =>
    new Proxy(
      {},
      {
        get: (_, k) => get()[k],
        set: (_, k, v) => {
          get()[k] = v;
          return true;
        },
        deleteProperty: (_, k) => {
          delete get()[k];
          return true;
        },
        has: (_, k) => k in get(),
        ownKeys: () => Reflect.ownKeys(get()),
        getOwnPropertyDescriptor: (_, k) => {
          const d = Object.getOwnPropertyDescriptor(get(), k);
          return d ? { ...d, configurable: true } : undefined;
        },
      },
    );

  function bindThemeEvents() {
    const settings = liveRef(() => StorageManager.getSettings());
    const data = liveRef(() => StorageManager.getData());
    const fileInput = $("fileInput");

    const nameInp = $("stDisplayName");
    if (nameInp) {
      const saveName = () => {
        settings.displayName = nameInp.value.trim();
        StorageManager.saveSettings();
        WidgetsRenderer.updateClock(true);
      };
      nameInp.addEventListener("input", saveName);
      nameInp.addEventListener("change", saveName);
    }

    const bindHomeToggle = (id, key) => {
      $(id)?.addEventListener("change", (e) => {
        settings.widgets[key] = e.target.checked;
        StorageManager.saveSettings();
        WidgetsRenderer.applyWidgetVisibility();
      });
    };
    bindHomeToggle("wClockToggle", "clock");
    bindHomeToggle("wGreetingToggle", "greeting");
    bindHomeToggle("wSearchToggle", "navSearch");
    bindHomeToggle("wWorkspaceToggle", "workspace");
    bindHomeToggle("wLibraryToggle", "library");
    bindHomeToggle("wFocusTimerToggle", "focusTimer");
    bindHomeToggle("wPaletteToggle", "palette");
    bindHomeToggle("wDateToggle", "date");
    bindHomeToggle("wWeatherToggle", "weather");
    $("wPinnedLinksToggle")?.addEventListener("change", (e) => {
      settings.hidePinnedOnHome = !e.target.checked;
      StorageManager.saveSettings();
      WidgetsRenderer.applyWidgetVisibility();
      HomeRenderer.render();
    });

    $("wNotesTodosToggle")?.addEventListener("change", (e) => {
      settings.widgets.notesTodos = e.target.checked;
      StorageManager.saveSettings();
      HomeRenderer.render();
    });

    $("btnExtractWallpaper")?.addEventListener("click", async () => {
      delete settings.accentOverride;
      settings.preset = "wallpaper";
      if (settings.wpExtractedAccent) {
        delete settings.accentOverride;
        StorageManager.save();
        applyTheme();
        renderSideSheetContent();
        ToastSystem.success("Restored wallpaper accent");
      } else {
        const val = settings.backgroundValue;
        const isVideo = settings.backgroundType === "video";
        const mediaUrl = StorageManager.isMediaRef(val)
          ? await StorageManager.resolveMedia(val)
          : val;
        autoExtractColor(mediaUrl, isVideo);
      }
    });

    $$(".preset-swatch[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wallpaperDropped = applyPreset(btn.dataset.preset);
        renderSideSheetContent();
        const p = presetById(btn.dataset.preset);
        if (wallpaperDropped)
          ToastSystem.success(`${p.name} applied. Wallpaper turned off.`);
        else ToastSystem.success(p ? `${p.name} applied` : "Preset cleared");
      });
    });

    $$(".mynt-seg-btn[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setMode(btn.dataset.mode);
        renderSideSheetContent();
        ToastSystem.success(`${btn.textContent.trim()} mode`);
      });
    });

    $("myntColorPicker")?.addEventListener("input", (e) => {
      settings.solidSeed = e.target.value;
      settings.solidExact = true;

      settings.backgroundValue = e.target.value;

      const hadWallpaper =
        settings.backgroundType === "image" || settings.backgroundType === "video";
      if (hadWallpaper) {
        settings.backgroundType = "solid";
        settings.backgroundValue = e.target.value;
        delete settings.wpExtractedAccent;
        const videoBg = $("video-bg");
        if (videoBg) {
          videoBg.pause();
          videoBg.classList.remove("active");
        }
      }

      settings.preset = "custom";
      StorageManager.saveSettings();
      applyTheme();
      if (hadWallpaper) {
        ToastSystem.info("Solid colour on");
      }
    });
    $("myntColorPicker")?.addEventListener("change", () => {
      renderSideSheetContent();
      ToastSystem.success("Base colour applied");
    });

    $("stAccent1Picker")?.addEventListener("input", (e) => {
      settings.accentOverride = e.target.value;
      settings.preset = "custom";
      StorageManager.saveSettings();
      applyTheme();
    });

    $("stAccentGradientToggle")?.addEventListener("change", (e) => {
      settings.accentGradient = e.target.checked;

      if (settings.accentGradient) settings.accent2 = S.colourGradient(effectiveAccent()).to;
      StorageManager.saveSettings();
      applyTheme();
      $("stAccent2Row")?.toggleAttribute("hidden", !settings.accentGradient);
      const picker = $("stAccent2Picker");
      if (picker && HEX6.test(settings.accent2 || ""))
        { picker.value = settings.accent2; picker.previousElementSibling?.style.setProperty("--picked-colour", picker.value); }
    });

    $("stAccent2Picker")?.addEventListener("input", (e) => {
      settings.accent2 = e.target.value;
      settings.preset = "custom";
      StorageManager.saveSettings();
      applyTheme();
    });

    $("stAccentResetBtn")?.addEventListener("click", () => {
      delete settings.accentOverride;
      settings.accent2 = "";
      settings.accentGradient = false;
      settings.accentColor =
        settings.solidSeed || DEFAULT_ACCENT;
      StorageManager.saveSettings();

      applyTheme();
      renderSideSheetContent();
      ToastSystem.info("Accent follows the base colour again");
    });

    $("stInterfaceOpacity")?.addEventListener("input", (e) => {
      settings.interfaceOpacity = parseInt(e.target.value, 10);
      settings.surfaceOpacity = {};
      settings.boardOpacity = settings.interfaceOpacity / 100;
      $("stInterfaceOpacityVal").textContent = `${e.target.value}%`;
      StorageManager.saveSettings();
      paintNextFrame("theme", applyTheme);
    });

    $("stSolidAmbient")?.addEventListener("change", (e) => {
      settings.solidAmbient = e.target.checked;
      StorageManager.saveSettings();
      applyTheme();
    });

    $("stPerformanceMode")?.addEventListener("change", (e) => {
      settings.performanceMode = e.target.checked;
      StorageManager.saveSettings();
      applyTheme();
      ToastSystem.info(
        e.target.checked ? "Performance mode on" : "Performance mode off",
      );
    });

    $("btnExportPresetCode")?.addEventListener("click", exportPresetCode);

    const uploadBtn = $("wpUploadBtn");
    if (uploadBtn && fileInput) {
      uploadBtn.onclick = () => fileInput.click();
      fileInput.onchange = async (e) => {
        const file = e.target.files[0];
        e.target.value = "";
        if (!file) return;
        const isVideo = file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|ogv|avi|wmv|3gp)$/i.test(file.name);
        const type = isVideo ? "video" : "image";

        if (isVideo && file.size > 1024 * 1048576) {
          ToastSystem.error("That video is over 1 GB. Try a shorter clip.");
          return;
        }

        uploadBtn.disabled = true;
        const labelEl = uploadBtn.querySelector("span") || uploadBtn;
        const label = labelEl.textContent;
        try {
          const dataUrl = isVideo
            ? await optimiseVideo(file, (p) => (labelEl.textContent = `Optimising ${Math.round(p * 100)}%`))
            : await downscaleImage(file);
          const id = uuid();
          const ref = await StorageManager.putMedia(id, dataUrl);
          rememberWallpaper({ id, type, value: ref, name: file.name });
          settings.backgroundType = type;
          await applyWallpaper(type, ref);
          StorageManager.pruneMedia();
          ToastSystem.success("Wallpaper applied");
          renderSideSheetContent();
        } catch (err) {
          ToastSystem.error(err?.message || "Could not use that file.");
        } finally {
          uploadBtn.disabled = false;
          labelEl.textContent = label;
        }
      };
    }

    const dropZone = $("themeWpControls")?.closest(".st-card");
    if (dropZone && fileInput?.onchange) {
      let depth = 0;
      const hasFile = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
      dropZone.addEventListener("dragenter", (e) => {
        if (!hasFile(e)) return;
        e.preventDefault();
        depth++;
        dropZone.classList.add("is-dropping");
      });
      dropZone.addEventListener("dragover", (e) => {
        if (!hasFile(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      });
      dropZone.addEventListener("dragleave", () => {
        depth = Math.max(0, depth - 1);
        if (!depth) dropZone.classList.remove("is-dropping");
      });
      dropZone.addEventListener("drop", (e) => {
        if (!hasFile(e)) return;
        e.preventDefault();
        depth = 0;
        dropZone.classList.remove("is-dropping");
        const file = [...e.dataTransfer.files].find((f) => /^(image|video)\//.test(f.type) || /\.(heic|heif|avif|mkv|mov|m4v|webm)$/i.test(f.name));
        if (!file) {
          ToastSystem.info("Drop an image or video file");
          return;
        }
        fileInput.onchange({ target: { files: [file], value: "" } });
      });
    }

    const urlBtn = $("wpUrlApplyBtn");
    const urlInp = $("wpUrlInp");
    if (urlBtn && urlInp) {
      urlBtn.onclick = async () => {
        const val = urlInp.value.trim();
        if (!val) {
          ToastSystem.info("Paste an image or video link first");
          return;
        }
        if (!/^https?:\/\//i.test(val)) {
          ToastSystem.error("Use a link that starts with http:// or https://");
          return;
        }

        const isVideo = /\.(mp4|m4v|mov|webm|ogg|ogv)(\?|$)/i.test(val);
        const type = isVideo ? "video" : "image";

        urlBtn.disabled = true;
        try {
          let stored = val;
          let name = "Custom URL";

          if (!isVideo) {
            const local = await localiseImage(val);
            if (local) {
              stored = await StorageManager.putMedia(uuid(), local);
              name = "Saved image";
            }
          }

          rememberWallpaper({ id: uuid(), type, value: stored, name });
          settings.backgroundType = type;
          await applyWallpaper(type, stored, false);
          StorageManager.pruneMedia();
          ToastSystem.success(
            name === "Saved image"
              ? "Wallpaper saved to this device"
              : "Wallpaper applied",
          );
          renderSideSheetContent();

          autoExtractColor(
            stored.startsWith("ref:")
              ? await StorageManager.resolveMedia(stored)
              : val,
            isVideo,
          );
        } catch (err) {
          ToastSystem.error(err?.message || "Could not use that link.");
        } finally {
          urlBtn.disabled = false;
        }
      };
      urlInp.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        e.preventDefault();
        urlBtn.click();
      });
    }

    $("btnImportPresetCode")?.addEventListener("click", () => {
      const val = ($("inpImportPresetCode")?.value || "").trim();
      if (!val) {
        ToastSystem.info("Paste a look code first");
        return;
      }
      importPresetString(val);
    });

    const fileInp = $("inpImportPresetFile");
    $("btnImportPresetFileTrigger")?.addEventListener("click", () =>
      fileInp?.click(),
    );
    if (fileInp) {
      fileInp.onchange = (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (evt) => importPresetString(evt.target.result);
          reader.readAsText(file);
        }
        e.target.value = "";
      };
    }
  }

  function render(settings, data) {
    const overallStrength = Math.round(S.overallStrength(settings));


    const isSolidMode =
      settings.backgroundType === "solid" || !settings.backgroundType;

    const activePreset = settings.preset || "";
    const activeName =
      activePreset === "custom"
        ? "Custom"
        : activePreset === "wallpaper"
          ? "Wallpaper"
          : presetById(activePreset)?.name || "Default";

    const safePreviewColor = (value, fallback) =>
      HEX6.test(value || "") ? value : fallback;
    const previewPair = (base, accent) => `
      <span class="preset-swatch-pair" aria-hidden="true">
        <i class="preset-swatch-dot preset-swatch-base" style="background:${base}"></i>
        <i class="preset-swatch-dot preset-swatch-accent" style="background:${accent}"></i>
      </span>`;
    const currentBase = safePreviewColor(
      settings.solidSeed,
      safePreviewColor(settings.backgroundValue, "var(--page-bg)"),
    );
    const currentAccent = safePreviewColor(
      settings.accentOverride || settings.accentColor,
      "var(--accent-color)",
    );

    const presetBtn = (p) => {
      const full = p ? p.name : "Default";
      const short = p
        ? full.replace(new RegExp("^" + p.group + " "), "")
        : full;
      return `
        <button class="preset-swatch ${activePreset === (p ? p.id : "") ? "selected" : ""}"
                data-preset="${p ? p.id : ""}" aria-pressed="${activePreset === (p ? p.id : "")}"
                title="${escapeHtml(full)}">
          ${previewPair(
            p ? safePreviewColor(p.accent, "var(--page-bg)") : "var(--page-bg)",
            p ? safePreviewColor(p.accent2, p.accent) : "var(--accent-color)",
          )}
          <span class="preset-swatch-name">${escapeHtml(short)}</span>
        </button>`;
    };

    const customChip =
      activePreset === "custom"
        ? `
        <button class="preset-swatch selected" data-preset="" aria-pressed="true" title="Custom">
          ${previewPair(currentBase, currentAccent)}
          <span class="preset-swatch-name">Custom</span>
        </button>`
        : "";


    let html = `
        <div class="st-container">
          <div class="st-accordion is-expanded" data-page="appearance" data-accordion-key="theme and colours">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Custom colours</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card" style="display:flex; flex-direction:column; gap:14px;">
            <div class="st-subgroup">
              <div class="st-subhead">Start from</div>
                <div class="preset-grid">
                  ${customChip || presetBtn(null)}
                  ${
                    settings.backgroundType === "image" ||
                    settings.backgroundType === "video"
                      ? `
                  <button class="preset-swatch ${activePreset === "wallpaper" ? "selected" : ""}" id="btnExtractWallpaper" title="Extract from Wallpaper">
                    ${previewPair(
                      "var(--page-bg)",
                      safePreviewColor(
                        settings.wpExtractedAccent,
                        "var(--accent-color)",
                      ),
                    )}
                    <span class="preset-swatch-name">Wallpaper</span>
                  </button>`
                      : ""
                  }
                </div>
            </div>
            <div class="mynt-mode-seg" role="group" aria-label="Colour mode">
              <button class="mynt-seg-btn ${settings.mode === "light" ? "active" : ""}" data-mode="light" aria-pressed="${settings.mode === "light"}">Light</button>
              <button class="mynt-seg-btn ${settings.mode === "dark" ? "active" : ""}" data-mode="dark" aria-pressed="${settings.mode === "dark"}">Dark</button>
              <button class="mynt-seg-btn ${settings.mode === "system" ? "active" : ""}" data-mode="system" aria-pressed="${settings.mode === "system"}">System</button>
            </div>
            <div class="st-row">
              <label class="st-label" for="stAccentGradientToggle">Two-tone accent</label>
              <input type="checkbox" id="stAccentGradientToggle" ${settings.accentGradient ? "checked" : ""} />
            </div>
            <div class="st-row">
              <label class="st-label" for="stAccent1Picker">Primary accent</label>
              <span class="st-row-tools">
                <button id="stAccentResetBtn" class="et-wp-reset" type="button" title="Reset accent colours" aria-label="Reset accent colours">Reset</button>
                <input type="color" id="stAccent1Picker" class="st-color" value="${effectiveAccent()}" />
              </span>
            </div>
            <div class="st-row"${settings.accentGradient ? "" : ' hidden'} id="stAccent2Row">
              <label class="st-label" for="stAccent2Picker">Secondary accent</label>
              <input type="color" id="stAccent2Picker" class="st-color" value="${HEX6.test(settings.accent2 || "") ? settings.accent2 : effectiveAccent()}" />
            </div>
            <div class="st-row">
              <label class="st-label st-label-stack" for="myntColorPicker"><span>Background</span><span class="st-hint">Used when no wallpaper is set.</span></label>
              <input type="color" id="myntColorPicker" class="st-color"
                     value="${/^#[0-9a-f]{6}$/i.test(settings.solidSeed || "") ? settings.solidSeed : settings.mode === "light" ? "#c7d2fe" : "#090a0f"}" />
            </div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="wallpaper" data-accordion-key="wallpaper source">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Add your own</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <div id="themeWpControls" style="display:flex; flex-direction:column; gap:12px;">
                <div class="st-wallpaper-source-row">
                  <button class="mynt-wp-upload-btn st-action-btn primary" id="wpUploadBtn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    <span>Upload media</span>
                  </button>
                  <span class="st-hint st-wp-drop-hint">Drag a file here, or paste a link</span>
                  <div class="st-wallpaper-url-row">
                    <input type="text" id="wpUrlInp" class="st-input" placeholder="Image or video link" />
                    <button id="wpUrlApplyBtn" class="st-action-btn st-icon-link">Use URL</button>
                  </div>
                </div>

                </div>
              </div>
              </div>
            </div>
          </div>

          <div class="st-accordion is-expanded" data-page="appearance" data-accordion-key="interface background">
            <button class="st-accordion-header" type="button">
              <span class="st-group-title">Background</span>
              <svg class="st-accordion-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </button>
            <div class="st-accordion-body">
              <div class="st-card" style="display:flex; flex-direction:column; gap:14px;">
            ${
              isSolidMode
                ? `
            <div class="st-subgroup">
              <div class="st-subhead">Background depth</div>
              <label class="st-row" style="cursor:pointer; justify-content:flex-start; gap:8px;">
                <input type="checkbox" id="stSolidAmbient" ${settings.solidAmbient !== false ? "checked" : ""} />
                <span class="st-label">Ambient colour wash</span>
              </label>
              <div class="st-hint">Adds a soft glow of your accent colour to a plain background.</div>
            </div>`
                : ""
            }

            <div class="st-subgroup">
              <div class="st-slider-row">
                <div class="se-label"><span>Background strength</span> <span id="stInterfaceOpacityVal" data-slider-val="stInterfaceOpacity" data-slider-suffix="%">${overallStrength}%</span></div>
                <input type="range" class="se-slider" id="stInterfaceOpacity" min="0" max="100" step="1" value="${overallStrength}" />
              </div>
              <div class="st-hint">How solid boards, the search bar and panels are.</div>

            </div>

            <div class="st-subgroup">
              <div class="st-subhead">Performance</div>
              <label class="st-row" style="cursor:pointer; justify-content:flex-start; gap:8px;">
                <input type="checkbox" id="stPerformanceMode" ${settings.performanceMode ? "checked" : ""} />
                <span class="st-label">Performance mode</span>
              </label>
              <div class="st-hint">Less animation and fewer effects. Video wallpapers pause.</div>
            </div>

              </div>
            </div>
          </div>

        </div>
      `;

    return html;
  }

  S.registerTab("theme", {
    render,
    bind: bindThemeEvents,
    autoExtractColor,
    applyPreset,
    applyPresetData,
    generatePresetObject,
    exportPresetCode,
    importPresetString,
  });
})();
