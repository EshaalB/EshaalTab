# EshaalTab UI audit

Evidence: every surface was captured in light and dark (Home, a toast, a dialog, Boards, Notes, Settings, the popup), and the CSS was checked for token use. Rule IDs refer to dev/ux-laws.md.

## A. Product diagnosis

**Surfaces**
- New-tab page: Home, Boards and Notes.
- A Settings sheet inside the new tab.
- A toolbar popup.
- Context-menu and keyboard-shortcut save.

**Purpose of the new tab:** to let the user search, or jump to a saved site, within two seconds of opening a tab, with time and today's tasks visible at a glance.

**Purpose of the popup:** to let the user save or stash the current tab in one click.

**Most important actions**
1. Type in the search bar.
2. Click a pinned link.
3. Tick a task.
4. In the popup: Save bookmark.

**Current hierarchy**

| Surface | Verdict |
| --- | --- |
| Home | Correct order: clock, then greeting, search, pins and tasks. |
| Boards | The board objects dominate correctly. |
| Notes | One huge saturated slab, so nothing leads the eye. |
| Popup | Status card, three equal-weight buttons, then the stash list. The primary action is clear, but the rest is flat. |
| Settings | A large list of switches, then a long editor. |

## B. AI-slop findings

| Element | Problem | Severity | Decision | Reason |
| --- | --- | ---: | --- | --- |
| Pastel accent used as text | `#bbd6fd` "Undo" on white is about 1.4:1 contrast. 25 rules paint text with `--accent-color` instead of `--accent-ink`. | 4 | Replace | Fails WCAG and makes actions invisible. `--accent-ink` already exists for text. |
| Toast "Undo · Dismiss" plus × | Two ways to close the same toast. | 2 | Remove | Duplicate explanation (§37). Keep the × and the one action. |
| Delete dialog icon | A red × inside a red square reads as "close", not "delete". | 3 | Replace | Jakob's law: use a trash glyph for delete and a ! for warnings. |
| Board cards cut the last row mid-label | `max-height: 280px` with a hidden scroll clips "Notebook…" in half, which looks broken. | 3 | Refine | Snap the height to whole rows and fade the bottom edge so it reads as scrollable. |
| Tasks card in dark pastel-blue | Blue heading and task text on a blue card. | 3 | Refine | The card colour is the preset's deliberate identity, so it stays. The text was the defect: it now uses the board text colour unless the user picks a task colour. |
| Notes page in dark | The editor and clipboard are both saturated preset slabs. | 1 | Keep | The preset's own colour. White text on it passes contrast. |
| Clipboard empty state | "Paste a command or link above to save!" has an exclamation mark, centred grey text and a decorative icon. | 1 | Refine | Operational copy, no exclamation. |
| Weather "Add your city" | Bold, same weight as the date, so it competes with real data. | 2 | Refine | An empty state should read lighter than data. |
| Popup labels | "Target Board" and "Save Bookmark" in Title Case, "STASHED TABS" in letter-spaced caps. | 1 | Refine | One casing rule (sentence case) everywhere. |
| Popup buttons | Read later and Stash have the same weight and both are full width. | 2 | Refine | Keep one primary. The other two become a secondary pair on one row. |
| Composer task box | Pointer cursor on a decorative checkbox that does nothing. | 2 | Remove | False affordance (law of similarity). |
| Weather widget | Clickable `span` with no tabindex or role. | 4 | Refine | No keyboard path (KB-1). |
| Radii | 18 distinct values (2, 4, 5, 6, 8, 10, 14, 20, 24, 999, 50%…). | 2 | Refine | Collapse to 4 roles. |
| 1px borders | About 100 declarations. Settings sections have both a border and a tint. | 2 | Refine | Keep borders for inputs, overlays and selection. Sections get the tint only. |
| Backdrop blur | 52 declarations. | 1 | Keep | Earned on wallpaper mode, where surfaces float over a photo. Already disabled in solid and lite modes. |
| Ellipsis on boards | Holds 8 or more actions (rename, colour, pin, open all, move, delete…). | 0 | Keep | A real overflow menu. |

## C. Design-system findings

**Colours**
- Roles exist (`--accent-color`, `--accent-ink`, `--accent-fill`, `--text`, `--text-dim`, `--danger`), but text often uses the fill colour.
- Pastel presets make that visible in light mode.

**Typography**
- Helvetica body with Akzidenz headings. The font sizes in use are 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21 and 28 px.
- The metadata steps (10/11/12/13) are too close together, and 10px appears once.
- Clock numerals: digital digits are tabular and readable.

**Spacing:** the token scale is 4/8/12/16/20/24/32 and is mostly respected. Some one-off values remain: 3px, 5px, 14px and 19px.

**Radii:** several roles. Dialogs are now 24 and pills 999.

**Borders:** overused on Settings sections, and nested in places (a section border with an inner card border).

**Shadows:** used on overlays, which is fine. A few cards use them in solid mode, which is unnecessary.

**Icons:** a single 2px-stroke outline family. The top bar is now 20px throughout, and dialog icons are 22px.

## D. Relevant UX-law violations

| Law | Where |
| --- | --- |
| Law of similarity | The decorative composer checkbox looks clickable. Settings sections and folds share one style although folds are interactive. |
| Von Restorff | The accent marks too many things in the toast (bar, icon, action text), so the action no longer stands out. |
| Cognitive load | Undo and Dismiss next to × on toasts. |
| Jakob's law | × used as a delete icon. |
| Fitts's law | The toast × is 24px, which is fine, but it sits right next to the action. Acceptable. |
| Accessibility | Pastel text contrast, weather with no keyboard path, and focus rings shown on programmatic focus. |

## E. Chrome-extension-specific issues

**Popup**
- 600px tall with a single stash item. The density is fine.
- The "page can't be saved" state is shown in a large card. This is the common state on chrome:// pages, so it should be quieter.

**Permissions:** now requested in context: tabs for stashing and bookmarks for import.

**Feedback:** toasts exist, Saved ✓ shows in the popup, and the theme follows the app.

**States:**
- Empty states exist for Boards, Notes, Clipboard and Tasks.
- Offline weather: the weather fetch has no visible error state beyond the toast. Not changed now.

## F. Identity

What already makes EshaalTab recognisable:
1. The pill geometry of the search bar, top-bar groups and buttons.
2. The pastel colour presets.
3. The large tabular clock.
4. Round pinned-link tiles.

What makes it feel generic:
- Accent-tinted slabs in dark mode.
- Bordered and tinted Settings sections that look like an untouched component library.
- Inconsistent radii.

Signature decisions to reinforce:
- Pills for every interactive control.
- A 14px radius for containers and 24px for overlays.
- Neutral elevated surfaces, with the accent reserved for action, selection and status.

## G. Prioritised fixes

**P0, usability**
1. Use `--accent-ink` for every piece of text or icon drawn in the accent colour, keeping `--accent-color` and `--accent-fill` for fills and bars.
2. Give the weather widget role="button", tabindex 0 and Enter/Space support.
3. Remove the false affordance on the composer checkbox.
4. Delete dialogs use a trash glyph.

**P1, hierarchy and structure**
1. Toasts: drop "Dismiss", keep × plus one action.
2. Board cards: show whole rows only and fade the overflow edge.
3. Task text and heading use the board text colour on preset-coloured cards.
4. "Add your city": regular weight and dimmed, as an empty state.

**P2, identity**
1. Radius roles: 6 (chips and inputs inside rows), 14 (containers and boards), 24 (overlays), 999 (interactive pills).
2. Settings sections: no outline, a tint only. Folds keep the outline, since they are interactive (law of similarity).

**P3, polish**
1. Sentence case throughout the popup.
2. Popup secondary actions side by side.
3. Clipboard empty-state copy.
4. Retire the 10px font size.

## Design system (target)

### Colour roles
| Role | Token | Notes |
| --- | --- | --- |
| Background | `--page-bg` | |
| Surface | `--surface-base` / panel | Neutral |
| Elevated surface | `--panel-solid` | Neutral, never accent |
| Primary text | `--text` | |
| Secondary text | `--text-dim` | |
| Muted text | `--text-faint` | |
| Border | `--border-soft` | For inputs, overlays and selection only |
| Accent fill | `--accent-fill` | Buttons, switches, bars |
| Accent text | `--accent-ink` | Links, text actions, selected labels |
| Hover | `color-mix(--text 6–8%)` | |
| Selected | `--accent-color` at 14% plus `--accent-ink` text | |
| Success / warning / error | `--success` / `--warning` / `--danger` | |

### Type
| Role | Size / weight |
| --- | --- |
| UI title (page) | 20 / 650, display font |
| Section heading | 13 / 650 |
| Body | 14 / 400 |
| Control | 13 / 600 |
| Metadata | 12 / 400, `--text-dim` |
| Numeric (clock) | Tabular figures |

### Spacing
4, 8, 12, 16, 24 (plus 32 for page gutters).

### Radii
| Value | Use |
| --- | --- |
| 6 | Small inner elements |
| 14 | Containers |
| 24 | Overlays and dialogs |
| 999 | Interactive pills and switches |

### Icons
- 2px-stroke outline, never filled except for status.
- 16px in rows, 20px in the top bar and controls, 22px in dialogs.

### Borders
Use them for:
- inputs
- overlays (dialog, menu, toast)
- the selected state
- interactive folds

Do not use them for static section groups.

### Shadows
Use them for overlays only (menus, dialogs, toasts, the Settings sheet) and for floating elements on a wallpaper.

---

# AI-slop review (second pass)

## 1. First impression (3 seconds)
**Home:** clear. The clock is the focal point, then search, pins and tasks. It reads as a new tab immediately.

**Settings, before:**
- An 800px sheet covering more than half the window.
- A centred logo plus title.
- Three-column grids of switches with editors stacked underneath.
- A wall of controls with no clear first step.

**Settings, after:**
- A 660px sheet with a left-aligned title.
- The sidebar shows where you are, and each enabled widget is a page.
- One column, read top to bottom.

## 2. Visual slop list (found → action)
| Element | Problem | Action |
| --- | --- | --- |
| Settings header | Centred 34px logo and a 24px title in an 84px band | Left-aligned 22px mark and 17px title, about 60px tall |
| Settings width | `min(90vw, 800px)` | `min(94vw, 660px)` |
| Sidebar | Group title indented 8px, items 12px. A 13px bold heading over 15px items inverted the hierarchy. | Both at 12px. Group titles 12px dim, items 14px, sub-pages 13px with a guide line. |
| Widget editor | List and editor on one page, 3–4 column switch grids | List page plus one page per enabled widget |
| "Everyday settings" heading | Filler label | Removed |
| Page descriptions | Repeated the title ("Choose your colours…") | Kept only where they add information (Home widgets, Notes) |
| Controls | 30, 32, 36 and 38px heights; 11–12px text; 8px, 10px and pill radii mixed | 34px, 13px/600, pill. Selects and inputs match. |
| Full-width utility buttons | "Reset accent colours" and "Add a link" stretched across the card | Sized to their content |
| Wallpaper delete × | 18px target | 24px |

## 3. Icon audit
| Icon | Verdict | Reason |
| --- | --- | --- |
| Gear (Settings) | Keep | Universal |
| 3×3 grid (App launcher) | Keep | Google's own convention |
| Boxed magnifier (Quick search) | Keep | Search plus a "window" hint for the palette |
| ⌘ glyph (Quick search in list) | Keep | Matches the Ctrl/⌘ K shortcut |
| Window rectangle (Library, top left) | Replace later | Ambiguous; it only works because of its tooltip. A stacked-pages icon would say "saved items". |
| Timer | Keep | Recognisable |
| Board tile (pinned boards) | Keep | Product-specific: it draws the board's columns |
| Ellipsis on boards | Keep | A real overflow of 8 or more actions |
| Right chevrons in the widget list | Keep | They navigate to the widget's page and appear only where a page exists |
| Trash in delete dialogs | Keep | Replaced a misleading × |

## 4. Size audit
- **Panel width:** it was driven by a 3-column switch grid, not by content. Settings content is labels, switches and short controls, about 420px of reading width.
- **Header height:** 84px for a title. Branding does not need that height inside a tool panel.
- **Control heights:** five different heights in one panel, with nothing linking size to importance. Now there is one height (34px), and importance is shown by fill (primary versus neutral), not size.
- **Nav column:** 196px was wide enough to float labels. 184px fits "Backgrounds & motion" on one line.

## 5. Layer audit
| Stack | Removed |
| --- | --- |
| Section card → bordered card → tinted body | The section border; static groups are tint only |
| Section → "Everyday settings" heading → controls | The heading |
| Toast → tinted gradient background → border → icon tile | The gradient; now a solid card, accent bar and icon |
| Page → card → full-width neutral button | The width; buttons sit at content width |

## 6. Composition
- **Home:** a centred stack is right for a glanceable new tab. The clock sits near the upper third, so the focal point is correct.
- **Settings:** the left sidebar plus a single content column gives a left-aligned reading edge. Spacing varies: 8px inside rows, 12px between rows, 16px between groups, 24px under the page title.

## 7. New-user audit
| Question | Answer now |
| --- | --- |
| Where do widget settings live? | Under Home widgets in the sidebar, one page per widget you turned on |
| What is saved automatically? | Everything; no Save buttons in Settings |
| What needs confirmation? | Only destructive actions (trash dialog) |
| Remaining confusion | The Library icon (see icon audit) |

## 8. Copy changes
| Before | After |
| --- | --- |
| Use the switches to show or hide widgets. Click a widget's name to edit it. | Switch widgets on or off. Each one you turn on gets its own page below. |
| Everyday settings | (removed) |
| Choose your colours, fonts and interface style. | (removed) |
| Clock, date & weather (sidebar) | Clock & date |
| Paste photo or .mp4 URL… | Image or .mp4 link |

## 9. Scores (0 = bespoke, 10 = AI-generated)
| Category | Before | After |
| --- | ---: | ---: |
| Generic sizing | 7 | 3 |
| Weak hierarchy (Settings) | 7 | 3 |
| Card/panel overload | 6 | 3 |
| Border overload | 6 | 3 |
| Radius overload | 6 | 2 |
| Excess text | 5 | 2 |
| Generic iconography | 3 | 2 |
| Over-layering | 5 | 2 |
| Generic copy | 3 | 1 |
| Component-library fingerprint | 5 | 3 |
| Lack of product identity | 3 | 2 |
| New-user confusion | 6 | 3 |
| Visual composition | 4 | 2 |
| Readability | 4 | 2 |
