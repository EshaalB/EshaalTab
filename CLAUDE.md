# EshaalTab

Vanilla-JS MV3 new-tab extension for Chrome and Firefox. No build step; plain scripts share globals through `window`.

## Rules
- No code comments.
- Must feel instant on Chromebooks and 2K screens. Packaged wallpapers are WebP, 3840px max (sources in `dev/wallpaper-src/`).
- Brand colours: Regal Navy `#0a356a`, Blush Pop `#ffa1bd` (`DEFAULT_ACCENT` in `js/core/platform.js`), Cream `#f8f1e2`. Never indigo or purple defaults.
- Corners only through `--r-xs`, `--r-sm`, `--r-md`, `--r-lg` and `--r-pill`, which the corner setting drives.
- Nested corners are concentric: inner radius = outer radius - padding, e.g. `max(0px, calc(var(--r-md) - 6px))`. Clamp at 0.
- The popup writes through `popupQueue` (`applyPopupOps`), never the whole `data` key.
- Don't rename stored keys without a migration.
- Commit or push only when asked.

## Verify
- Regression tests: `dev/*.test.cjs` (home-todos, settings-simplicity, customization, widget-gradients, settings-picker, visual-fixes).
- Build: `cmd //c ".\build-zip.bat < nul"` and `cmd //c ".\build-firefox-zip.bat < nul"`, which write to `release-zips/`. The `dev/` folder is excluded.
- UX rule IDs to check against: `dev/ux-laws.md`.
