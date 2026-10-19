# EshaalTab code audit

Scope: all 28 JS files (23.3k lines), 12 CSS files (12.4k lines), `index.html`, `popup.html`, both manifests and `dev/`. There is no build step, no bundler and no npm dependency; plain browser scripts share globals through `window`.

## A. Architecture map

| Area | Files | Responsibility |
| --- | --- | --- |
| Boot | `core/boot.js`, `main.js` | Pre-paint theme and layout hints; ordered `init()` of every module |
| Platform | `core/platform.js` | `EXT`/`HAS_EXT` browser bridge, sanitising (`setSafeHTML`, `escapeHtml`), favicons, colour contrast, fonts |
| Storage | `core/storage.js` | Single owner of `chrome.storage` for the new tab: settings and data load and save, sync, media (wallpapers) by `ref:` id, migrations, sanitising |
| Domain | `core/data.js` | Boards, bookmarks, pins, notes (BoardManager, BookmarkManager, NotesManager) |
| Browser features | `core/browserext.js` | Tabs, history and bookmarks search; stashing |
| Home | `ui/home-grid.js`, `ui/home-widgets.js`, `ui/notes-home.js`, `ui/pinned-boards.js` | Canvas layout and arranging; clock, date and weather; pins and tasks; pinned boards |
| Pages | `ui/render.js`, `ui/notes-home.js`, `ui/sessions.js`, `ui/search.js` | Boards view, Notes view, saved sessions, quick search palette |
| Settings | `ui/settings-core.js` + `settings-{theme,widgets,data,search,help,support}.js` (lazy modules) + `ui/dock.js` | Settings panel shell and pages. `dock.js` renders the Appearance, Wallpaper, Effects, Presets, Home widgets and per-widget pages into the panel. |
| Messaging | `ui/timer-notifications.js`, `ui/tour.js`, `ui/whats-new.js` | Toasts, focus timer, onboarding tour, release notes |
| Extension | `extension/background.js`, `extension/popup.js` | Service worker (context menu, shortcut save), toolbar popup |

## B. Highest-risk files

| File | Problem | Complexity | Priority |
| --- | --- | ---: | ---: |
| `ui/dock.js` | Carries a whole second UI: the standalone Customize sheet, which nothing can open any more. Sixteen `settingsHost?.isConnected ? … : …` forks render two versions of every page. | 5 | 1 |
| `css/overrides.css` | 800 lines whose purpose is overriding other files; 25 `!important`; it had duplicated blocks (fixed). | 4 | 3 |
| `ui/settings-core.js` | 3.2k lines: shell, nav, colour picker, theming, wallpaper pipeline and slider editor in one closure | 4 | Report only (splitting is high-risk with no test harness for every path) |
| `css/layout.css` | 2.5k lines, 45 `!important` | 4 | Report only |
| `core/storage.js` | Large, but owns persistence and migrations deliberately | 3 | Do not touch (user data) |

## C. Duplication report

| Kind | Where | Decision |
| --- | --- | --- |
| Dead parallel UI | `dock.js` standalone sheet versus the Settings-hosted pages | Remove the sheet |
| Near duplicate | `clockStyleOf` in `dock.js` and `home-widgets.js`; the dock copy ignores newer clock styles | One source: `WidgetsRenderer.clockStyleOf` |
| Name clash | `isWeb` defined twice in `browserext.js` (tab versus URL) | Rename the tab version to `isWebTab` |
| Conceptual, not duplicate | `normalizeUrl` in `data.js` (accepts `chrome:` bookmarks) versus `sessions.js` (requires a web host) | Keep both; different rules |
| Lazy proxy | `autoExtractColor` in `settings-core.js` forwards to the lazily loaded theme module | Keep; it avoids loading the module at boot |
| Separate context | `popup.js` theming versus `settings-core` | Keep; the popup is a separate page without the app's modules. It now reads the app's resolved colours from `et_popup_theme`. |

## D. Dead-code report

- **`dock.js`:** `open()`, `toggle()`, the overlay close and transition logic, tab-strip rendering and its click handler, the MutationObserver that resyncs sheet tabs, and the non-Settings branch of `styleHtml`, `widgetsHtml`, `presetsHtml`, `boardsTabHtml`, `notesTabHtml`, `searchBody`, `placementRows`, `fold` and `mountStyle`.
- **`dock.js`:** `openStyle()` (exported, never called; already removed).
- **`index.html`:** the `#dockSheetOverlay` markup.
- **`css/dock.css`:** `.et-dock-sheet …` rules.
- **`popup.js`:** `hexToRgb` (never called); `contrastText` is a one-line wrapper.
- **Comments:** four comments in code, which goes against the project rule.

## E. State problems

| State | Problem | Decision |
| --- | --- | --- |
| `current`, `sub`, `settingsHost`, `widgetOnly` in `dock.js` | `sub` (the Style sub-page) only exists for the dead sheet | `sub` goes with the sheet |
| `openCard` and `settings.openWidgetCard` | Now derivable from the per-widget page (`widget:<id>`) | Keep the setting (stored in user data) |
| Scroll position | `render()` read the wrong element (the content host, not the scroller) | Fixed |

## F. Abstraction problems

- **Unneeded double layer:** `fold()` returns either `<details class="et-dk-fold">` (sheet) or a Settings section. Only the Settings branch is live.
- **Unnecessary exports:** `ControlDock` exports `widgetsHtml`, `presetsHtml` and the `handle*` handlers, which no other file uses.

## G. Chrome-extension concerns

| Area | Finding |
| --- | --- |
| Storage | Centralised in `StorageManager`. `popup.js` and `background.js` access `chrome.storage.local` directly, which is correct, because they run without the app's modules. Keys are `data`, `settings`, `media:<id>` and `writer`. |
| Wallpaper | Images are stored as base64 in `chrome.storage.local`. Display now goes through an IndexedDB Blob copy (`et-wallpaper`), which is a cache only; storage format unchanged. |
| Permissions | Optional `tabs`, `bookmarks` and `history` are now requested in context (stash, import); there is no startup prompt. Nothing new was added. |
| Service worker | Stateless apart from the context-menu set-up; no module state is relied on across wakes. |
| `innerHTML` | All writes go through `setSafeHTML` with escaped interpolation; note HTML is sanitised by `NoteHTML.clean`. |

## H. Highest-value simplifications

Before:
```js
function fold(key, label, html, column = "style") {
  if (settingsHost?.isConnected) { /* settings section or details */ }
  return `<details class="et-dk-fold">…`;
}
```
After: a single branch, since Settings is the only host.

Before (dock.js, 16 times):
```js
if (settingsHost?.isConnected) return settingsVersion;
return sheetVersion;
```
After: the Settings version only, with the sheet version deleted.

## Scores (0 = clean, 10 = severe), before this pass

| Area | Score | Why |
| --- | ---: | --- |
| Dead code | 7 | A full unreachable UI in `dock.js` plus its markup and CSS |
| Architecture inconsistency | 6 | Every page rendered two ways |
| CSS duplication | 6 | An `overrides.css` override layer and 115 `!important` rules |
| Component complexity | 6 | `settings-core.js` and `dock.js` above 2k lines |
| Duplication | 3 | A few near duplicates |
| Over-abstraction | 3 | Mostly direct code; the main issue was the dual host |
| Chrome API duplication | 2 | Centralised |
| Generated-comment noise | 1 | Four comments |
| Dependency bloat | 0 | No dependencies |

## Refactor results

| Change | Result |
| --- | --- |
| Removed the unreachable Customize sheet from `dock.js` | 2,112 → about 1,700 lines (the per-widget pages added since then are included) |
| Removed `#dockSheetOverlay` markup and 27 `.et-dock-sheet` CSS rules | `dock.css` is 3 KB smaller |
| Every page rendered two ways (`settingsHost?.isConnected` forks) | One render path |
| Scroll position stored in two places (`dockScroll` and the Settings scroll) | One source of truth (Settings) |
| `clockStyleOf` duplicated, and the copy was missing newer styles | One helper (`WidgetsRenderer.clockStyleOf`) |
| `isWeb` defined twice in one file with different meanings | `isWebTab` for tabs, `isWeb` for URLs |
| `popup.js` `hexToRgb` (unused) and `contrastText` (one-line wrapper) | Removed |
| Dead `openStyle`, the weather Save button handlers and 3 unused icons | Removed |
| Remaining code comments | None left in `js/`, `css/` or the HTML |

**Intentionally not changed**
- **`settings-core.js` (3.2k lines):** splitting it without coverage of every path risks breaking Settings.
- **`overrides.css` and its 40 `!important` rules:** most override `!important` rules elsewhere. Removing them needs a CSS-wide specificity pass with visual checks on every surface.
- **Storage keys and format:** untouched. The old `dockScroll` and `openWidgetCard` keys are now ignored but left in place for compatibility.

**Behaviour changes:** none, apart from the scroll fix logged earlier, where toggles no longer jump to the top.

## Project-wide pass (vibe-code residue)

| Area | Found | Fixed |
| --- | --- | --- |
| Data safety (P0) | The popup rewrote the whole `data` key when saving a bookmark, read-later page or tab stash. An open new tab (especially a background one that hadn't synced yet) could later save its older copy over it and lose the popup's save. | The popup now adds operations to a `popupQueue` key. One shared helper, `applyPopupOps` in `platform.js`, is used by both the popup (for its own view) and the tab (to apply them). Tabs apply the queue on boot and whenever it changes, the same pattern as `inboxQueue` and `clipQueue`. The stored data format is unchanged. |
| Migration bug | The to-do migration created a "Tasks" note without the `tasks` flag, so the Tasks page would make a second one. | Flag added. |
| Default colour | Indigo `#6366f1` was a fallback in about 20 places, and **Reset accent** set the accent to indigo instead of the product default. | One `DEFAULT_ACCENT` (`#bbd6fd`, the shipped default). Unreachable CSS fallbacks removed. Reset now returns to the real default, and popup-created Inbox boards use the theme colour like every other board. |
| Duplicate helpers | `isWeb` was defined 4 times (3 copies in `sessions.js`), `todayKey` twice, and there were 3 versions of "tabs to a new board". | One `isWeb` in `platform.js`, one `todayKey`, and one `boardFromTabs` shared by sessions, read later and workspaces. |
| Dead code | 10 icons in the shared icon table were never used (weather draws its own; coffee, sunset, sparkles and moon were unused), plus 4 dead CSS classes. | Removed. |
| Copy | 4 long Settings hints (two sentences each). | Cut to one short line. No marketing wording ("seamless", "powerful" and so on) was found anywhere. |
| Manifest | Every permission is used: `search` for the search bar, `favicon` for icons, and `tabs`, `bookmarks` and `history` as optional permissions requested in context. | No change. |

**Intentionally unchanged**
- **The 154 `!important` rules:** most of them override other `!important` rules. Removing them safely needs a full specificity pass checked against screenshots of every surface.
- **`settings-core.js` at 3,200 lines:** splitting it without tests covering every Settings path is risky.
- **The backdrop blur on boards ("glass") and the dialog overlay:** glass is a user-selected look, and the blur behind dialogs serves to separate them from the page.
- **Hidden tabs saving data that has already gone stale, between tabs:** this is a wider sync design issue. The popup path, which was the common case, is fixed.
