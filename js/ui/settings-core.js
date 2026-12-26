"use strict";

const SettingsRenderer = (() => {
  let activePage = "style";

  let pendingSection = null;

  const PRESETS = [
    {
      id: "eshaal-navy",
      name: "Regal Navy",
      group: "EshaalTab",
      mode: "dark",
      accent: "#ffa1bd",
      accent2: "#f8f1e2",
      seed: "#0a356a",
      ink: "#ffa1bd",
      font: "default",
      radius: null,
    },
    {
      id: "eshaal-blush",
      name: "Blush Pop",
      group: "EshaalTab",
      mode: "light",
      accent: "#ffa1bd",
      accent2: "#0a356a",
      ink: "#0a356a",
      font: "default",
      radius: null,
    },
    {
      id: "pastel-pink",
      name: "Pastel Pink",
      group: "Pastel",
      mode: "light",
      accent: "#f9c8d6",
      accent2: "#f18fae",
      ink: "#7a2743",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-blue",
      name: "Pastel Blue",
      group: "Pastel",
      mode: "light",
      accent: "#bbd6fd",
      accent2: "#7db0f5",
      ink: "#1d4e87",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-red",
      name: "Pastel Red",
      group: "Pastel",
      mode: "light",
      accent: "#fdbdbd",
      accent2: "#f58585",
      ink: "#8a2a2a",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-yellow",
      name: "Pastel Yellow",
      group: "Pastel",
      mode: "light",
      accent: "#ffed80",
      accent2: "#f5cf3d",
      ink: "#6b5310",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-green",
      name: "Pastel Green",
      group: "Pastel",
      mode: "light",
      accent: "#c7e4c7",
      accent2: "#8ec98e",
      ink: "#2c5c36",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-cyan",
      name: "Pastel Cyan",
      group: "Pastel",
      mode: "light",
      accent: "#9cefef",
      accent2: "#4fd4d4",
      ink: "#0f5c60",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-orange",
      name: "Pastel Orange",
      group: "Pastel",
      mode: "light",
      accent: "#ffd8b2",
      accent2: "#f7ac68",
      ink: "#8a4a14",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-purple",
      name: "Pastel Purple",
      group: "Pastel",
      mode: "light",
      accent: "#dac2e8",
      accent2: "#b48fd0",
      ink: "#553277",
      font: "rounded",
      radius: null,
    },
    {
      id: "pastel-silver",
      name: "Pastel Silver",
      group: "Pastel",
      mode: "light",
      accent: "#c6c6c6",
      accent2: "#949494",
      ink: "#3a3a3a",
      font: "grotesk",
      radius: null,
    },

    {
      id: "neon-original",
      name: "Original GX",
      group: "Neon",
      mode: "dark",
      accent: "#fa1e4e",
      accent2: "#ff5c7a",
      seed: "#0f0f13",
      ink: "#ff5c7a",
      font: "default",
      radius: "0px",
    },
    {
      id: "neon-ultraviolet",
      name: "Ultraviolet",
      group: "Neon",
      mode: "dark",
      accent: "#9d4edd",
      accent2: "#00f0ff",
      seed: "#100e17",
      ink: "#c88bff",
      font: "default",
      radius: "0px",
    },
    {
      id: "neon-subzero",
      name: "Subzero",
      group: "Neon",
      mode: "dark",
      accent: "#00e5ff",
      accent2: "#4361ee",
      seed: "#0b1017",
      ink: "#5fe8ff",
      font: "default",
      radius: "0px",
    },
    {
      id: "neon-rose-quartz",
      name: "Rose Quartz",
      group: "Neon",
      mode: "dark",
      accent: "#ff5376",
      accent2: "#c77dff",
      seed: "#140e14",
      ink: "#ff8fa6",
      font: "default",
      radius: "0px",
    },
    {
      id: "neon-frutti",
      name: "Frutti di Mare",
      group: "Neon",
      mode: "dark",
      accent: "#ff2a85",
      accent2: "#00f5d4",
      seed: "#120e16",
      ink: "#5cf2d8",
      font: "default",
      radius: "0px",
    },
    {
      id: "neon-hackerman",
      name: "Hackerman",
      group: "Neon",
      mode: "dark",
      accent: "#00ff66",
      accent2: "#5cff9a",
      seed: "#090e0c",
      ink: "#5cff9a",
      font: "mono",
      radius: "0px",
    },
  ];

  const PRESET_GROUPS = ["Pastel", "Neon"];

  const presetById = (id) => PRESETS.find((p) => p.id === id) || null;

  const HEX6 = /^#[0-9a-f]{6}$/i;

  function liveVar(name, fallback) {
    const v = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return HEX6.test(v) ? v : fallback;
  }

  function effectiveAccent() {
    const s = StorageManager.getSettings();
    if (HEX6.test(s.accentOverride || "")) return s.accentOverride;
    const overMedia =
      s.backgroundType === "image" || s.backgroundType === "video";
    if (overMedia && HEX6.test(s.wpExtractedAccent || ""))
      return s.wpExtractedAccent;
    if (HEX6.test(s.accentColor || "")) return s.accentColor;
    return liveVar("--accent-color", DEFAULT_ACCENT);
  }

  const darkMedia = window.matchMedia("(prefers-color-scheme: dark)");

  const systemDark = () => darkMedia.matches;

  const MAX_WALLPAPERS = 5;

  const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

  const WP_MAX_PX = 3840;

  function rememberWallpaper(wp) {
    const arr = StorageManager.getData().wallpapers;
    const existing = arr.findIndex((w) => w.value === wp.value);
    if (existing >= 0) arr.splice(existing, 1);
    arr.push(wp);
    if (arr.length > MAX_WALLPAPERS) arr.splice(0, arr.length - MAX_WALLPAPERS);
  }

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error("Could not read that file."));
      r.readAsDataURL(file);
    });
  }

  let wallpaperBlob = { key: "", url: "" };

  const wallpaperStore = (() => {
    let db = null;
    const open = () => db || (db = new Promise((resolve, reject) => {
      const req = indexedDB.open("et-wallpaper", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("current");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
    const run = async (mode, fn) => {
      const tx = (await open()).transaction("current", mode);
      const req = fn(tx.objectStore("current"));
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = () => reject(tx.error);
      });
    };
    return {
      get: (key) => run("readonly", (st) => st.get(key)).catch(() => null),
      set: (key, blob) => run("readwrite", (st) => { st.clear(); return st.put(blob, key); }).catch(() => {}),
    };
  })();

  function fitTarget() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const zoom = Math.max(1, (StorageManager.getSettings().wallpaperZoom || 100) / 100);
    const w = Math.round(Math.max(screen.width || innerWidth, innerWidth) * dpr * zoom);
    const h = Math.round(Math.max(screen.height || innerHeight, innerHeight) * dpr * zoom);
    return { w, h, id: `${w}x${h}` };
  }

  const useBlob = (key, blob) => {
    const url = URL.createObjectURL(blob);
    if (wallpaperBlob.url) URL.revokeObjectURL(wallpaperBlob.url);
    wallpaperBlob = { key, url, size: blob.size };
    return url;
  };

  async function fitWallpaper(key, src, fk, target) {
    try {
      const blob = await (await fetch(src)).blob();
      const bitmap = await createImageBitmap(blob);
      const scale = Math.max(target.w / bitmap.width, target.h / bitmap.height);
      if (scale >= 0.87) {
        bitmap.close();
        await wallpaperStore.set(fk, blob);
        return;
      }
      const w = Math.round(bitmap.width * scale);
      const h = Math.round(bitmap.height * scale);
      bitmap.close();
      const small = await createImageBitmap(blob, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(small, 0, 0);
      small.close();
      const out = await canvasBlob(canvas, "image/webp", 0.94);
      canvas.width = canvas.height = 0;
      if (!out) return;
      await wallpaperStore.set(fk, out);
      if (StorageManager.getSettings().backgroundValue !== key) return;
      const url = useBlob(key, out);
      await waitForImagePaint(url);
      const photoBg = $("photo-bg");
      if (photoBg && StorageManager.getSettings().backgroundValue === key) {
        photoBg.style.backgroundImage = `url("${url}")`;
        bakePageBlur();
      }
    } catch {}
  }

  async function wallpaperObjectUrl(value) {
    const key = String(value || "");
    if (wallpaperBlob.key === key && wallpaperBlob.url) return wallpaperBlob.url;
    const target = fitTarget();
    const fk = `fit|${target.id}|${key}`;
    const fitted = await wallpaperStore.get(fk);
    if (fitted instanceof Blob) return useBlob(key, fitted);
    let blob = StorageManager.isMediaRef(key) ? await wallpaperStore.get(key) : null;
    let src = "";
    if (!(blob instanceof Blob)) {
      src = await StorageManager.resolveMedia(value);
      if (!src) return src;
      if (/^data:image\//.test(String(src))) {
        try {
          blob = await (await fetch(src)).blob();
        } catch {
          return src;
        }
      }
    }
    const shown = blob instanceof Blob ? useBlob(key, blob) : src;
    (window.requestIdleCallback || setTimeout)(() => fitWallpaper(key, shown, fk, target), { timeout: 4000 });
    return shown;
  }

  const WP_KEEP_TYPES = /^image\/(webp|avif|gif)$/i;
  const WP_KEEP_BYTES = 12 * 1024 * 1024;
  const WP_LOSSLESS_BYTES = 4 * 1024 * 1024;

  function wallpaperTargetPx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const long = Math.max(screen.width || innerWidth, screen.height || innerHeight) * dpr;
    return Math.min(WP_MAX_PX, Math.max(2560, Math.ceil(long / 128) * 128));
  }

  const canvasBlob = (canvas, type, quality) =>
    new Promise((resolve) => canvas.toBlob((b) => resolve(b && b.type === type ? b : null), type, quality));

  async function downscaleImage(file) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("This browser can't read that image format. Save it as JPG, PNG or WebP and try again.");
    }
    const long = Math.max(bitmap.width, bitmap.height);
    const target = wallpaperTargetPx();
    const keep = long <= target && file.size <= WP_KEEP_BYTES && WP_KEEP_TYPES.test(file.type);
    if (keep) {
      bitmap.close();
      return readAsDataUrl(file);
    }
    const scale = Math.min(1, target / long);
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    let source = bitmap;
    if (scale < 1) {
      try {
        source = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
        bitmap.close();
      } catch {
        source = bitmap;
      }
    }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const wide = window.matchMedia?.("(color-gamut: p3)").matches;
      let ctx = null;
      try {
        ctx = canvas.getContext("2d", { colorSpace: wide ? "display-p3" : "srgb" });
      } catch {}
      ctx = ctx || canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, w, h);
      const lossless = await canvasBlob(canvas, "image/webp", 1);
      const out = lossless && lossless.size <= WP_LOSSLESS_BYTES
        ? lossless
        : (await canvasBlob(canvas, "image/webp", 0.92)) || (await canvasBlob(canvas, "image/jpeg", 0.92));
      if (!out) throw new Error("Could not process that image.");
      return readAsDataUrl(out);
    } finally {
      source.close?.();
    }
  }

  const VIDEO_TYPES = ["video/webm;codecs=av01,opus", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  const MAX_VIDEO_SECONDS = 90;

  async function optimiseVideo(file, onProgress) {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.playsInline = true;
    video.src = url;
    try {
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(new Error("This browser can't play that video format. Save it as MP4 (H.264) or WebM and try again."));
      });
      if (!video.videoWidth) throw new Error("This browser can't play that video format. Save it as MP4 (H.264) or WebM and try again.");
      const target = fitTarget();
      const scale = Math.min(1, Math.max(target.w / video.videoWidth, target.h / video.videoHeight), 2560 / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round((video.videoWidth * scale) / 2) * 2;
      const h = Math.round((video.videoHeight * scale) / 2) * 2;
      const mime = VIDEO_TYPES.find((t) => window.MediaRecorder?.isTypeSupported?.(t));
      const alreadyLight = /webm/i.test(file.type) && scale >= 0.98 && file.size <= MAX_VIDEO_BYTES;
      if (!mime || alreadyLight) {
        if (file.size > MAX_VIDEO_BYTES) throw new Error(`That video is ${(file.size / 1048576).toFixed(0)} MB. The limit is ${MAX_VIDEO_BYTES / 1048576} MB.`);
        return readAsDataUrl(file);
      }
      const duration = Math.min(MAX_VIDEO_SECONDS, Number.isFinite(video.duration) ? video.duration : MAX_VIDEO_SECONDS);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { alpha: false });
      const stream = canvas.captureStream(30);
      let audio = null;
      try {
        audio = new AudioContext();
        const dest = audio.createMediaStreamDestination();
        audio.createMediaElementSource(video).connect(dest);
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {}
      const bits = Math.round(Math.min(12e6, Math.max(1.5e6, w * h * 30 * 0.08)));
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bits, audioBitsPerSecond: 96000 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((resolve) => (rec.onstop = resolve));
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        if (rec.state !== "inactive") rec.stop();
        video.pause();
      };
      const draw = () => {
        if (stopped) return;
        ctx.drawImage(video, 0, 0, w, h);
        onProgress?.(Math.min(1, video.currentTime / duration));
        if (video.currentTime >= duration || video.ended) return stop();
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(draw);
        else requestAnimationFrame(draw);
      };
      video.onended = stop;
      video.currentTime = 0;
      rec.start(1000);
      await video.play();
      draw();
      await done;
      audio?.close().catch(() => {});
      const out = new Blob(chunks, { type: mime.split(";")[0] });
      if (!out.size) throw new Error("Could not convert that video.");
      const best = out.size < file.size || file.size > MAX_VIDEO_BYTES ? out : file;
      if (best.size > MAX_VIDEO_BYTES) throw new Error(`That video is still ${(best.size / 1048576).toFixed(0)} MB after optimising. Try a shorter clip.`);
      return readAsDataUrl(best);
    } finally {
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    }
  }

  const MAX_REMOTE_BYTES = 25 * 1024 * 1024;

  async function localiseImage(url) {
    try {
      const res = await fetch(url, { credentials: "omit", redirect: "follow" });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!/^image\//i.test(blob.type)) return null;
      if (blob.size > MAX_REMOTE_BYTES) return null;
      return await downscaleImage(blob);
    } catch {
      return null;
    }
  }

  async function localiseAllRemoteWallpapers() {
    try {
      const data = StorageManager.getData();
      if (!data || !Array.isArray(data.wallpapers)) return;
      for (const wp of data.wallpapers) {
        if (
          wp.type === "image" &&
          typeof wp.value === "string" &&
          /^https?:\/\//i.test(wp.value)
        ) {
          const oldVal = wp.value;
          const local = await localiseImage(oldVal);
          if (local) {
            const stored = await StorageManager.putMedia(uuid(), local);
            wp.value = stored;
            const settings = StorageManager.getSettings();
            if (settings.backgroundValue === oldVal) {
              settings.backgroundValue = stored;
              const photoBg = $("photo-bg");
              if (photoBg)
                photoBg.style.backgroundImage = `url("${String(local).replace(/"/g, "%22")}")`;
            }
            StorageManager.save();
            StorageManager.pruneMedia();
          }
        }
      }
    } catch {}
  }

  const TAB_SCRIPTS = {
    theme: "js/ui/settings-theme.js",
    widgets: "js/ui/settings-widgets.js",
    search: "js/ui/settings-search.js",
    data: "js/ui/settings-data.js",
    help: "js/ui/settings-help.js",
    support: "js/ui/settings-support.js",
  };
  const tabModules = Object.create(null);
  const tabPromises = Object.create(null);

  let renderToken = 0;

  function registerTab(name, mod) {
    tabModules[name] = mod;
  }

  function loadTab(name) {
    if (tabModules[name]) return Promise.resolve(tabModules[name]);
    if (tabPromises[name]) return tabPromises[name];

    const src = TAB_SCRIPTS[name];
    if (!src) return Promise.reject(new Error("Unknown settings tab: " + name));

    tabPromises[name] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = () => {
        if (tabModules[name]) resolve(tabModules[name]);
        else reject(new Error(name + " did not register"));
      };
      script.onerror = () => reject(new Error("Could not load " + src));
      document.head.appendChild(script);
    });

    tabPromises[name].catch(() => {
      delete tabPromises[name];
    });
    return tabPromises[name];
  }

  function init() {
    initSideSheet();
    document.addEventListener("et:view-changed", () => {
      if (!$("sidesheetOverlay")?.classList.contains("open")) return;
      renderSettingsNav($("settingsSearch")?.value || "");
      if (!pageVisible(activePage)) goToPage(contextPage());
      else if (["surfaces", "presets"].includes(activePage)) renderSideSheetContent();
    });
    setTimeout(localiseAllRemoteWallpapers, 200);

    darkMedia.addEventListener("change", () => {
      const s = StorageManager.getSettings();
      if (s.mode === "system") {
        applyTheme();
      }
    });
  }

  const PAGE_SOURCES = {
    appearance: { id: "appearance", tabs: ["theme", "widgets"] },
    wallpaper: { id: "wallpaper", tabs: ["theme", "widgets"] },
    search: { id: "search", tabs: ["search"] },
  };

  const CUSTOMIZE_ALIASES = {
    appearance: "style",
    theme: "style",
    wallpaper: "wallpaper",
    home: "widgets",
    widgets: "widgets",
    customize: "style",
  };

  const PAGES = [
    {
      group: "",
      items: [{ id: "quick", label: "Start", tabs: [], find: "start quick overview" }],
    },
    {
      group: "Look & feel",
      items: [
        {
          id: "style",
          label: "Appearance",
          tabs: [],
          find: "theme light dark system auto mode accent colour color two-tone secondary base background scheme corner radius rounded sharp font typeface ambient wash",
        },
        { id: "wallpaper", label: "Wallpaper", tabs: [], find: "photo image video upload wallpaper background blur dim crop fit zoom" },
        { id: "surfaces", label: "Effects", tabs: [], find: "strength opacity transparency background top bar panels performance animation rotation effects interface" },
        { id: "presets", label: "Presets", tabs: [], find: "preset look theme layout gradient save share import reset" },
      ],
    },
    {
      group: "Your pages",
      items: [
        { id: "widgets", label: "Home widgets", tabs: [], find: "clock time date day AM PM greeting name weather tasks todos to-dos font size colour color shadow position rotation alignment visibility gmail mail email" },
        { id: "topbar", label: "Top bar", tabs: [], find: "top bar shortcuts menu bar gmail mail library focus timer palette workspaces boards" },
        { id: "boards", label: "Boards", tabs: [], find: "board width columns colour color background opacity" },
        { id: "notes", label: "Notepad", tabs: [], find: "notepad notes todos to-dos checklist clipboard snippets prompts text size background colour color opacity" },
      ],
    },
    {
      group: "Backup & support",
      items: [
        {
          id: "data",
          label: "Data & backup",
          tabs: ["data"],
          find: "export import csv json bookmarks raindrop restore backup reminder daily weekly monthly duplicates repair wallpaper cache clear boards wipe delete everything factory danger reset",
        },
        {
          id: "privacy",
          label: "Privacy",
          tabs: ["data"],
          find: "favicons web icons remote tracking permissions",
        },
        {
          id: "help",
          label: "Help & support",
          tabs: ["help", "support"],
          find: "guide how to shortcuts keyboard discord instagram contact feedback bug",
        },
      ],
    },
  ];

  const TAB_TO_PAGE = {
    search: "search",
    data: "data",
    help: "help",
    support: "help",
  };

  const PAGE_SECTION_ORDER = {
    appearance: [
      "theme and colours",
      "general appearance",
      "interface background",
    ],

    data: ["sync", "data management", "import bookmarks", "maintenance", "danger zone"],
  };

  const allPages = () => PAGES.flatMap((g) => g.items);
  const widgetSubPages = () =>
    (window.ControlDock?.widgetPages?.() || []).map((w) => ({ id: `widget:${w.id}`, label: w.label, tabs: [], find: w.label.toLowerCase() + (w.id === "navSearch" ? " search engines engine default google duckduckgo bing brave yahoo chatgpt perplexity" : ""), sub: true }));
  const pageById = (id) => String(id || "").startsWith("widget:")
    ? widgetSubPages().find((p) => p.id === id)
    : allPages().find((p) => p.id === id);
  const contextPage = () => document.body.classList.contains("view-boards") ? "boards"
    : document.body.classList.contains("view-notes") ? "notes" : "widgets";
  const pageVisible = (id) => String(id || "").startsWith("widget:")
    ? contextPage() === "widgets" && !!pageById(id)
    : id === "wallpaper"
      ? ["image", "video"].includes(StorageManager.getSettings().backgroundType)
    : id === "search"
      ? !(contextPage() === "widgets" && pageById("widget:navSearch"))
      : !["widgets", "boards", "notes"].includes(id) || id === contextPage();

  const NAV_ICON_PATHS = {
    style: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a6 6 0 0 0 6-6c0-4.4-4.5-8.6-10-8.6z"/>',
    wallpaper: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    surfaces: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    presets: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    widgets: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    boards: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
    notes: '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.4z"/><path d="M13 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    privacy: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    topbar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',
    quick: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
  };
  const navIcon = (it) => {
    if (String(it.id).startsWith("widget:")) {
      const raw = window.ControlDock?.widgetIcon?.(it.id.slice(7));
      if (raw) return raw.replace(/<svg[^>]*>/, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">');
    }
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICON_PATHS[it.id] || NAV_ICON_PATHS.dot}</svg>`;
  };
  const NAV_FOLD_KEY = "et-set-nav-folded";
  const foldedGroups = () => {
    try {
      return new Set(JSON.parse(localStorage.getItem(NAV_FOLD_KEY) || "[]"));
    } catch {
      return new Set();
    }
  };
  function toggleNavGroup(name) {
    const set = foldedGroups();
    if (set.has(name)) set.delete(name);
    else set.add(name);
    try {
      localStorage.setItem(NAV_FOLD_KEY, JSON.stringify([...set]));
    } catch {}
    const group = [...document.querySelectorAll("#settingsNav .et-set-nav-group")].find((g) => g.querySelector(".et-set-nav-group-title")?.dataset.navGroup === name);
    if (!group || group.classList.contains("is-current")) return;
    const folded = set.has(name);
    group.classList.toggle("is-folded", folded);
    group.querySelector(".et-set-nav-group-title")?.setAttribute("aria-expanded", String(!folded));
  }

  function renderSettingsNav(filter = "") {
    const nav = $("settingsNav");
    if (!nav) return;
    const q = filter.trim().toLowerCase();

    const match = (it, group) =>
      !q ||
      it.label.toLowerCase().includes(q) ||
      group.toLowerCase().includes(q) ||
      (it.find || "").includes(q);

    const groups = PAGES.map((g) => ({
      ...g,
      items: g.items.flatMap((it) => it.id === "widgets" && q ? [it, ...widgetSubPages()] : [it])
        .filter((it) => pageVisible(it.id) && match(it, g.group)),
    })).filter((g) => g.items.length);

    if (!groups.length) {
      setSafeHTML(
        nav,
        `<p class="et-set-nav-empty">Nothing matches &ldquo;${escapeHtml(filter.trim())}&rdquo;.</p>`,
      );
      return;
    }

    const folded = q ? new Set() : foldedGroups();
    setSafeHTML(
      nav,
      groups
        .map((g) => {
          const current = g.items.some((it) => it.id === activePage);
          const open = current || !folded.has(g.group);
          return `
        <div class="et-set-nav-group${g.group ? "" : " is-solo"}${current ? " is-current" : ""}${open ? "" : " is-folded"}">
          ${g.group ? `<button type="button" class="et-set-nav-group-title" data-nav-group="${escapeHtml(g.group)}" aria-expanded="${open}">${escapeHtml(g.group)}</button>` : ""}
          <div class="et-set-nav-items">
          ${g.items
            .map(
              (it) => `<button type="button" class="et-set-nav-item${it.sub ? " is-sub" : ""}" data-page="${it.id}"><span class="et-set-nav-icon">${navIcon(it)}</span><span class="et-set-nav-label">${escapeHtml(it.label)}</span></button>`,
            )
            .join("")}
          </div>
        </div>`;
        })
        .join(""),
    );
    markActiveNavItem();
  }

  function goToPage(id) {
    const page = pageById(id);
    if (!page || !pageVisible(id)) return;
    closeColorPopover();
    releaseExternal();
    rememberSettingsScroll(activePage);
    activePage = id;
    const settings = StorageManager.getSettings();
    settings.lastSettingsPage = id;
    StorageManager.saveSettings();
    markActiveNavItem();
    renderSideSheetContent(false);
  }

  const QUICK_GROUPS = [
    ["Look", ["style", "wallpaper", "surfaces", "presets"]],
    ["Your pages", ["widgets", "topbar", "boards", "notes"]],
    ["Your data", ["data", "help"]],
  ];
  const QUICK_CARDS = [
    { id: "style", text: "Accent colour, corners and font" },
    { id: "wallpaper", text: "Your picture or video, blur and dimming" },
    { id: "surfaces", text: "Top bar style, panel and animation" },
    { id: "presets", text: "Ready-made looks in one click" },
    { id: "widgets", text: "Clock, greeting, search, links and tasks" },
    { id: "boards", text: "Board size, columns and colours" },
    { id: "notes", text: "Notes, tasks and snippets" },
    { id: "topbar", text: "What sits on the bar or in the menu" },
    { id: "data", text: "Sync, backup and importing bookmarks" },
    { id: "help", text: "Shortcuts, guides and contact" },
  ];

  function renderQuickPage(body) {
    const card = (id) => {
      const c = QUICK_CARDS.find((x) => x.id === id);
      const p = pageById(id);
      if (!c || !p || !pageVisible(id)) return "";
      return `<button type="button" class="et-quick-card" data-quick="${id}"><span class="et-set-nav-icon">${navIcon(p)}</span><span><strong>${escapeHtml(p.label)}</strong><small>${escapeHtml(c.text)}</small></span></button>`;
    };
    const mode = StorageManager.getSettings().mode;
    const modes = [["light", "Light"], ["dark", "Dark"], ["system", "Auto"]]
      .map(([v, t]) => `<button type="button" class="mynt-seg-btn${mode === v ? " active" : ""}" data-quick-mode="${v}" aria-pressed="${mode === v}">${t}</button>`)
      .join("");
    const groups = QUICK_GROUPS.map(([title, ids]) => {
      const cards = ids.map(card).join("");
      return cards ? `<h3 class="et-quick-title">${title}</h3><div class="et-quick-grid">${cards}</div>` : "";
    }).join("");
    setSafeHTML(body, `<div class="et-settings-page-heading"><h2>Start</h2><p>Pick what you want to change, or search above.</p></div><div class="et-quick-mode st-corner-seg" role="group" aria-label="Colour mode">${modes}</div>${groups}`);
    body.querySelectorAll("[data-quick]").forEach((btn) => btn.addEventListener("click", () => goToPage(btn.dataset.quick)));
    body.querySelectorAll("[data-quick-mode]").forEach((btn) => btn.addEventListener("click", () => {
      setMode(btn.dataset.quickMode);
      renderQuickPage(body);
    }));
    body.scrollTop = 0;
  }

  function markActiveNavItem() {
    $$("#settingsNav .et-set-nav-group").forEach((group) => {
      const items = [...group.querySelectorAll(".et-set-nav-item")];
      const at = items.findIndex((el) => el.dataset.page === activePage);
      group.classList.toggle("is-current", at >= 0);
      if (at >= 0) {
        group.classList.remove("is-folded");
        group.querySelector(".et-set-nav-group-title")?.setAttribute("aria-expanded", "true");
      }
      items.forEach((el, i) => el.classList.toggle("is-before", at >= 0 && i < at));
    });
    $$("#settingsNav .et-set-nav-item").forEach((el) => {
      const on = el.dataset.page === activePage;
      el.classList.toggle("is-active", on);
      if (on) el.setAttribute("aria-current", "true");
      else el.removeAttribute("aria-current");
    });
    showActiveNavItem();
  }

  function showActiveNavItem() {
    const nav = $("settingsNav");
    const el = nav?.querySelector(".et-set-nav-item.is-active");
    if (!el || nav.scrollWidth <= nav.clientWidth) return;
    const box = nav.getBoundingClientRect();
    const item = el.getBoundingClientRect();
    nav.scrollLeft += item.left - box.left - (box.width - item.width) / 2;
  }

  function initSideSheet() {
    const overlay = $("sidesheetOverlay");
    const closeBtn = $("sidesheetCloseBtn");
    const topBtn = $("topSettingsBtn");

    if (topBtn) topBtn.addEventListener("click", () => openSideSheet(null));
    if (closeBtn) closeBtn.addEventListener("click", closeSideSheet);

    if (overlay) {
      let pop = null;
      let popInput = null;

      const hsvToHex = (h, sat, val) => {
        const f = (n) => {
          const k = (n + h / 60) % 6;
          const v = val - val * sat * Math.max(0, Math.min(k, 4 - k, 1));
          return Math.round(v * 255);
        };
        return Contrast.toHex({ r: f(5), g: f(3), b: f(1) });
      };

      const hexToHsv = (hex) => {
        const { r, g, b } = Contrast.toRgb(hex);
        const max = Math.max(r, g, b) / 255;
        const min = Math.min(r, g, b) / 255;
        const d = max - min;
        let h = 0;
        if (d) {
          if (max === r / 255) h = ((g - b) / 255 / d) % 6;
          else if (max === g / 255) h = (b - r) / 255 / d + 2;
          else h = (r - g) / 255 / d + 4;
          h *= 60;
          if (h < 0) h += 360;
        }
        return { h, s: max ? d / max : 0, v: max };
      };

      const closeHooks = [];
      const closePop = () => {
        while (closeHooks.length) closeHooks.pop()();
        document.body.classList.remove("is-eyedropping");
        overlay.classList.remove("is-picker-preview", "is-sampling", "is-live", "is-sampling-settings");
        const finishedInput = popInput;
        if (pop && popInput) rememberColor(popInput.value);
        document.querySelector(".st-loupe")?.remove();
        pop?.remove();
        pop = null;
        popInput = null;
        if (finishedInput?.isConnected) finishedInput.dispatchEvent(new Event("change", { bubbles: true }));
      };
      closeColorPopover = closePop;

      const commitColor = (hex) => {
        if (!popInput || !HEX6_RE.test(hex)) return;
        popInput.value = hex.toLowerCase();
        popInput.dispatchEvent(new Event("input", { bubbles: true }));
      };

      function openPop(input) {
        closePop();
        closeHooks.length = 0;
        popInput = input;
        let { h, s: sat, v: val } = hexToHsv(input.value);

        pop = document.createElement("div");
        pop.className = "st-picker";
        const targetLabel = ({ clockColor: "Time colour", dayColor: "Day colour", dateColor: "Date colour", greetingColor: "Greeting colour", weatherColor: "Weather colour", tasksColor: "Tasks colour", boardsBackground: "Boards background", notesBackground: "Notes background", notesBannerColor: "Banner colour", tasksBackground: "Tasks background", searchBackground: "Search bar background", topbarBackground: "Top bar background", clockGradFrom: "Gradient start", clockGradTo: "Gradient end" })[input.dataset.colour]
          || input.closest(".st-row")?.querySelector(".st-label")?.textContent.trim()
          || input.getAttribute("aria-label") || "Colour";
        pop.setAttribute("role", "dialog");
        pop.setAttribute("aria-label", `${targetLabel} picker`);
        setSafeHTML(
          pop,
          '<div class="st-picker-head">' +
            '<span class="st-picker-title">Colour</span>' +
            '<button type="button" class="st-picker-close" aria-label="Close">&#10005;</button>' +
            "</div>" +
            '<div class="st-picker-area" tabindex="0" role="slider" aria-label="Saturation and brightness"><span class="st-picker-thumb"></span></div>' +
            '<input type="range" class="st-picker-hue" min="0" max="359" step="1" aria-label="Hue" />' +
            '<div class="st-picker-foot">' +
            '<span class="st-picker-preview"></span>' +
            '<input type="text" class="st-picker-hex" maxlength="7" spellcheck="false" aria-label="Hex colour" />' +
            '<button type="button" class="st-picker-drop" title="Pick a colour: click, or drag this onto what you want" aria-label="Pick a colour from the page">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="m2 22 1.5-1.5h3l8-8"/><path d="M3.5 20.5v-3l8-8"/>' +
            '<path d="m14.5 6.5 3.2-3.2a2.1 2.1 0 1 1 3 3L17.5 9.5l.5.5a2 2 0 0 1-2.8 2.8l-4-4A2 2 0 0 1 14 6l.5.5Z"/></svg></button>' +
            "</div>" +
            '<div class="st-picker-recent"></div>' +
            '<div class="st-picker-scope" role="group" aria-label="Pick a colour from">' +
            '<span>Pick from</span><button type="button" data-pick-source="page" aria-pressed="true">Page</button>' +
            '<button type="button" data-pick-source="settings" aria-pressed="false">Settings</button></div>' +
            '<button type="button" class="st-picker-page-preview" aria-pressed="false">Preview page</button>' +
            '<p class="st-picker-hint">Use the eyedropper, then click a colour. Escape cancels.</p>',
        );
        pop.querySelector(".st-picker-title").textContent = targetLabel;

        const area = pop.querySelector(".st-picker-area");
        const thumb = pop.querySelector(".st-picker-thumb");
        const hue = pop.querySelector(".st-picker-hue");
        const hexField = pop.querySelector(".st-picker-hex");
        const preview = pop.querySelector(".st-picker-preview");
        const recent = pop.querySelector(".st-picker-recent");
        let sampleSource = "page";
        let pagePreview = false;
        const previewButton = pop.querySelector(".st-picker-page-preview");
        const setPagePreview = (on) => {
          pagePreview = on;
          overlay.classList.toggle("is-picker-preview", on);
          previewButton.setAttribute("aria-pressed", String(on));
          previewButton.textContent = on ? "Show Settings" : "Preview page";
        };
        previewButton.addEventListener("click", () => setPagePreview(!pagePreview));
        pop.querySelectorAll("[data-pick-source]").forEach((button) => button.addEventListener("click", () => {
          sampleSource = button.dataset.pickSource;
          pop.querySelectorAll("[data-pick-source]").forEach((choice) => choice.setAttribute("aria-pressed", String(choice === button)));
          if (sampleSource === "settings") setPagePreview(false);
          const drop = pop.querySelector(".st-picker-drop");
          drop.title = `Pick a colour from ${sampleSource === "settings" ? "Settings" : "the page"}`;
          drop.setAttribute("aria-label", drop.title);
        }));

        const paint = (apply = true) => {
          const value = hsvToHex(h, sat, val);
          area.style.setProperty("--hue", hsvToHex(h, 1, 1));
          thumb.style.left = `${sat * 100}%`;
          thumb.style.top = `${(1 - val) * 100}%`;
          thumb.style.background = value;
          preview.style.background = value;
          hue.value = String(Math.round(h));
          if (document.activeElement !== hexField) hexField.value = value;
          if (apply) commitColor(value);
        };

        recent.replaceChildren(
          ...recentColors().map((c) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "st-recent-swatch";
            b.style.background = c;
            b.title = `Use ${c}`;
            b.setAttribute("aria-label", `Use colour ${c}`);
            b.addEventListener("click", () => {
              ({ h, s: sat, v: val } = hexToHsv(c));
              paint();
            });
            return b;
          }),
        );

        const fromPointer = (e) => {
          const r = area.getBoundingClientRect();
          sat = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
          val = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
          paint();
        };
        area.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          area.setPointerCapture(e.pointerId);
          fromPointer(e);
        });
        area.addEventListener("pointermove", (e) => {
          if (e.buttons) fromPointer(e);
        });
        area.addEventListener("keydown", (e) => {
          const step = e.shiftKey ? 0.1 : 0.02;
          if (e.key === "ArrowRight") sat = Math.min(1, sat + step);
          else if (e.key === "ArrowLeft") sat = Math.max(0, sat - step);
          else if (e.key === "ArrowUp") val = Math.min(1, val + step);
          else if (e.key === "ArrowDown") val = Math.max(0, val - step);
          else return;
          e.preventDefault();
          paint();
        });
        hue.addEventListener("input", () => {
          h = +hue.value;
          paint();
        });
        hexField.addEventListener("input", () => {
          const v = hexField.value.trim().replace(/^#?/, "#");
          if (!HEX6_RE.test(v)) return;
          ({ h, s: sat, v: val } = hexToHsv(v));
          paint();
        });
        pop.querySelector(".st-picker-close").addEventListener("click", closePop);

        const sampleCanvas = document.createElement("canvas");
        sampleCanvas.width = 0;
        sampleCanvas.height = 0;
        const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
        const SAMPLE_K = 0.25;
        let samplePx = null;
        let samplePainted = false;
        let hasWallpaper = false;
        let blurPx = 0;

        const paintSampleCanvas = async () => {
          if (samplePainted && hasWallpaper) return;
          samplePainted = true;
          hasWallpaper = false;
          const bg = $("photo-bg");
          const src = /^url\("(.*)"\)$/.exec(bg?.style.backgroundImage || "")?.[1];
          const s = StorageManager.getSettings();
          blurPx = parseFloat(getComputedStyle(bg || document.body).filter.replace(/[^\d.]/g, "")) || 0;
          if (!src) return;
          try {
            const img = new Image();
            const ready = new Promise((res, rej) => {
              img.onload = res;
              img.onerror = rej;
            });
            img.src = src;
            if (!img.complete) await ready;
            const w = Math.max(1, Math.round(innerWidth * SAMPLE_K));
            const h = Math.max(1, Math.round(innerHeight * SAMPLE_K));
            sampleCanvas.width = w;
            sampleCanvas.height = h;
            const zoom = (s.wallpaperZoom || 100) / 100;
            const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
            const dw = img.naturalWidth * cover * zoom;
            const dh = img.naturalHeight * cover * zoom;
            const px = ((s.wallpaperPosX ?? 50) - 50) / 100;
            const py = ((s.wallpaperPosY ?? 50) - 50) / 100;
            sampleCtx.drawImage(img, (w - dw) / 2 - px * w, (h - dh) / 2 - py * h, dw, dh);
            samplePx = sampleCtx.getImageData(0, 0, w, h).data;
            hasWallpaper = true;
          } catch {
            sampleCanvas.width = 0;
            samplePx = null;
            samplePainted = false;
          }
        };

        const rgbOf = (value) => {
          const raw = String(value);
          const parts = raw.match(/[\d.]+/g);
          if (!parts || parts.length < 3) return null;
          const scale = /^color\(/i.test(raw.trim()) ? 255 : 1;
          return {
            r: +parts[0] * scale,
            g: +parts[1] * scale,
            b: +parts[2] * scale,
            a: parts[3] === undefined ? 1 : +parts[3],
          };
        };

        const layerColor = (node) => {
          const cs = getComputedStyle(node);
          if (cs.display === "none" || cs.visibility === "hidden") return null;
          const c = rgbOf(cs.backgroundColor);
          if (!c) return null;
          c.a *= parseFloat(cs.opacity);
          return c.a > 0.01 ? c : null;
        };

        const over = (top, base) => ({
          r: top.r * top.a + base.r * (1 - top.a),
          g: top.g * top.a + base.g * (1 - top.a),
          b: top.b * top.a + base.b * (1 - top.a),
          a: 1,
        });

        const BACKDROP = new Set(["photo-bg", "video-bg", "wallpaper-overlay", "wallpaper-vignette"]);
        const isBackdrop = (node) =>
          node === document.body ||
          BACKDROP.has(node.id) ||
          node.classList?.contains("app") ||
          node.classList?.contains("et-view");

        const wallpaperAt = (x, y) => {
          if (!hasWallpaper) return null;
          if (!samplePx) return null;
          const step = blurPx > 1 ? Math.max(1, Math.round(Math.min(12, blurPx) * SAMPLE_K)) : 0;
          x *= SAMPLE_K;
          y *= SAMPLE_K;
          let r = 0;
          let g = 0;
          let b = 0;
          let n = 0;
          for (let dy = -step; dy <= step; dy += step || 1) {
            for (let dx = -step; dx <= step; dx += step || 1) {
              const sx = Math.min(sampleCanvas.width - 1, Math.max(0, Math.round(x + dx)));
              const sy = Math.min(sampleCanvas.height - 1, Math.max(0, Math.round(y + dy)));
              const o = (sy * sampleCanvas.width + sx) * 4;
              r += samplePx[o];
              g += samplePx[o + 1];
              b += samplePx[o + 2];
              n += 1;
              if (!step) break;
            }
            if (!step) break;
          }
          return { r: r / n, g: g / n, b: b / n, a: 1 };
        };

        const baseColor = (x, y) => {
          let base = wallpaperAt(x, y);
          if (!base) {
            for (const node of [$("photo-bg"), document.body, document.documentElement]) {
              const c = node && layerColor(node);
              if (c && c.a > 0.01) {
                base = c;
                break;
              }
            }
          }
          if (!base) base = { r: 20, g: 21, b: 26, a: 1 };
          for (const id of ["wallpaper-overlay", "wallpaper-vignette"]) {
            const layer = $(id);
            const tint = layer && layerColor(layer);
            if (tint) base = over(tint, base);
          }
          return base;
        };

        const inkMetrics = document.createElement("canvas").getContext("2d");

        const inkBandOf = (el) => {
          const cs = getComputedStyle(el);
          const size = parseFloat(cs.fontSize) || 16;
          try {
            inkMetrics.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const m = inkMetrics.measureText("Hxg");
            const up = m.actualBoundingBoxAscent;
            const down = m.actualBoundingBoxDescent;
            if (up > 0) return (up + down) / 2;
          } catch {}
          return size * 0.36;
        };

        const inkAt = (el, x, y) => {
          const svg = el.closest?.("svg");
          if (svg) {
            const cs = getComputedStyle(el.tagName === "svg" ? el : el);
            const paint = cs.stroke !== "none" ? cs.stroke : cs.fill;
            const c = rgbOf(paint);
            if (c && c.a > 0.01) {
              c.a *= parseFloat(getComputedStyle(svg).opacity);
              return c;
            }
          }
          for (const node of el.childNodes || []) {
            if (node.nodeType !== 3 || !node.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            const band = inkBandOf(el);
            for (const r of range.getClientRects()) {
              const mid = (r.top + r.bottom) / 2;
              const top = mid - band;
              const bottom = mid + band;
              if (x >= r.left && x <= r.right && y >= top && y <= bottom) {
                const cs = getComputedStyle(el);
                const c = rgbOf(cs.color);
                if (!c) return null;
                c.a *= parseFloat(cs.opacity);
                return c.a > 0.01 ? c : null;
              }
            }
          }
          return null;
        };

        const sampleAt = (x, y) => {
          const el = document.elementFromPoint(x, y);
          if (!el) return null;
          const stack = [];
          for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
            if (isBackdrop(node)) break;
            const c = layerColor(node);
            if (c) {
              stack.push(c);
              if (c.a > 0.995) break;
            }
          }
          let color =
            stack.length && stack[stack.length - 1].a > 0.995
              ? stack.pop()
              : baseColor(x, y);
          for (let i = stack.length - 1; i >= 0; i -= 1) color = over(stack[i], color);
          const ink = inkAt(el, x, y);
          if (ink) color = over(ink, color);
          return Contrast.toHex({
            r: Math.round(color.r),
            g: Math.round(color.g),
            b: Math.round(color.b),
          });
        };

        const loupe = document.createElement("div");
        loupe.className = "st-loupe";
        loupe.hidden = true;
        document.body.append(loupe);

        let armed = null;

        const disarm = (restore) => {
          if (!armed) return;
          document.removeEventListener("pointermove", armed.move, true);
          document.removeEventListener("pointerdown", armed.pick, true);
          document.removeEventListener("keydown", armed.key, true);
          armed = null;
          document.body.classList.remove("is-eyedropping");
          loupe.hidden = true;
          overlay.classList.remove("is-sampling", "is-live", "is-sampling-settings");
          pop?.classList.remove("is-hidden");
          dropBtn?.classList.remove("is-armed");
          if (restore) {
            ({ h, s: sat, v: val } = hexToHsv(restore));
            paint(false);
          }
        };

        const armSampling = () => {
          if (armed) {
            disarm(armed.startHex);
            return;
          }
          if (sampleSource === "settings") setPagePreview(false);
          paintSampleCanvas();
          const startHex = hsvToHex(h, sat, val);
          dropBtn?.classList.add("is-armed");
          document.body.classList.add("is-eyedropping");
          overlay.classList.add("is-sampling");
          overlay.classList.toggle("is-live", sampleSource === "page");
          overlay.classList.toggle("is-sampling-settings", sampleSource === "settings");
          pop.classList.add("is-hidden");
          let lastRead = 0;

          const move = (ev) => {
            const { clientX: x, clientY: y } = ev;
            loupe.hidden = false;
            loupe.style.left = `${x + 18}px`;
            loupe.style.top = `${y + 18}px`;
            const now = performance.now();
            if (now - lastRead < 16) return;
            lastRead = now;
            const hex = sampleAt(x, y);
            if (!hex) return;
            loupe.style.background = hex;
            loupe.dataset.hex = hex.toUpperCase();
            ({ h, s: sat, v: val } = hexToHsv(hex));
            paint(false);
          };

          const pick = (ev) => {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            const swallowClick = (click) => { click.preventDefault(); click.stopImmediatePropagation(); };
            const cleanupClick = () => {
              document.removeEventListener("click", swallowClick, true);
              document.removeEventListener("pointerup", afterPointerUp, true);
              document.removeEventListener("pointercancel", cleanupClick, true);
            };
            const afterPointerUp = () => setTimeout(cleanupClick, 0);
            document.addEventListener("click", swallowClick, { capture: true, once: true });
            document.addEventListener("pointerup", afterPointerUp, { capture: true, once: true });
            document.addEventListener("pointercancel", cleanupClick, { capture: true, once: true });
            closeHooks.push(cleanupClick);
            const hex = sampleAt(ev.clientX, ev.clientY);
            disarm(null);
            if (hex) {
              ({ h, s: sat, v: val } = hexToHsv(hex));
              paint();
            }
          };

          const key = (ev) => {
            if (ev.key !== "Escape") return;
            ev.preventDefault();
            ev.stopPropagation();
            disarm(startHex);
          };

          armed = { move, pick, key, startHex };
          document.addEventListener("pointermove", move, true);
          document.addEventListener("pointerdown", pick, true);
          document.addEventListener("keydown", key, true);
        };

        const dropBtn = pop.querySelector(".st-picker-drop");
        dropBtn?.addEventListener("click", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (typeof EyeDropper === "function") {
            const activePicker = pop;
            if (sampleSource === "settings") setPagePreview(false);
            overlay.classList.add("is-sampling");
            overlay.classList.toggle("is-live", sampleSource === "page");
            overlay.classList.toggle("is-sampling-settings", sampleSource === "settings");
            pop.classList.add("is-hidden");
            document.body.classList.add("is-eyedropping");
            try {
              await new Promise((resolve) => requestAnimationFrame(resolve));
              if (pop !== activePicker) return;
              const picked = await new EyeDropper().open();
              if (pop !== activePicker) return;
              ({ h, s: sat, v: val } = hexToHsv(picked.sRGBHex));
              paint();
            } catch {}
            finally {
              if (pop === activePicker) {
                overlay.classList.remove("is-sampling", "is-live", "is-sampling-settings");
                pop.classList.remove("is-hidden");
                document.body.classList.remove("is-eyedropping");
                dropBtn.focus();
              }
            }
            return;
          }
          armSampling();
        });
        closeHooks.push(() => disarm(null));

        pop.querySelector(".st-picker-head").addEventListener("pointerdown", (e) => {
          if (e.target.closest(".st-picker-close")) return;
          e.preventDefault();
          const box = pop.getBoundingClientRect();
          const dx = e.clientX - box.left;
          const dy = e.clientY - box.top;
          const move = (ev) => {
            pop.style.left = `${Math.max(4, Math.min(innerWidth - box.width - 4, ev.clientX - dx))}px`;
            pop.style.top = `${Math.max(4, Math.min(innerHeight - box.height - 4, ev.clientY - dy))}px`;
          };
          const up = () => {
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", up);
          };
          document.addEventListener("pointermove", move);
          document.addEventListener("pointerup", up);
          document.addEventListener("pointercancel", up, { once: true });
          closeHooks.push(up);
        });

        document.body.append(pop);
        const at = (input.previousElementSibling || input).getBoundingClientRect();
        const box = pop.getBoundingClientRect();
        const left =
          at.left - box.width - 10 >= 8
            ? at.left - box.width - 10
            : Math.min(at.right + 10, innerWidth - box.width - 8);
        pop.style.left = `${Math.max(8, left)}px`;
        pop.style.top = `${Math.max(8, Math.min(at.top - 8, innerHeight - box.height - 8))}px`;
        paint(false);
      }

      document.addEventListener("click", (e) => {
        const btn = e.target.closest?.(".st-swatch");
        if (!btn) return;
        const input = $(btn.dataset.for);
        if (!input) return;
        if (popInput === input) closePop();
        else openPop(input);
      });

      document.addEventListener("pointerdown", (e) => {
        if (!pop || document.body.classList.contains("is-eyedropping") || pop.contains(e.target) || e.target.closest?.(".st-swatch")) return;
        closePop();
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && pop) { e.preventDefault(); e.stopPropagation(); closePop(); }
        else if (e.key === "Tab" && pop && overlay.classList.contains("is-picker-preview")) trapFocus(e, pop);
      });

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay && !gestureStartedIn($("sidesheetPanel")))
          closeSideSheet();
      });
      overlay.addEventListener("keydown", (e) => {
        if (e.key === "Tab" && overlay.classList.contains("open"))
          trapFocus(e, overlay);
      });
    }

    const body = $("sidesheetBody");
    if (body) {
      keepSettingsContinuity(body);
      body.addEventListener("click", (e) => {
        const header = e.target.closest(".st-accordion-header");
        if (header) {
          const acc = header.closest(".st-accordion");
          const isExp = acc.classList.contains("is-expanded");
          const ownBody = header.nextElementSibling;
          const isBody = ownBody?.classList.contains("st-accordion-body");

          const fromHeight = isBody
            ? ownBody.getBoundingClientRect().height
            : null;
          acc.classList.toggle("is-expanded", !isExp);
          if (isBody) slideHeight(ownBody, !isExp, "is-animating", fromHeight);
          const settings = StorageManager.getSettings();
          if (
            !settings.collapsedSettingsAccordions ||
            typeof settings.collapsedSettingsAccordions !== "object"
          ) {
            settings.collapsedSettingsAccordions = {};
          }
          const key = accordionKey(header);
          const collapsed = new Set(
            settings.collapsedSettingsAccordions[activePage] || [],
          );
          const expanded = new Set(
            settings.expandedSettingsAccordions?.[activePage] || [],
          );

          if (isExp) {
            collapsed.add(key);
            expanded.delete(key);
          } else {
            collapsed.delete(key);
            expanded.add(key);
          }
          settings.collapsedSettingsAccordions[activePage] = [...collapsed];
          if (
            !settings.expandedSettingsAccordions ||
            typeof settings.expandedSettingsAccordions !== "object"
          ) {
            settings.expandedSettingsAccordions = {};
          }
          settings.expandedSettingsAccordions[activePage] = [...expanded];
          StorageManager.saveSettings();
        }
      });
    }

    const nav = $("settingsNav");
    nav?.addEventListener("click", (e) => {
      const head = e.target.closest("[data-nav-group]");
      if (head) {
        toggleNavGroup(head.dataset.navGroup);
        return;
      }
      const item = e.target.closest(".et-set-nav-item");
      if (item) goToPage(item.dataset.page);
    });

    const search = $("settingsSearch");
    search?.addEventListener("input", (e) => renderSettingsNav(e.target.value));
    search?.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.target.value = "";
        renderSettingsNav("");
        return;
      }

      if (e.key === "Enter") {
        const first = nav?.querySelector(".et-set-nav-item");
        if (first) goToPage(first.dataset.page);
      }
    });

    renderSettingsNav("");
  }

  let sheetReturnFocus = null;

  let sheetCloseTimer = null;
  let stopSheetClose = () => {};

  function openSideSheet(tab = null, section = null) {
    const overlay = $("sidesheetOverlay");
    const topBtn = $("topSettingsBtn");
    if (!overlay) return;

    sheetReturnFocus = document.activeElement;
    const settings = StorageManager.getSettings();

    if (tab && CUSTOMIZE_ALIASES[tab]) settings.customizationTab = CUSTOMIZE_ALIASES[tab];
    window.ControlDock?.close();
    releaseExternal();
    let asked = CUSTOMIZE_ALIASES[tab] || TAB_TO_PAGE[tab] || tab;
    if (asked === "search") asked = "widget:navSearch";
    activePage = pageById(asked) ? asked : "quick";
    if (!pageVisible(activePage)) activePage = contextPage();
    pendingSection = section;
    settings.lastSettingsPage = activePage;
    StorageManager.saveSettings();

    renderSettingsNav($("settingsSearch")?.value || "");
    renderSideSheetContent(false);
    stopSheetClose();
    overlay.classList.remove("closing", "is-in");
    overlay.classList.toggle("is-left", settings.settingsSide === "left");
    overlay.classList.add("open");
    void overlay.offsetWidth;
    showActiveNavItem();
    overlay.classList.add("is-in");
    if (topBtn) topBtn.classList.add("is-active");

    ($("sidesheetCloseBtn") || overlay).focus?.({ focusVisible: false });
  }

  function closeSideSheet() {
    closeColorPopover();
    releaseExternal();
    const overlay = $("sidesheetOverlay");
    const topBtn = $("topSettingsBtn");
    if (topBtn) topBtn.classList.remove("is-active");
    if (sheetReturnFocus && document.contains(sheetReturnFocus))
      sheetReturnFocus.focus();
    sheetReturnFocus = null;
    rememberSettingsScroll(activePage);

    if (!overlay) return;

    stopSheetClose();
    overlay.classList.remove("open", "is-in");
    overlay.classList.add("closing");

    const settle = () => {
      stopSheetClose();
      overlay.classList.remove("closing");
      const body = $("sidesheetBody");
      if (body) setSafeHTML(body, "");
    };
    const onEnd = (e) => {
      if (e.target === overlay) settle();
    };

    overlay.addEventListener("transitionend", onEnd);
    sheetCloseTimer = setTimeout(settle, 600);
    stopSheetClose = () => {
      clearTimeout(sheetCloseTimer);
      overlay.removeEventListener("transitionend", onEnd);
      stopSheetClose = () => {};
    };
  }

  function accordionKey(header) {
    const stableKey = header?.closest(".st-accordion")?.dataset.accordionKey;
    if (stableKey) return stableKey;
    const title = header?.querySelector(".st-group-title")?.cloneNode(true);
    title?.querySelectorAll(".st-group-note").forEach((note) => note.remove());
    return String(title?.textContent || header?.textContent || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase()
      .slice(0, 100);
  }

  function rememberSettingsScroll(tab) {
    const body = $("sidesheetBody");
    if (!body || !tab) return;
    const settings = StorageManager.getSettings();
    if (
      !settings.settingsScrollPositions ||
      typeof settings.settingsScrollPositions !== "object"
    ) {
      settings.settingsScrollPositions = {};
    }
    settings.settingsScrollPositions[tab] = Math.max(
      0,
      Math.round(body.scrollTop),
    );
    StorageManager.saveSettings();
  }

  const HEX6_RE = /^#[0-9a-f]{6}$/i;
  let closeColorPopover = () => {};

  function recentColors() {
    const list = StorageManager.getSettings().recentColors;
    return Array.isArray(list) ? list.filter((c) => HEX6_RE.test(c)).slice(0, 5) : [];
  }

  function rememberColor(hex) {
    if (!HEX6_RE.test(hex)) return;
    const settings = StorageManager.getSettings();
    const next = [hex.toLowerCase(), ...recentColors().filter((c) => c !== hex.toLowerCase())];
    settings.recentColors = next.slice(0, 5);
    StorageManager.saveSettings();
  }

  function paintSwatches(root) {
    root.querySelectorAll("input.st-color").forEach((input) => {
      if (input.previousElementSibling?.classList.contains("st-swatch")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "st-swatch";
      btn.dataset.for = input.id;
      btn.style.setProperty("--picked-colour", input.value);
      const preview = document.createElement("span");
      preview.className = "st-swatch-colour";
      preview.setAttribute("aria-hidden", "true");
      btn.append(preview, "Custom");
      const label = input.closest(".st-row")?.querySelector(".st-label")?.textContent;
      btn.setAttribute("aria-label", `${label?.trim() || input.getAttribute("aria-label") || "Colour"}: choose custom colour`);
      btn.title = "Custom colour";
      input.before(btn);
      input.hidden = true;
      input.tabIndex = -1;
      input.addEventListener("input", () => btn.style.setProperty("--picked-colour", input.value));
    });
  }

  function orderSections(body, page) {
    const order = PAGE_SECTION_ORDER[page];
    const first = body.querySelector(".st-container");
    if (!order || !first) return;
    const rank = (el) => {
      const key = accordionKey(el.querySelector(":scope > .st-accordion-header"));
      const i = order.indexOf(key);
      return i === -1 ? order.length : i;
    };
    [...body.querySelectorAll(".st-container > .st-accordion")]
      .map((el, i) => ({ el, at: rank(el), i }))
      .sort((a, b) => a.at - b.at || a.i - b.i)
      .forEach(({ el }) => first.append(el));
  }

  function paintPage(mods, page, token, savedScrollTop) {
    closeColorPopover();
    const body = $("sidesheetBody");
    if (!body || token !== renderToken || activePage !== page) return;
    const settings = StorageManager.getSettings();
    const data = StorageManager.getData();

    body.replaceChildren();
    for (const mod of mods) {
      const holder = document.createElement("div");
      setSafeHTML(holder, mod.render(settings, data));
      body.append(...holder.childNodes);
    }

    body.querySelectorAll("[data-page]").forEach((el) => {
      if (el.dataset.page !== page) el.remove();
    });

    paintSwatches(body);

    orderSections(body, page);

    body.querySelectorAll(".st-container").forEach((el) => {
      if (!el.children.length) el.remove();
    });

    const lower = (list) =>
      new Set((list || []).map((v) => String(v).toLowerCase()));
    const collapsed = lower(settings.collapsedSettingsAccordions?.[page]);
    const expanded = lower(settings.expandedSettingsAccordions?.[page]);
    body.querySelectorAll(".st-accordion").forEach((acc) => {
      const header = acc.querySelector(":scope > .st-accordion-header");
      const key = accordionKey(header);

      if (collapsed.has(key)) acc.classList.remove("is-expanded");
      else if (expanded.has(key)) acc.classList.add("is-expanded");
    });

    flattenSettingsSections(body);
    if (page === "help") {
      body.querySelectorAll(".help-card").forEach((card) => {
        const title = card.previousElementSibling;
        if (!title?.classList.contains("st-group-title")) return;
        const section = document.createElement("section");
        section.className = "et-settings-section";
        const heading = document.createElement("h3");
        heading.textContent = title.textContent;
        const content = document.createElement("div");
        content.className = "et-settings-section-body";
        title.before(section);
        section.append(heading, content);
        content.append(card);
        title.remove();
      });
    }
    const heading = document.createElement("div");
    heading.className = "et-settings-page-heading";
    setSafeHTML(heading, `<h2>${escapeHtml(pageById(page)?.label || "Settings")}</h2>`);
    body.prepend(heading);
    mods.forEach((mod) => mod.bind(settings, data));
    CustomSelect.initAll(body);
    SliderValueEditor.wire(body);
    hydrateGalleryThumbs(body);
    body.scrollTop = Math.max(0, savedScrollTop || 0);
    revealSection(body, page);
    markActiveNavItem();
  }

  function revealSection(body, page) {
    if (!pendingSection) return;

    if (pendingSection === "wallpaper") {
      const target = $("themeWpControls")?.closest(".st-card");
      target?.closest(".st-accordion")?.classList.add("is-expanded");
      target?.scrollIntoView({ block: "center" });
      pendingSection = null;
      return;
    }

    const acc = [...body.querySelectorAll(".st-accordion, .et-settings-section")].find(
      (el) => (el.dataset.accordionKey || accordionKey(el.querySelector(".st-accordion-header"))) === pendingSection,
    );
    if (acc) {
      acc.classList.add("is-expanded");
      const inner = acc.querySelector(".st-accordion-body");
      if (inner) inner.style.height = "auto";
      acc.scrollIntoView({ block: "start" });
      body.scrollTop = Math.max(0, body.scrollTop - 12);
    }
    pendingSection = null;
  }

  let externalHost = null;
  let externalPage = "";
  let externalHide = [];
  let externalToken = 0;

  function flattenSettingsSections(root, keep = []) {
    root.querySelectorAll(".st-accordion").forEach((acc) => {
      const header = acc.querySelector(":scope > .st-accordion-header");
      const key = accordionKey(header);
      if (keep.includes(key)) return;
      const card = acc.querySelector(".st-card");
      if (card && !card.children.length) { acc.remove(); return; }
      acc.dataset.accordionKey = key;
      const title = document.createElement("h3");
      title.textContent = header?.querySelector(".st-group-title")?.textContent || "Options";
      header?.replaceWith(title);
      acc.className = "et-settings-section";
      const body = acc.querySelector(":scope > .st-accordion-body");
      if (body) body.className = "et-settings-section-body";
    });
  }

  function arrangeWallpaperSections(host) {
    const fit = host.querySelector("#stWpFit")?.closest(".et-settings-section");
    if (fit) {
      fit.querySelector("h3").textContent = "Fit and position";
      const card = fit.querySelector(".st-card");
      const effectsStart = card?.querySelector("#stWpOverlayToggle")?.closest("label");
      if (effectsStart) {
        const effects = document.createElement("section");
        effects.className = "et-settings-section";
        effects.dataset.accordionKey = "wallpaper effects";
        setSafeHTML(effects, '<h3>Dimming and blur</h3><div class="et-settings-section-body"></div>');
        const items = [...card.children];
        effects.lastElementChild.append(...items.slice(items.indexOf(effectsStart)));
        fit.after(effects);
      }
    }
    const library = host.querySelector(".wp-library-card")?.closest(".et-settings-section, .wp-library");
    if (library) {
      library.querySelector(":scope > h3")?.remove();
      library.setAttribute("aria-label", "Wallpapers");
      host.prepend(library);
    }
  }

  function renderPageInto(host, page, hide = []) {
    externalHost = host;
    externalPage = page;
    externalHide = hide;
    if (!host) return;
    const spec = PAGE_SOURCES[page] || pageById(page);
    if (!spec) return;
    const token = ++externalToken;
    const keep = host.closest(".et-set-body")?.scrollTop || 0;
    return Promise.all(spec.tabs.map(loadTab)).then((mods) => {
      if (token !== externalToken || !host.isConnected) return;
      closeColorPopover();
      const settings = StorageManager.getSettings();
      const data = StorageManager.getData();
      host.replaceChildren();
      for (const mod of mods) {
        const holder = document.createElement("div");
        setSafeHTML(holder, mod.render(settings, data));
        host.append(...holder.childNodes);
      }
      host.querySelectorAll("[data-page]").forEach((el) => {
        if (el.dataset.page !== page) el.remove();
      });
      hide.forEach((sel) =>
        host.querySelectorAll(sel).forEach((el) => (el.closest(".st-row") || el).remove()),
      );
      paintSwatches(host);
      orderSections(host, page);
      host.querySelectorAll(".st-container").forEach((el) => {
        if (!el.children.length) el.remove();
      });
      host.querySelectorAll(".st-accordion").forEach((acc) => acc.classList.add("is-expanded"));
      if (host.closest("#settingsCustomizationBody")) {
        flattenSettingsSections(host);
        if (page === "wallpaper") arrangeWallpaperSections(host);
      }
      mods.forEach((mod) => mod.bind(settings, data));
      CustomSelect.initAll(host);
      SliderValueEditor.wire(host);
      hydrateGalleryThumbs(host);
      const scroller = host.closest(".et-set-body");
      if (scroller) scroller.scrollTop = keep;
    });
  }

  function releaseExternal() {
    externalHost = null;
    externalPage = "";
  }

  function keepSettingsContinuity(body) {
    const CHOICES = ".et-dk-chip, .mynt-seg-btn";
    const FOCUSABLE = "button, input, select, textarea, a[href], [tabindex]";
    const LIT = ["is-on", "active", "is-active"];
    const keyOf = (el) =>
      el.id
        ? `#${el.id}`
        : `${el.tagName}|${JSON.stringify(el.dataset)}|${el.getAttribute("aria-label") || ""}|${el.matches("button, a") ? el.textContent.trim() : ""}`;
    let focused = null;
    let focusShown = false;
    let toggled = { key: "", at: 0 };
    let chosen = { map: new Map(), at: 0 };
    const litOf = (el) => LIT.filter((c) => el.classList.contains(c)).join();

    body.addEventListener("focusin", (e) => {
      focused = e.target;
      focusShown = e.target.matches(":focus-visible");
    });
    body.addEventListener("focusout", (e) => {
      if (e.relatedTarget) focused = null;
    });
    body.addEventListener("click", (e) => {
      if (e.target.closest(CHOICES)) chosen = { map: new Map([...body.querySelectorAll(CHOICES)].map((el) => [keyOf(el), litOf(el)])), at: performance.now() };
    }, true);
    body.addEventListener("change", (e) => {
      if (e.target.matches('input[type="checkbox"]')) toggled = { key: keyOf(e.target), at: performance.now() };
    }, true);

    new MutationObserver((records) => {
      const gone = records.flatMap((r) => [...r.removedNodes]).filter((n) => n.nodeType === 1 && !n.isConnected);
      const came = records.flatMap((r) => [...r.addedNodes]).filter((n) => n.nodeType === 1 && n.isConnected);
      if (!gone.length || !came.length) return;
      const all = (nodes, sel) => nodes.flatMap((n) => [...(n.matches(sel) ? [n] : []), ...n.querySelectorAll(sel)]);

      if (focused && !focused.isConnected && document.activeElement === document.body && gone.some((n) => n.contains(focused))) {
        const key = keyOf(focused);
        const twin = all(came, FOCUSABLE).find((el) => keyOf(el) === key);
        const visible = focusShown;
        twin?.focus({ preventScroll: true, focusVisible: visible });
      }

      const was = performance.now() - chosen.at < 400 ? chosen.map : new Map();
      const restore = [];
      body.classList.add("is-settling");
      all(came, CHOICES).forEach((el) => {
        const now = LIT.filter((c) => el.classList.contains(c));
        const before = was.get(keyOf(el));
        if (before === undefined || before === now.join()) return;
        const attrs = ["aria-checked", "aria-pressed"].map((a) => [a, el.getAttribute(a)]).filter(([, v]) => v !== null);
        el.classList.remove(...LIT);
        if (before) el.classList.add(...before.split(","));
        attrs.forEach(([a]) => el.setAttribute(a, String(!!before)));
        restore.push([el, () => {
          el.classList.remove(...LIT);
          el.classList.add(...now);
          attrs.forEach(([a, v]) => el.setAttribute(a, v));
        }]);
      });
      if (performance.now() - toggled.at < 400) {
        const box = all(came, 'input[type="checkbox"]').find((el) => keyOf(el) === toggled.key);
        if (box) {
          box.checked = !box.checked;
          restore.push([box, () => (box.checked = !box.checked)]);
          toggled.at = 0;
        }
      }
      restore.forEach(([el]) => [getComputedStyle(el).backgroundColor, getComputedStyle(el, "::after").transform]);
      body.classList.remove("is-settling");
      restore.forEach(([, fn]) => fn());
      if (restore.length) chosen.at = 0;
    }).observe(body, { childList: true, subtree: true });
  }

  function renderSideSheetContent(preserveScroll = true) {
    if (externalHost?.isConnected) {
      renderPageInto(externalHost, externalPage, externalHide);
      return;
    }
    const body = $("sidesheetBody");
    if (!body) return;

    const page = activePage;
    body.dataset.settingsPage = page;
    const spec = pageById(page);
    if (!spec) return;
    const settings = StorageManager.getSettings();
    const savedScrollTop = preserveScroll
      ? body.scrollTop
      : settings.settingsScrollPositions?.[page] || 0;
    const token = ++renderToken;

    if (page === "topbar") {
      window.ControlDock?.mountSettings(body, "widgets", "@topbar", savedScrollTop);
      markActiveNavItem();
      return;
    }

    if (page === "quick") {
      renderQuickPage(body);
      markActiveNavItem();
      return;
    }

    if (page.startsWith("widget:")) {
      window.ControlDock?.mountSettings(body, "widgets", page.slice(7), savedScrollTop);
      markActiveNavItem();
      return;
    }

    if (["style", "wallpaper", "widgets", "surfaces", "presets", "boards", "notes"].includes(page)) {
      window.ControlDock?.mountSettings(body, page, "", savedScrollTop);
      markActiveNavItem();
      return;
    }

    if (spec.tabs.every((t) => tabModules[t])) {
      paintPage(
        spec.tabs.map((t) => tabModules[t]),
        page,
        token,
        savedScrollTop,
      );
      return;
    }

    setSafeHTML(
      body,
      '<div class="st-tab-status" role="status" aria-live="polite">' +
        '<span class="st-tab-spinner" aria-hidden="true"></span><span>Loading…</span></div>',
    );

    Promise.all(spec.tabs.map(loadTab))
      .then((mods) => paintPage(mods, page, token, savedScrollTop))
      .catch(() => {
        if (token !== renderToken || activePage !== page) return;
        setSafeHTML(
          body,
          '<div class="st-tab-status st-tab-error" role="alert">' +
            "<p>This section could not be loaded. Check your connection to the extension files and try again.</p>" +
            '<button type="button" class="st-action-btn" id="stTabRetryBtn">Try again</button></div>',
        );
        $("stTabRetryBtn")?.addEventListener("click", renderSideSheetContent);
      });
  }

  async function hydrateGalleryThumbs(root) {
    const thumbs = root.querySelectorAll("[data-wp-thumb]");
    for (const el of thumbs) {
      const val = el.getAttribute("data-wp-thumb");
      if (el.getAttribute("data-wp-thumb-type") === "video") {
        el.classList.add("is-video");
        continue;
      }
      try {
        const src = await StorageManager.resolveMedia(val);

        if (/^(data:image\/|https?:\/\/|chrome-extension:\/\/|moz-extension:\/\/|wallpaper\/)/i.test(src || "")) {
          el.style.backgroundImage = `url("${src.replace(/["\\]/g, "")}")`;
        }
      } catch {}
    }
  }

  function overallStrength(settings) {
    const legacy =
      typeof settings.boardOpacity === "number" ? settings.boardOpacity * 100 : 8;
    const raw =
      typeof settings.interfaceOpacity === "number"
        ? settings.interfaceOpacity
        : legacy;
    return Math.max(0, Math.min(100, raw));
  }

  const TOPBAR_SOLID = 90;
  const topbarStyle = (settings = StorageManager.getSettings()) => {
    const s = surfaceStrengths(settings).topbar;
    return s < 1 ? "none" : s < TOPBAR_SOLID ? "glass" : "solid";
  };

  function paintTopbar(settings = StorageManager.getSettings()) {
    const el = document.documentElement.style;
    const body = document.body.classList;
    const style = topbarStyle(settings);
    body.toggle("topbar-plate", style !== "none");
    body.toggle("topbar-glass", style === "glass");
    if (style === "none") {
      ["--bar-fill", "--bar-plate-ink", "--bar-pill", "--bar-accent"].forEach((k) => el.removeProperty(k));
      return;
    }

    const onWallpaper = ["image", "video"].includes(settings.backgroundType);
    const light = resolveMode() === "light";
    const scrim = onWallpaper && settings.wallpaperOverlay ? (settings.wallpaperOverlayOpacity ?? 35) / 100 : 0;
    const behind = hexToRgb(
      (onWallpaper && (settings.wpTone?.top || settings.wpTone?.overall)) ||
        (onWallpaper ? "#14161c" : el.getPropertyValue("--page-bg").trim()) ||
        (light ? "#f4f6f8" : "#14161c"),
    );
    const ground = mixRgb({ r: 0, g: 0, b: 0 }, behind, scrim);
    const groundLight = Contrast.isLight(Contrast.toHex(ground));

    const custom = HEX6.test(settings.topbarBackground || "") ? hexToRgb(settings.topbarBackground) : null;
    const base =
      custom ||
      (style === "solid"
        ? hexToRgb(light ? "#faf8f5" : accentGround(settings))
        : onWallpaper
          ? hexToRgb(groundLight ? "#f7f5f0" : accentGround(settings))
          : hexToRgb(groundLight ? "#14151a" : "#ffffff"));

    const inkOn = (bg) => (Contrast.ratio(Contrast.INK_DARK, bg) >= Contrast.ratio(Contrast.INK_LIGHT, bg) ? Contrast.INK_DARK : Contrast.INK_LIGHT);
    const strength = surfaceStrengths(settings).topbar / TOPBAR_SOLID;
    let alpha = 1;
    let surface = base;
    let ink = inkOn(Contrast.toHex(base));
    if (style === "glass") {
      const still = document.documentElement.classList.contains("is-lite") || !!settings.performanceMode;
      alpha = custom || onWallpaper ? 0.25 + strength * 0.55 : 0.04 + strength * 0.1;
      if (still && onWallpaper) alpha = Math.max(alpha, 0.72);
      surface = mixRgb(base, ground, alpha);
      ink = inkOn(Contrast.toHex(surface));
      if (onWallpaper) {
        ink = inkOn(Contrast.toHex(base));
        const worst = mixRgb(hexToRgb(ink), ground, 0.35);
        while (alpha < 0.98 && Contrast.ratio(ink, Contrast.toHex(mixRgb(base, worst, alpha))) < 5.5) alpha += 0.03;
        surface = mixRgb(base, ground, alpha);
      }
    }
    const accent = el.getPropertyValue("--accent-display").trim() || DEFAULT_ACCENT;
    const lift = (tone) => Contrast.toHex(mixRgb(hexToRgb(tone), surface, 0.12));
    const other = ink === Contrast.INK_DARK ? Contrast.INK_LIGHT : Contrast.INK_DARK;
    const pill = Contrast.ratio(ink, lift(ink)) >= 4.5 ? ink : other;
    const picked = lift(pill);
    const tinted = Contrast.readable(accent, picked, 60);
    el.setProperty("--bar-fill", `rgba(${base.r}, ${base.g}, ${base.b}, ${alpha.toFixed(3)})`);
    el.setProperty("--bar-plate-ink", ink);
    el.setProperty("--bar-pill", pill);
    el.setProperty("--bar-accent", Contrast.ratio(tinted, picked) >= 4.5 ? tinted : ink);
  }

  function surfaceStrengths(settings) {
    const t = overallStrength(settings) / 100;

    const lift = (amount) => (t + amount * t * (1 - t) * 4) * 100;
    const auto = {
      boards: t * 100,
      topbar: Math.min(TOPBAR_SOLID - 5, lift(0.04)),
      search: lift(0.04),
      notes: t * 100,
      widgets: lift(0.08),
      pins: lift(0.08),

      panels: 100,
    };

    const overrides = { ...(settings.surfaceOpacity || {}) };
    const out = {};
    for (const key of Object.keys(auto)) {
      out[key] = Math.max(
        0,
        Math.min(
          100,
          typeof overrides[key] === "number" ? overrides[key] : auto[key],
        ),
      );
    }
    return out;
  }

  function resolveMode() {
    const m = StorageManager.getSettings().mode;
    if (m === "system") return systemDark() ? "dark" : "light";
    return m === "light" ? "light" : "dark";
  }

  function hexToHsl(hex) {
    const { r, g, b } = hexToRgb(hex);
    const rn = r / 255,
      gn = g / 255,
      bn = b / 255;
    const mx = Math.max(rn, gn, bn),
      mn = Math.min(rn, gn, bn);
    let h = 0,
      s = 0;
    const l = (mx + mn) / 2;
    const d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
      else if (mx === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
    }
    return { h, s, l };
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s,
      x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
      m = l - c / 2;
    let r = 0,
      g = 0,
      b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    const to = (v) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, "0");
    return `#${to(r)}${to(g)}${to(b)}`;
  }

  const MONO_PALETTES = {
    "#f9c8d6": {
      light: {
        bg: "#f9c8d6",
        surface: "#ffebf2",
        accent: "#ec5e78",
        border: "transparent",
      },
      dark: {
        bg: "#411b28",
        surface: "#b24b64",
        accent: "#f9c8d6",
        border: "transparent",
      },
    },
    "#fecdd3": {
      light: {
        bg: "#f9c8d6",
        surface: "#ffebf2",
        accent: "#ec5e78",
        border: "transparent",
      },
      dark: {
        bg: "#411b28",
        surface: "#b24b64",
        accent: "#f9c8d6",
        border: "transparent",
      },
    },

    "#bbd6fd": {
      light: {
        bg: "#bbd6fd",
        surface: "#e2eeff",
        accent: "#4382ec",
        border: "transparent",
      },
      dark: {
        bg: "#1b3041",
        surface: "#3569b2",
        accent: "#bbd6fd",
        border: "transparent",
      },
    },
    "#c7d2fe": {
      light: {
        bg: "#bbd6fd",
        surface: "#e2eeff",
        accent: "#4382ec",
        border: "transparent",
      },
      dark: {
        bg: "#1b3041",
        surface: "#3569b2",
        accent: "#bbd6fd",
        border: "transparent",
      },
    },

    "#fdbdbd": {
      light: {
        bg: "#fdbdbd",
        surface: "#ffe7e7",
        accent: "#ec4343",
        border: "transparent",
      },
      dark: {
        bg: "#411b1b",
        surface: "#b23535",
        accent: "#fdbdbd",
        border: "transparent",
      },
    },
    "#fca5a5": {
      light: {
        bg: "#fdbdbd",
        surface: "#ffe7e7",
        accent: "#ec4343",
        border: "transparent",
      },
      dark: {
        bg: "#411b1b",
        surface: "#b23535",
        accent: "#fdbdbd",
        border: "transparent",
      },
    },

    "#ffed80": {
      light: {
        bg: "#ffed80",
        surface: "#fff6c3",
        accent: "#d1a93d",
        border: "transparent",
      },
      dark: {
        bg: "#2f2707",
        surface: "#ae9502",
        accent: "#ffed80",
        border: "transparent",
      },
    },
    "#fef08a": {
      light: {
        bg: "#ffed80",
        surface: "#fff6c3",
        accent: "#d1a93d",
        border: "transparent",
      },
      dark: {
        bg: "#2f2707",
        surface: "#ae9502",
        accent: "#ffed80",
        border: "transparent",
      },
    },

    "#c7e4c7": {
      light: {
        bg: "#c7e4c7",
        surface: "#e1f1e1",
        accent: "#5cba5c",
        border: "transparent",
      },
      dark: {
        bg: "#1b411b",
        surface: "#458245",
        accent: "#c7e4c7",
        border: "transparent",
      },
    },
    "#a7f3d0": {
      light: {
        bg: "#c7e4c7",
        surface: "#e1f1e1",
        accent: "#5cba5c",
        border: "transparent",
      },
      dark: {
        bg: "#1b411b",
        surface: "#458245",
        accent: "#c7e4c7",
        border: "transparent",
      },
    },
    "#dcfce7": {
      light: {
        bg: "#c7e4c7",
        surface: "#e1f1e1",
        accent: "#5cba5c",
        border: "transparent",
      },
      dark: {
        bg: "#1b411b",
        surface: "#458245",
        accent: "#c7e4c7",
        border: "transparent",
      },
    },

    "#9cefef": {
      light: {
        bg: "#9cefef",
        surface: "#d5ffff",
        accent: "#09b2b4",
        border: "transparent",
      },
      dark: {
        bg: "#08354b",
        surface: "#07787f",
        accent: "#9cefef",
        border: "transparent",
      },
    },
    "#bae6fd": {
      light: {
        bg: "#9cefef",
        surface: "#d5ffff",
        accent: "#09b2b4",
        border: "transparent",
      },
      dark: {
        bg: "#08354b",
        surface: "#07787f",
        accent: "#9cefef",
        border: "transparent",
      },
    },

    "#ffd8b2": {
      light: {
        bg: "#ffd8b2",
        surface: "#ffedd5",
        accent: "#ec844d",
        border: "transparent",
      },
      dark: {
        bg: "#412b1e",
        surface: "#b26d3e",
        accent: "#ffd8b2",
        border: "transparent",
      },
    },
    "#fed7aa": {
      light: {
        bg: "#ffd8b2",
        surface: "#ffedd5",
        accent: "#ec844d",
        border: "transparent",
      },
      dark: {
        bg: "#412b1e",
        surface: "#b26d3e",
        accent: "#ffd8b2",
        border: "transparent",
      },
    },

    "#dac2e8": {
      light: {
        bg: "#dac2e8",
        surface: "#e9e2f3",
        accent: "#9563b5",
        border: "transparent",
      },
      dark: {
        bg: "#2d1b3e",
        surface: "#724b8f",
        accent: "#dac2e8",
        border: "transparent",
      },
    },
    "#e9d5ff": {
      light: {
        bg: "#dac2e8",
        surface: "#e9e2f3",
        accent: "#9563b5",
        border: "transparent",
      },
      dark: {
        bg: "#2d1b3e",
        surface: "#724b8f",
        accent: "#dac2e8",
        border: "transparent",
      },
    },

    "#c6c6c6": {
      light: {
        bg: "#c6c6c6",
        surface: "#e8e8e8",
        accent: "#555555",
        border: "transparent",
      },
      dark: {
        bg: "#1f1f1f",
        surface: "#333333",
        accent: "#c6c6c6",
        border: "transparent",
      },
    },
  };

  function derivePalette(seed, targetMode) {
    const normSeed = (seed || "").toLowerCase();
    const isDark = targetMode === "dark";

    if (MONO_PALETTES[normSeed]) {
      const p = MONO_PALETTES[normSeed][isDark ? "dark" : "light"];
      const hue = hexToHsl(p.bg).h;
      return {
        light: !isDark,
        bg: isDark ? hslToHex(hue, 0.3, 0.06) : p.bg,
        surface: isDark ? hslToHex(hue, 0.22, 0.12) : p.surface,
        accent: p.accent,
        onSurface: isDark ? "#f1f5f9" : "#1e293b",
        onDim: isDark ? "#94a3b8" : "#64748b",
        border: isDark ? hslToHex(hue, 0.2, 0.21) : p.border,
      };
    }

    const { r, g, b } = hexToRgb(seed);
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    const { h } = hexToHsl(seed);
    const tinted = chroma >= 0.05;

    if (!isDark) {
      const accS = tinted ? 0.72 : 0.15;
      const accL = 0.42;
      const bgS = tinted ? 0.35 : 0.04;
      const surfS = tinted ? 0.25 : 0.03;
      const txtS = tinted ? 0.25 : 0.05;

      return {
        light: true,
        bg: hslToHex(h, bgS, 0.94),
        surface: hslToHex(h, surfS, 0.985),
        accent: hslToHex(h, accS, accL),
        onSurface: hslToHex(h, txtS, 0.18),
        onDim: hslToHex(h, txtS * 0.8, 0.4),
        border: hslToHex(h, surfS, 0.85),
      };
    } else {
      const accS = tinted ? 0.78 : 0.15;
      const accL = 0.66;
      const hue = tinted ? h : 222;
      const bgS = tinted ? 0.32 : 0.3;
      const surfS = tinted ? 0.22 : 0.24;

      return {
        light: false,
        bg: hslToHex(hue, bgS, 0.055),
        surface: hslToHex(hue, surfS, 0.11),
        accent: hslToHex(h, accS, accL),
        onSurface: "#f1f5f9",
        onDim: "#94a3b8",
        border: hslToHex(hue, surfS, 0.2),
      };
    }
  }

  function inkGround(settings = StorageManager.getSettings(), overWallpaper = true) {
    if (overWallpaper && ["image", "video"].includes(settings.backgroundType)) {
      const tone = settings.wpTone?.middle || settings.wpTone?.overall;
      const keep = settings.wallpaperOverlay ? 1 - (settings.wallpaperOverlayOpacity ?? 35) / 100 : 1;
      const rgb = HEX6.test(tone || "") ? hexToRgb(tone) : { r: 20, g: 24, b: 34 };
      return Contrast.toHex({ r: rgb.r * keep, g: rgb.g * keep, b: rgb.b * keep });
    }
    const page = document.documentElement.style.getPropertyValue("--page-bg").trim();
    if (HEX6.test(page)) return page;
    try {
      return Contrast.toHex(Contrast.toRgb(getComputedStyle(document.body).backgroundColor));
    } catch {
      return resolveMode() === "dark" ? "#0d1117" : "#f4f6f8";
    }
  }

  function guardInk(colour, minLc = 45, settings = StorageManager.getSettings(), ground = null) {
    return HEX6.test(colour || "") ? Contrast.readable(colour, ground || inkGround(settings), minLc) : colour;
  }

  function presetColours(settings = StorageManager.getSettings(), overWallpaper = false) {
    const preset = presetById(settings.preset);
    if (!preset) return null;
    const ground = inkGround(settings, overWallpaper);
    const fit = (colour, minLc) => {
      const { h, s, l } = hexToHsl(colour);
      const options = [hslToHex(h, s, Math.max(.72, l)), hslToHex(h, s, Math.min(.36, l))];
      const best = options.reduce((a, b) => (Math.abs(Contrast.lc(b, ground)) > Math.abs(Contrast.lc(a, ground)) ? b : a));
      return Contrast.readable(best, ground, minLc);
    };
    const ink = fit(preset.ink || preset.accent, 60);
    const second = preset.accent2 || preset.accent;
    let to = fit(second, 45);
    if (preset.seed && Math.abs(hexToHsl(to).l - hexToHsl(second).l) > 0.35) to = fit(preset.seed, 45);
    if (to.toLowerCase() === ink.toLowerCase() && preset.accent) to = fit(preset.accent, 45);
    return { ink, gradient: { from: ink, to, angle: 90 } };
  }

  function colourGradient(colour) {
    const from = HEX6.test(colour || "") ? colour : liveVar("--accent-ink", DEFAULT_ACCENT);
    const { h, s, l } = hexToHsl(from);
    const nextLightness = l > .65 ? l - .18 : l + .18;
    return { from, to: hslToHex(h, s, nextLightness), angle: 90 };
  }

  function accentGround(settings = StorageManager.getSettings()) {
    const accent = settings.accentOverride || settings.accentColor || DEFAULT_ACCENT;
    if (!HEX6.test(accent.slice(0, 7))) return "#121418";
    const a = hexToRgb(accent.slice(0, 7)), n = { r: 18, g: 20, b: 24 };
    const m = (k) => Math.round(n[k] + (a[k] - n[k]) * 0.1);
    return Contrast.toHex({ r: m("r"), g: m("g"), b: m("b") });
  }

  function clockGradient(settings = StorageManager.getSettings()) {
    const g = settings.clockGradient;
    const palette = g?.auto ? presetColours(settings, true) : null;
    if (palette) return palette.gradient;
    if (!g?.auto || !HEX6.test(g.from || "") || !HEX6.test(g.to || "")) return g;
    return { ...g, from: guardInk(g.from, 60, settings), to: guardInk(g.to, 45, settings) };
  }

  function widgetFill(part, settings = StorageManager.getSettings()) {
    const fill = settings[`${part}Fill`];
    if (["clock", "solid", "gradient"].includes(fill)) return fill;
    return part === "date" && !settings.dayColor && !settings.dateColor ? "clock" : "solid";
  }

  function widgetGradient(part, settings = StorageManager.getSettings()) {
    if (widgetFill(part, settings) === "clock") return clockGradient(settings);
    return settings[`${part}Gradient`] || colourGradient(settings[`${part}Color`] || presetColours(settings, true)?.ink || DEFAULT_ACCENT);
  }

  function applySeed(seed) {
    const s = StorageManager.getSettings();
    s.solidSeed = seed;

    const isCustomWallpaper =
      s.backgroundType === "image" || s.backgroundType === "video";
    if (!isCustomWallpaper) {
      s.backgroundType = "solid";
      s.backgroundValue = seed;

      const currentMode = resolveMode();
      const p = derivePalette(seed, currentMode);

      const photoBg = $("photo-bg"),
        videoBg = $("video-bg");
      if (photoBg) {
        photoBg.style.backgroundImage = "none";
        photoBg.style.backgroundColor = p.bg;
        photoBg.classList.add("active");
      }
      if (videoBg) {
        videoBg.pause();
        videoBg.classList.remove("active");
      }
    }

    StorageManager.saveSettings();
    applyTheme();
  }

  function applyPresetShell() {
    const settings = StorageManager.getSettings();
    const p = presetById(settings.preset);
    const el = document.documentElement.style;

    PRESETS.forEach((x) => x.cls && document.body.classList.remove(x.cls));

    const shape = cornerStyle(settings.cornerRadius || (p && p.radius));
    CORNER_STYLES.forEach((c) => c.cls.forEach((k) => document.body.classList.remove(k)));
    shape.cls.forEach((k) => document.body.classList.add(k));
    Object.entries(shape.vars).forEach(([k, v]) => el.setProperty(k, v));
    el.setProperty("--radius", shape.value);
    if (p && p.cls) document.body.classList.add(p.cls);

    const face = appFont(settings.fontFamily);
    document.body.classList.toggle("font-handwriting", face.cls === "font-handwriting");
    el.setProperty("--font-app", face.stack);

    WidgetsRenderer.applyClockAppearance(settings);
  }

  const GRADIENT_ANGLE = 135;

  function harmoniseGradient(primary, secondary) {
    const score = (ink, a, b) => Math.min(Math.abs(Contrast.lc(ink, a)), Math.abs(Contrast.lc(ink, b)));
    const ink = [Contrast.INK_DARK, Contrast.INK_LIGHT].reduce((x, y) => (score(y, primary, secondary) > score(x, primary, secondary) ? y : x));
    const fix = (c) => (Math.abs(Contrast.lc(ink, c)) >= INK_MIN_LC ? c : Contrast.readable(c, ink, INK_MIN_LC));
    const from = fix(primary);
    const to = fix(secondary);
    return hexToHsl(to).l >= hexToHsl(from).l ? { from: to, to: from, ink } : { from, to, ink };
  }


  const SUPPORTS_OKLAB_GRADIENT = (() => {
    try {
      return CSS.supports(
        "background-image",
        "linear-gradient(in oklab, red, blue)",
      );
    } catch {
      return false;
    }
  })();

  function gradientCss(angle, { from, to }) {
    if (SUPPORTS_OKLAB_GRADIENT)
      return `linear-gradient(${angle}deg in oklab, ${from} 0%, ${to} 100%)`;

    const a = hexToHsl(from);
    const b = hexToHsl(to);
    let dh = ((b.h - a.h + 540) % 360) - 180;
    const mid = hslToHex(
      a.h + dh / 2,
      Math.max(a.s, b.s),
      (a.l + b.l) / 2,
    );
    return `linear-gradient(${angle}deg, ${from} 0%, ${mid} 50%, ${to} 100%)`;
  }

  function applyAccent2(el, primary, secondary, bg, gradient) {
    const raw = HEX6.test(secondary || "") ? secondary : primary;
    const value = bg ? accentTokens(raw, bg).ui : raw;
    el.setProperty("--accent-2", value);
    el.setProperty("--accent-2-contrast", contrastText(value));
    const rgb = hexToRgb(value);
    el.setProperty("--accent-2-rgb", `${rgb.r}, ${rgb.g}, ${rgb.b}`);

    const stops = harmoniseGradient(primary, value);
    el.setProperty("--accent-gradient", gradientCss(GRADIENT_ANGLE, stops));
    el.setProperty("--accent-gradient-h", gradientCss(90, stops));
    const twoTone = gradient && value !== primary;
    el.setProperty("--accent-fill", twoTone ? gradientCss(GRADIENT_ANGLE, stops) : primary);
    if (twoTone) el.setProperty("--accent-contrast", stops.ink);
  }

  function setNeutralGround(el, isLight) {
    el.setProperty("--board-neutral-rgb", isLight ? "247, 248, 250" : "18, 19, 24");
  }

  function applyWallpaperStyle() {
    const settings = StorageManager.getSettings();
    const photoBg = $("photo-bg");
    const videoBg = $("video-bg");
    const posX = settings.wallpaperPosX ?? 50;
    const posY = settings.wallpaperPosY ?? 50;
    const zoom = (settings.wallpaperZoom || 100) / 100;
    const panX = `${-(posX - 50)}%`;
    const panY = `${-(posY - 50)}%`;
    const origin = "50% 50%";

    for (const layer of [photoBg, videoBg]) {
      if (!layer) continue;
      layer.style.setProperty("--wp-zoom", String(zoom));
      layer.style.setProperty("--wp-origin", origin);
      layer.style.setProperty("--wp-pan-x", panX);
      layer.style.setProperty("--wp-pan-y", panY);
    }
    if (photoBg) {
      photoBg.style.backgroundSize = settings.wallpaperFit || "cover";
      photoBg.style.backgroundPosition = origin;
    }
    if (videoBg) {
      videoBg.style.objectFit = settings.wallpaperFit || "cover";
      videoBg.style.objectPosition = origin;
      const shouldMute = settings.wallpaperMuted !== false;
      videoBg.muted = shouldMute;
      if (shouldMute) {
        videoBg.setAttribute("muted", "");
      } else {
        videoBg.removeAttribute("muted");
      }
      videoBg.volume = settings.wallpaperVolume ?? 0.5;
    }

    applyWallpaperBlur();
  }

  function applyWallpaperVignette() {
    const settings = StorageManager.getSettings();
    const media = ["image", "video"].includes(settings.backgroundType);
    document.body.classList.remove("wp-vignette-on");
    const vivid = media ? Math.max(0, Math.min(100, Number(settings.wallpaperVivid) || 0)) / 100 : 0;
    document.body.classList.toggle("wp-vivid", vivid > 0);
    if (vivid > 0)
      document.documentElement.style.setProperty("--wp-tone", `saturate(${(1 + vivid * 0.6).toFixed(3)}) contrast(${(1 + vivid * 0.12).toFixed(3)})`);
    else document.documentElement.style.removeProperty("--wp-tone");
    document.documentElement.style.setProperty(
      "--wp-vignette-opacity",
      String(Math.max(0, Math.min(100, settings.wallpaperVignetteAmount ?? 45)) / 100),
    );
  }

  function applyWallpaperOverlay() {
    const settings = StorageManager.getSettings();
    document.body.classList.toggle(
      "wp-overlay-on",
      !!settings.wallpaperOverlay,
    );
    document.documentElement.style.setProperty(
      "--wp-overlay-opacity",
      (settings.wallpaperOverlayOpacity ?? 35) / 100,
    );
  }

  const BLUR_MAX_PX = 12;

  const blurRadius = (percent) =>
    BLUR_MAX_PX * Math.pow(Math.max(0, Math.min(100, percent)) / 100, 1.8);

  function applyWallpaperBlur() {
    const settings = StorageManager.getSettings();
    const on = !!settings.wallpaperBlur;
    const px = on ? blurRadius(settings.wallpaperBlurAmount ?? 40) : 0;

    document.body.classList.toggle("wp-blur-on", on);
    const el = document.documentElement.style;
    el.setProperty("--wp-blur-amount", `${px.toFixed(1)}px`);

    const shortest = Math.min(window.innerWidth, window.innerHeight) || 1;
    const pagePx = Math.max(px, 8);
    const extra = Math.sqrt(Math.max(0, pagePx * pagePx - px * px));
    const blurScale = 1 + (px * 6) / shortest;
    const pageScale = 1 + (pagePx * 6) / shortest;

    el.setProperty("--wp-blur-scale", String(blurScale));
    el.setProperty("--wp-page-blur", `${pagePx.toFixed(1)}px`);
    el.setProperty("--wp-page-extra", `${extra.toFixed(1)}px`);
    el.setProperty("--wp-page-scale", String(pageScale));
    el.setProperty(
      "--wp-page-rel",
      String(on ? pageScale / blurScale : pageScale),
    );
    bakePageBlur();
  }

  try {
    localStorage.removeItem("et_wp_bake");
  } catch {}

  let pageBlurUrl = "";
  let bakeToken = 0;
  function bakePageBlur() {
    const photoBg = $("photo-bg");
    const settings = StorageManager.getSettings();
    const token = ++bakeToken;
    const src = /url\("?(.*?)"?\)$/.exec(photoBg?.style.backgroundImage || "")?.[1];
    if (!photoBg || settings.backgroundType !== "image" || !src) {
      document.body.classList.remove("wp-page-baked");
      return;
    }
    (window.requestIdleCallback || setTimeout)(async () => {
      try {
        const img = new Image();
        img.src = src;
        await img.decode();
        if (token !== bakeToken) return;
        const W = Math.max(8, Math.round(innerWidth / 8));
        const H = Math.max(8, Math.round(innerHeight / 8));
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");
        const fit = (settings.wallpaperFit || "cover") === "cover" ? Math.max : Math.min;
        const k = fit(W / img.naturalWidth, H / img.naturalHeight) * 1.08;
        const dw = img.naturalWidth * k;
        const dh = img.naturalHeight * k;
        const extra = parseFloat(document.documentElement.style.getPropertyValue("--wp-page-extra")) || 8;
        ctx.filter = `blur(${Math.max(0.6, extra / 8).toFixed(2)}px)`;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.86));
        canvas.width = canvas.height = 0;
        if (!blob || token !== bakeToken) return;
        if (pageBlurUrl) URL.revokeObjectURL(pageBlurUrl);
        pageBlurUrl = URL.createObjectURL(blob);
        photoBg.style.setProperty("--wp-page-img", `url("${pageBlurUrl}")`);
        document.body.classList.add("wp-page-baked");
      } catch {}
    }, { timeout: 3000 });
  }

  function applyWallpaperTone() {
    const settings = StorageManager.getSettings();
    const el = document.documentElement.style;
    const tone = settings.wpTone;
    const onWallpaper = ["image", "video"].includes(settings.backgroundType);
    const bandVars = [
      ["--wp-ink", "--wp-halo", "top"],
      ["--wp-ink-mid", "--wp-halo-mid", "middle"],
      ["--wp-ink-low", "--wp-halo-low", "bottom"],
    ];

    if (!onWallpaper || !tone) {
      bandVars.forEach(([ink, halo]) => {
        el.removeProperty(ink);
        el.removeProperty(halo);
        el.removeProperty(ink.replace("--wp-ink", "--wp-ink-rgb"));
      });
      document.body.classList.remove("wp-light");
      applyTextHalo(settings, null);
      return;
    }

    const scrim = settings.wallpaperOverlay
      ? (settings.wallpaperOverlayOpacity ?? 35) / 100
      : 0;
    const dim = (hex) => {
      const c = Contrast.toRgb(hex);
      return Contrast.toHex({
        r: c.r * (1 - scrim),
        g: c.g * (1 - scrim),
        b: c.b * (1 - scrim),
      });
    };

    let worstLc = Infinity;
    bandVars.forEach(([inkVar, haloVar, key]) => {
      const ground = dim(tone[key] || tone.overall);
      const ink = Contrast.ink(ground);
      const light = ink === Contrast.INK_LIGHT;
      el.setProperty(inkVar, ink);

      el.setProperty(
        inkVar.replace("--wp-ink", "--wp-ink-rgb"),
        light ? "255, 255, 255" : "20, 21, 26",
      );
      el.setProperty(haloVar, light ? "0, 0, 0" : "255, 255, 255");
      worstLc = Math.min(worstLc, Math.abs(Contrast.lc(ink, ground)));
    });

    document.body.classList.toggle(
      "wp-light",
      Contrast.isLight(dim(tone.overall)),
    );
    applyTextHalo(settings, { spread: tone.spread, worstLc });
    paintTopbar(settings);
  }

  const HALO_FLOOR_LC = 78;

  function applyTextHalo(settings, measured) {
    const el = document.documentElement.style;
    if (settings.wpShadowAuto === false || !measured) {
      const hex = /^#[0-9a-f]{6}$/i.test(settings.wpShadowColor || "")
        ? settings.wpShadowColor
        : "#000000";
      const { r, g, b } = Contrast.toRgb(hex);
      el.setProperty("--wp-shadow-rgb", `${r}, ${g}, ${b}`);
      el.setProperty(
        "--wp-shadow-opacity",
        String((settings.wpShadowOpacity ?? 60) / 100),
      );
      el.setProperty("--wp-shadow-blur", "20px");
      return;
    }

    const marginal = Math.max(0, (HALO_FLOOR_LC - measured.worstLc) / HALO_FLOOR_LC);
    const strength = Math.max(
      0.1,
      Math.min(0.6, 0.08 + measured.spread * 1.9 + marginal * 0.3),
    );
    el.setProperty("--wp-shadow-rgb", "var(--wp-halo-mid, 0, 0, 0)");
    el.setProperty("--wp-shadow-opacity", strength.toFixed(3));

    el.setProperty("--wp-shadow-blur", `${Math.round(12 + strength * 16)}px`);
  }

  function applyTheme() {
    const settings = StorageManager.getSettings();
    const el = document.documentElement.style;
    const solid =
      settings.backgroundType === "solid" || !settings.backgroundType;

    document.body.classList.toggle("solid-mode", solid);
    document.body.classList.toggle("wallpaper-mode", !solid);
    document.body.classList.toggle(
      "performance-mode",
      !!settings.performanceMode,
    );
    const performanceVideo = $("video-bg");
    if (performanceVideo?.src) {
      if (settings.performanceMode) performanceVideo.pause();
      else if (
        !document.hidden &&
        performanceVideo.classList.contains("active")
      )
        performanceVideo.play().catch(() => {});
    }
    applyWallpaperOverlay();
    applyWallpaperVignette();
    applyWallpaperBlur();
    applyWallpaperTone();

    const activeMode = resolveMode();
    const isLight = activeMode === "light";
    let solidBgColor = null;

    const strengths = surfaceStrengths(settings);
    const px = (v) => String(Number(Math.max(0, Math.min(1, v / 100)).toFixed(4)));

    el.setProperty("--board-opacity", px(strengths.boards));
    el.setProperty("--board-opacity-pct", `${strengths.boards}%`);

    document.body.classList.toggle("boards-opaque", strengths.boards >= 100);
    document.body.classList.toggle("boards-glass", strengths.boards < 70);
    el.setProperty("--search-opacity", px(strengths.search));
    document.body.classList.toggle("search-thin", strengths.search < 90);
    el.setProperty("--notes-opacity", px(strengths.notes));
    el.setProperty("--widgets-opacity", px(strengths.widgets));
    el.setProperty("--pins-opacity", px(strengths.pins));
    document.body.classList.toggle("widgets-plate", strengths.widgets >= 1);
    document.body.classList.toggle("pins-plate", strengths.pins >= 1);
    document.body.classList.toggle("pins-faint", strengths.pins < 30);

    el.setProperty("--panel-opacity", px(strengths.panels));

    document.body.classList.toggle(
      "ambient-on",
      settings.solidAmbient !== false,
    );

    document.documentElement.style.colorScheme = isLight ? "light" : "dark";

    if (solid) {
      const seed = settings.solidSeed || (isLight ? "#c7d2fe" : "#0d1117");
      const p = derivePalette(seed, activeMode);
      const presetNow = presetById(settings.preset);
      const exact = presetNow?.seed ? presetNow.mode === activeMode : settings.solidExact && settings.mode !== "system";
      if (exact && HEX6.test(seed)) p.bg = seed;
      else if (!isLight && !settings.solidSeed) p.bg = accentGround(settings);

      document.body.classList.toggle("theme-light", isLight);
      document.body.classList.toggle("theme-dark", !isLight);

      const accent =
        settings.accentOverride ||
        settings.accentColor ||
        p.accent ||
        "#bcbeffff";

      const photoBg = $("photo-bg");
      if (photoBg) {
        photoBg.style.backgroundImage = "none";
        photoBg.style.backgroundColor = p.bg;
        photoBg.classList.add("active");
      }
      solidBgColor = p.bg;

      const tokens = accentTokens(accent, p.bg, presetSwatch(settings));
      const { ink, display } = tokens;
      const ui = Math.abs(Contrast.lc(tokens.ui, p.bg)) < 15 ? Contrast.readable(tokens.ui, p.bg, 22) : tokens.ui;
      el.removeProperty("--accent-wp");
      const accRgb = hexToRgb(ui);
      el.setProperty("--accent-color", ui);
      el.setProperty("--accent-ink", ink);
      el.setProperty("--accent-display", display);

      const tileBg = isLight ? PIN_TILE_LIGHT : PIN_TILE_DARK;
      el.setProperty("--pin-tile-bg", tileBg);
      el.setProperty("--pin-accent", Contrast.readable(ui, tileBg, 60));
      const tint = settings.pinTint === "on" || (settings.pinTint !== "off" && isLight);
      document.body.classList.toggle("icon-duotone", tint);
      if (tint) applyIconTint(ui, tileBg);
      el.setProperty("--accent-contrast", contrastText(ui));
      applyAccent2(el, ui, settings.accent2, p.bg, !!settings.accentGradient);
      el.setProperty("--accent-rgb", `${accRgb.r}, ${accRgb.g}, ${accRgb.b}`);

      const sRgb = hexToRgb(p.surface);
      el.setProperty("--board-rgb", `${sRgb.r}, ${sRgb.g}, ${sRgb.b}`);
      setNeutralGround(el, isLight);

      el.setProperty("--page-bg", p.bg);

      const bodyEl = document.body.style;
      bodyEl.setProperty("--board-text", p.onSurface);
      bodyEl.setProperty("--board-text-secondary", p.onDim);
      bodyEl.setProperty("--board-text-dim", p.onDim);
      bodyEl.setProperty("--board-text-hover", p.onSurface);
      bodyEl.setProperty("--board-border", p.border);
    } else {
      document.body.classList.toggle("theme-light", isLight);
      document.body.classList.toggle("theme-dark", !isLight);

      const accent =
        settings.accentOverride ||
        settings.wpExtractedAccent ||
        settings.accentColor ||
        DEFAULT_ACCENT;

      const { ui, ink, display } = accentTokens(
        accent,
        isLight ? "#f6f3ee" : "#090a0f",
        presetSwatch(settings),
      );
      const accRgb = hexToRgb(ui);
      el.setProperty("--accent-color", ui);
      el.setProperty("--accent-ink", ink);
      el.setProperty("--accent-display", display);
      el.setProperty("--accent-wp", Contrast.readable(display, inkGround(settings), INK_MIN_LC));

      el.setProperty("--pin-accent", Contrast.readable(ui, "#ffffff", 60));
      const tint = settings.pinTint === "on";
      document.body.classList.toggle("icon-duotone", tint);
      if (tint) applyIconTint(ui);
      el.setProperty("--accent-contrast", contrastText(ui));
      applyAccent2(
        el,
        ui,
        settings.accent2,
        isLight ? "#f6f3ee" : "#090a0f",
        !!settings.accentGradient,
      );
      el.setProperty("--accent-rgb", `${accRgb.r}, ${accRgb.g}, ${accRgb.b}`);

      const a = hexToRgb(accent);
      const rgb = isLight
        ? {
            r: Math.round(a.r * 0.06 + 248 * 0.94),
            g: Math.round(a.g * 0.06 + 241 * 0.94),
            b: Math.round(a.b * 0.06 + 226 * 0.94),
          }
        : {
            r: Math.round(a.r * 0.06 + 20 * 0.94),
            g: Math.round(a.g * 0.06 + 27 * 0.94),
            b: Math.round(a.b * 0.06 + 40 * 0.94),
          };
      el.setProperty("--board-rgb", `${rgb.r}, ${rgb.g}, ${rgb.b}`);
      setNeutralGround(el, isLight);

      if (!isLight) {
        const pageBg = {
          r: Math.round(a.r * 0.02 + 8 * 0.98),
          g: Math.round(a.g * 0.02 + 11 * 0.98),
          b: Math.round(a.b * 0.02 + 18 * 0.98),
        };
        const panel = {
          r: Math.round(a.r * 0.03 + 14 * 0.97),
          g: Math.round(a.g * 0.03 + 19 * 0.97),
          b: Math.round(a.b * 0.03 + 30 * 0.97),
        };
        const toHex = (c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0");
        el.setProperty("--page-bg", `#${toHex(pageBg.r)}${toHex(pageBg.g)}${toHex(pageBg.b)}`);

        el.setProperty("--panel-rgb", `${panel.r}, ${panel.g}, ${panel.b}`);
      } else {
        el.setProperty("--page-bg", "#f4f6f8");
        el.removeProperty("--panel-rgb");
      }

      const bodyEl = document.body.style;
      [
        "--board-text",
        "--board-text-secondary",
        "--board-text-dim",
        "--board-text-hover",
        "--board-border",
      ].forEach((v) => bodyEl.removeProperty(v));
    }

    applyWallpaperStyle();
    paintTopbar(settings);
    const ground = typeof boardBackdrop === "function" ? boardBackdrop((k) => el.getPropertyValue(k).trim()) : null;
    const alphaOf = { notes: strengths.notes, tasks: strengths.widgets, search: strengths.search };
    ["boards", "notes", "tasks", "search"].forEach((key) => {
      const color = settings[`${key}Background`];
      const on = HEX6.test(color || "");
      let dark = false;
      if (on) {
        const rgb = hexToRgb(color);
        el.setProperty(`--${key}-background-rgb`, `${rgb.r}, ${rgb.g}, ${rgb.b}`);
        if (key in alphaOf) {
          const t = Math.max(0, Math.min(1, alphaOf[key] / 100));
          const surface = Contrast.toHex(ground ? mixRgb(rgb, ground, t) : rgb);
          const ink = Contrast.ink(surface);
          dark = ink !== Contrast.INK_LIGHT;
          el.setProperty(`--${key}-ink`, ink);
          el.setProperty(`--${key}-accent`, Contrast.readable(el.getPropertyValue("--accent-color").trim() || DEFAULT_ACCENT, surface, 60));
        }
      } else {
        el.removeProperty(`--${key}-background-rgb`);
        el.removeProperty(`--${key}-ink`);
        if (key !== "notes") el.removeProperty(`--${key}-accent`);
      }
      if (key === "notes" && !on) {
        const base = el.getPropertyValue("--board-rgb").split(",").map((v) => Number(v.trim()));
        const rgb = base.length === 3 && base.every(Number.isFinite) ? { r: base[0], g: base[1], b: base[2] } : hexToRgb(isLight ? "#ffffff" : "#181a20");
        const t = Math.max(0, Math.min(1, strengths.notes / 100));
        const surface = Contrast.toHex(ground ? mixRgb(rgb, ground, t) : rgb);
        el.setProperty("--notes-accent", Contrast.readable(el.getPropertyValue("--accent-color").trim() || DEFAULT_ACCENT, surface, 60));
      }
      document.body.classList.toggle(`has-${key}-bg`, on);
      document.body.classList.toggle(`${key}-ink-dark`, on && dark);
      document.body.classList.toggle(`${key}-ink-light`, on && key in alphaOf && !dark);
    });
    document.body.classList.toggle("has-notes-banner", settings.notesBanner === "on");
    if (HEX6.test(settings.notesBannerColor || "")) el.setProperty("--notes-banner", settings.notesBannerColor);
    else el.removeProperty("--notes-banner");

    const metaTheme =
      document.querySelector('meta[name="theme-color"]') ||
      document.createElement("meta");
    metaTheme.name = "theme-color";
    const topColor = solid
      ? solidBgColor || (isLight ? "#ffffff" : "#0d1117")
      : isLight
        ? "#f8fafc"
        : "#090a0f";
    metaTheme.content = topColor;
    if (!metaTheme.parentNode) document.head.appendChild(metaTheme);

    const metaMs =
      document.querySelector('meta[name="msapplication-navbutton-color"]') ||
      document.createElement("meta");
    metaMs.name = "msapplication-navbutton-color";
    metaMs.content = topColor;
    if (!metaMs.parentNode) document.head.appendChild(metaMs);

    StorageManager.setBootBg(topColor);
    if (typeof repaintBoardInk === "function") repaintBoardInk();
    WidgetsRenderer.applyClockAppearance(settings);

    (window.requestIdleCallback || setTimeout)(() => {
      try {
        const live = getComputedStyle(document.documentElement);
        const tok = (k) => live.getPropertyValue(k).trim();
        localStorage.setItem(
          "et_popup_theme",
          JSON.stringify({
            light: isLight,
            accent: tok("--accent-color"),
            contrast: tok("--accent-contrast"),
            ink: tok("--accent-ink"),
            fill: tok("--accent-fill"),
          }),
        );
      } catch {}
    });

    try {
      document.body.style.removeProperty("--panel-rgb");
      const rgb = getComputedStyle(document.body).getPropertyValue("--panel-rgb").split(",").map((v) => Number(v.trim()));
      const hue = rgb.length === 3 && rgb.every(Number.isFinite) ? hexToHsl(Contrast.toHex({ r: rgb[0], g: rgb[1], b: rgb[2] })) : { h: 220, s: 0.05, l: 0.11 };
      const ground = hexToHsl(accentGround());
      const base = isLight ? [40, 0.3, 0.97] : [ground.h, ground.s, ground.l];
      el.setProperty("--color-bg-base", `${Math.round(base[0])} ${Math.round(base[1] * 100)}% ${Math.round(base[2] * 100)}%`);
      const flat = hexToRgb(hslToHex(base[0], base[1], base[2]));
      document.body.style.setProperty("--panel-rgb", `${flat.r}, ${flat.g}, ${flat.b}`);
      el.setProperty("--panel-rgb", `${flat.r}, ${flat.g}, ${flat.b}`);
    } catch {}
    el.setProperty("--bg-opacity", String(Number((Math.min(1, strengths.panels / 100) * (isLight ? 0.94 : 0.86)).toFixed(3))));
    document.dispatchEvent(new CustomEvent("et:theme-applied"));
  }

  function setMode(mode) {
    const settings = StorageManager.getSettings();
    const m =
      mode === "light" || mode === "dark" || mode === "system" ? mode : "dark";
    settings.mode = m;
    settings.modeLocked = m !== "system";
    StorageManager.save();
    applyTheme();
  }

  const WALLPAPER_PAINT_DEADLINE = 500;
  const DECODE_DEADLINE = 250;

  function waitForImagePaint(src) {
    if (!src) return Promise.resolve();
    if (document.hidden) return Promise.resolve();

    return new Promise((resolve) => {
      const img = new Image();
      let done = false;

      const finish = (loaded) => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(loaded || null);
        }
      };
      const timer = setTimeout(() => finish(null), WALLPAPER_PAINT_DEADLINE);
      img.onload = () => {
        if (!img.decode) return finish(img);
        Promise.race([
          img.decode().catch(() => {}),
          new Promise((r) => setTimeout(r, DECODE_DEADLINE)),
        ]).then(
          () => finish(img),
          () => finish(img),
        );
      };
      img.onerror = () => finish(null);
      img.src = src;
    });
  }

  function waitForVideoPaint(video) {
    if (!video || video.readyState >= 2) return Promise.resolve();
    if (document.hidden) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        video.removeEventListener("loadeddata", finish);
        video.removeEventListener("error", finish);
        resolve();
      };
      const timer = setTimeout(finish, WALLPAPER_PAINT_DEADLINE);
      video.addEventListener("loadeddata", finish, { once: true });
      video.addEventListener("error", finish, { once: true });
      video.load();
    });
  }

  const PACKAGED_WALLPAPER = "wallpaper/default.webp";

  const PACKAGED_WALLPAPERS = [
    { file: PACKAGED_WALLPAPER, name: "EshaalDev", accent: "#ffa1bd" },
    { file: "wallpaper/motorcycle.webp", name: "Motorcycle" },
    { file: "wallpaper/boat.webp", name: "Boat" },
  ];

  const extensionUrl = (file) => {
    try {
      if (HAS_EXT && EXT.runtime && EXT.runtime.getURL) return EXT.runtime.getURL(file);
    } catch {}
    return file;
  };

  const packagedWallpaperUrl = () => extensionUrl(PACKAGED_WALLPAPER);

  const packagedWallpapers = () => PACKAGED_WALLPAPERS.map((w) => ({ name: w.name, type: "image", value: extensionUrl(w.file), accent: w.accent }));

  async function applyPackagedWallpaper() {
    const settings = StorageManager.getSettings();
    if (settings.packagedWallpaperTried) return false;

    settings.packagedWallpaperTried = true;

    const untouched =
      !settings.backgroundType || settings.backgroundType === "solid";
    if (!untouched) {
      StorageManager.saveSettings();
      return false;
    }

    const url = packagedWallpaperUrl();
    try {
      const res = await fetch(url, { cache: "force-cache" });
      if (!res.ok) {
        StorageManager.saveSettings();
        return false;
      }
      const blob = await res.blob();
      if (!blob.size || !/^image\//i.test(blob.type || "")) {
        StorageManager.saveSettings();
        return false;
      }
    } catch {
      StorageManager.saveSettings();
      return false;
    }

    rememberWallpaper({
      id: "packaged-default",
      type: "image",
      value: url,
      name: "Default wallpaper",
    });

    await applyWallpaper("image", url, false);
    StorageManager.saveSettings();
    return true;
  }

  async function applyWallpaper(type, value, extract = true) {
    const settings = StorageManager.getSettings();
    if (settings.backgroundValue !== value || settings.backgroundType !== type) {
      if (settings.clockFill !== "gradient") settings.clockFill = "accent";
      ["clockColor", "greetingColor", "weatherColor", "dateColor", "dayColor"].forEach((k) => (settings[k] = ""));
      if ((type === "image" || type === "video") && settings.lastWallpaper?.value !== value)
        Object.assign(settings, { wallpaperFit: "cover", wallpaperZoom: 100, wallpaperPosX: 50, wallpaperPosY: 50 });
    }
    settings.backgroundType = type;
    settings.backgroundValue = value;

    const preset = packagedWallpapers().find((w) => w.value === value && w.accent);
    if (preset) {
      settings.wpExtractedAccent = preset.accent;
      delete settings.accentOverride;
    } else if (extract && (type === "image" || type === "video")) {
      autoExtractColor(
        await StorageManager.resolveMedia(value),
        type === "video",
      );
    }

    if (
      type === "image" &&
      typeof value === "string" &&
      /^https?:\/\//i.test(value)
    ) {
      (async () => {
        try {
          {
            const local = await localiseImage(value);
            if (local) {
              const stored = await StorageManager.putMedia(uuid(), local);
              settings.backgroundValue = stored;
              const data = StorageManager.getData();
              if (Array.isArray(data.wallpapers)) {
                const item = data.wallpapers.find((w) => w.value === value);
                if (item) item.value = stored;
              }
              StorageManager.save();
              StorageManager.pruneMedia();
            }
          }
        } catch {}
      })();
    }

    StorageManager.save();

    const videoBg = $("video-bg");
    const photoBg = $("photo-bg");
    const src = type === "image" ? "" : await StorageManager.resolveMedia(value);

    if (type === "video") {
      if (photoBg) photoBg.style.backgroundColor = "";
      if (videoBg) {
        videoBg.src = src;
        await waitForVideoPaint(videoBg);
        videoBg.classList.add("active");
        if (!document.hidden && !settings.performanceMode)
          videoBg.play().catch(() => {});
      }
      if (photoBg) photoBg.classList.remove("active");
    } else if (type === "image") {
      if (photoBg) {
        photoBg.style.backgroundColor = "";
        const shown = await wallpaperObjectUrl(value);
        await waitForImagePaint(shown);
        photoBg.style.backgroundImage = `url("${String(shown).replace(/"/g, "%22")}")`;
        photoBg.classList.add("active");
        applyWallpaperBlur();
      }
      if (videoBg) {
        videoBg.pause();
        videoBg.removeAttribute("src");
        videoBg.classList.remove("active");
      }
    } else {
      if (HEX6.test(settings.solidSeed || "")) {
        settings.backgroundValue = settings.solidSeed;
      } else if (HEX6.test(value || "")) {
        settings.solidSeed = value;
      }
      if (photoBg) {
        photoBg.style.backgroundImage = "none";
        photoBg.classList.add("active");
      }
      if (videoBg) videoBg.classList.remove("active");
    }

    applyWallpaperStyle();
    applyTheme();
  }

  async function autoExtractColor(rawMediaUrl, isVideo = false, toneOnly = false) {
    const mod = await loadTab("theme");
    return mod.autoExtractColor(rawMediaUrl, isVideo, toneOnly);
  }

  function applyCursor() {
    const url = StorageManager.getSettings().cursorUrl;
    const root = document.documentElement.style;
    const ok = typeof url === "string" && url.startsWith("data:image/");
    if (ok) root.setProperty("--app-cursor", `url("${url}") 0 0, auto`);
    else root.removeProperty("--app-cursor");
    document.body.classList.toggle("has-custom-cursor", ok);
  }

  function hexToRgb(hex) {
    let c = (hex || "#ffffff").replace("#", "");
    if (c.length === 3)
      c = c
        .split("")
        .map((x) => x + x)
        .join("");

    const parsed = parseInt(c, 16);
    const num = Number.isNaN(parsed) ? 0xffffff : parsed;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  const INK_MIN_LC = 60;

  const PIN_TILE_LIGHT = "#f8f7f3";
  const PIN_TILE_DARK = "#25262c";

  const FILL_MIN_LC = 25;

  const DISPLAY_MIN_LC = 35;

  function accentTokens(accent, bg, swatch) {
    const shown = HEX6.test(swatch || "") ? swatch : accent;
    const ink = readableInk(shown, bg);

    const display = Contrast.readable(shown, bg, DISPLAY_MIN_LC);
    const ui = HEX6.test(accent || "") ? accent : Contrast.readable(shown, bg, FILL_MIN_LC + 5);
    return { ui, ink, display };
  }

  const presetSwatch = (s) => (presetById(s.preset) ? s.accent2 : "");

  const SVG_NS = "http://www.w3.org/2000/svg";

  function applyIconTint(hex, tile = resolveMode() === "light" ? PIN_TILE_LIGHT : PIN_TILE_DARK) {
    if (!document.body || !HEX6.test(hex || "")) return;
    let svg = document.getElementById("etIconTintSvg");
    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.id = "etIconTintSvg";
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.setAttribute("aria-hidden", "true");
      svg.style.position = "absolute";
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.id = "et-icon-tint";
      filter.setAttribute("color-interpolation-filters", "sRGB");
      const grey = document.createElementNS(SVG_NS, "feColorMatrix");
      grey.setAttribute("type", "matrix");
      grey.setAttribute("values", "0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0");
      const curve = document.createElementNS(SVG_NS, "feComponentTransfer");
      ["feFuncR", "feFuncG", "feFuncB"].forEach((f) => {
        const fn = document.createElementNS(SVG_NS, f);
        fn.setAttribute("type", "table");
        fn.setAttribute("tableValues", "0 0.08 0.3 0.62 1");
        curve.appendChild(fn);
      });
      const tone = document.createElementNS(SVG_NS, "feColorMatrix");
      tone.setAttribute("type", "matrix");
      tone.dataset.role = "tone";
      filter.append(grey, curve, tone);
      svg.appendChild(filter);
      document.body.appendChild(svg);
    }
    const ink = hexToRgb(Contrast.readable(hex, tile, 60));
    const base = hexToRgb(tile);
    const row = (i, t) => `${((t - i) / 255).toFixed(4)} 0 0 0 ${(i / 255).toFixed(4)}`;
    svg.querySelector('[data-role="tone"]').setAttribute(
      "values",
      `${row(ink.r, base.r)} ${row(ink.g, base.g)} ${row(ink.b, base.b)} 0 0 0 1 0`,
    );
  }

  function wcagRatio(a, b) {
    const lin = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const lum = (hex) => {
      const { r, g, b: bl } = Contrast.toRgb(hex);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
    };
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  function readableInk(accent, bg) {
    let ink = Contrast.readable(accent, bg, INK_MIN_LC + 4);
    for (let lc = INK_MIN_LC + 5; wcagRatio(ink, bg) < 4.5 && lc <= 105; lc += 5) {
      ink = Contrast.readable(accent, bg, lc);
    }
    return ink;
  }

  const contrastText = (color) =>
    wcagRatio("#ffffff", color) >= wcagRatio("#14151a", color) ? "#ffffff" : "#14151a";

  const SliderValueEditor = (() => {
    function resolveSlider(label) {
      if (label.hasAttribute("data-slider-label"))
        return label.closest(".st-slider-row")?.querySelector('input[type="range"]') || null;
      const key = label.getAttribute("data-slider-val-key");
      if (key) return document.querySelector(`[data-surface-slider="${key}"]`);
      const id = label.getAttribute("data-slider-val");
      return id ? document.getElementById(id) : null;
    }

    function suffixOf(label) {
      return label.getAttribute("data-slider-suffix") ?? label.closest(".st-slider-row")?.dataset.unit ?? "";
    }

    function startEdit(label) {
      if (label.querySelector("input")) return;
      const slider = resolveSlider(label);
      if (!slider) return;

      const suffix = suffixOf(label);
      const min = Number(slider.min || 0);
      const max = Number(slider.max || 100);
      const original = label.textContent;

      const input = document.createElement("input");
      input.type = "number";
      input.className = "st-slider-val-input";
      input.value = slider.value;
      input.min = String(min);
      input.max = String(max);
      input.step = slider.step || "1";

      const commit = () => {
        const n = parseFloat(input.value);
        const clamped = Number.isFinite(n)
          ? Math.min(max, Math.max(min, n))
          : Number(slider.value);
        slider.value = String(clamped);
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        slider.dispatchEvent(new Event("change", { bubbles: true }));

        if (label.isConnected && label.querySelector("input"))
          label.textContent = `${clamped}${suffix}`;
      };

      input.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
          input.blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          label.textContent = original;
        }
      });
      input.addEventListener("blur", () => {
        if (label.contains(input)) commit();
      });
      input.addEventListener("click", (e) => e.stopPropagation());

      label.textContent = "";
      label.appendChild(input);
      input.focus();
      input.select();
    }

    function wire(root) {
      (root || document)
        .querySelectorAll("[data-slider-val], [data-slider-val-key], [data-slider-label]")
        .forEach((label) => {
          if (label.dataset.sliderValWired) return;
          label.dataset.sliderValWired = "1";
          label.setAttribute("tabindex", "0");
          label.setAttribute("role", "button");
          const name = label.closest(".st-slider-row, .se-label")?.querySelector("span")?.textContent?.trim();
          label.setAttribute("aria-label", `${name ? name + ": " : ""}type a value`);
          label.title = "Type a value";
          label.addEventListener("click", () => startEdit(label));
          label.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              startEdit(label);
            }
          });
        });
    }

    return { wire };
  })();

  function createFrameScheduler() {
    const pending = new Map();
    return function paintNextFrame(key, fn) {
      if (pending.has(key)) return;
      const entry = {};
      const run = () => {
        if (pending.get(key) !== entry) return;
        pending.delete(key);
        cancelAnimationFrame(entry.raf);
        clearTimeout(entry.timer);
        fn();
      };
      pending.set(key, entry);
      entry.raf = requestAnimationFrame(run);
      entry.timer = setTimeout(run, 32);
    };
  }

  window.SettingsShared = {
    createFrameScheduler,
    PRESETS,
    PRESET_GROUPS,
    presetById,
    HEX6,
    MAX_WALLPAPERS,
    MAX_VIDEO_BYTES,
    WP_MAX_PX,
    MAX_REMOTE_BYTES,
    liveVar,
    effectiveAccent,
    darkMedia,
    systemDark,
    rememberWallpaper,
    packagedWallpapers,
    readAsDataUrl,
    downscaleImage,
    optimiseVideo,
    localiseImage,
    localiseAllRemoteWallpapers,
    resolveMode,
    hslToHex,
    hexToRgb,
    accentTokens,
    contrastText,
    derivePalette,
    presetColours,
    guardInk,
    inkGround,
    colourGradient,
    clockGradient,
    widgetFill,
    widgetGradient,
    applySeed,
    applyAccent2,
    applyPresetShell,
    applyTheme,
    applyCursor,
    applyWallpaper,
    applyWallpaperStyle,
    applyWallpaperOverlay,
    applyWallpaperVignette,
    applyWallpaperBlur,
    setMode,
    waitForImagePaint,
    waitForVideoPaint,
    hydrateGalleryThumbs,
    openSideSheet,
    closeSideSheet,
    renderSideSheetContent: (...a) => renderSideSheetContent(...a),
    renderPageInto,
    releaseExternal,
    getActivePage: () => activePage,
    goToPage: (id) => goToPage(id),
    refreshNav: () => {
      if (activePage.startsWith("widget:") && !pageById(activePage)) goToPage("widgets");
      renderSettingsNav($("settingsSearch")?.value || "");
    },
    registerTab,
    loadTab,
    topbarStyle,
    surfaceStrengths,
    paintSwatches,
    closeColorPopover: () => closeColorPopover(),
    overallStrength,
    SliderValueEditor,
  };

  return {
    init,
    openSideSheet,
    closeSideSheet,
    applyTheme,
    applyPresetShell,
    setMode,
    applyWallpaper,
    applyPackagedWallpaper,
    autoExtractColor,
    applyCursor,
  };
})();

window.SettingsReady = Promise.resolve();
