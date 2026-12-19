# CSS audit and cleanup

Scope: 12 stylesheets in `index.html` load order (tokens → layout → search-controls → boards → popovers → dock → home-grid → notes-palette → timer-dialogs → interaction-states → settings → overrides), plus `popup.html`'s inline styles. No Tailwind, CSS modules or CSS-in-JS. Inline `style` attributes in the JS are dynamic values (positions, colours), not static design.

**Safety net:** every pass was checked against 84 screenshots: Home, Boards, Notes, all 14 Settings pages, a dialog, a toast and the popup, in light and dark at 1440px and 420px. Animations were frozen and the clock mocked. Two baseline runs were pixel-identical, and every pass below ended with **0 of 84 screenshots changed**.

## Results

| Pass | Change | Result |
| --- | --- | --- |
| 1. Dead CSS | Selectors using only unused classes (the removed Customize sheet, old widget editor, old privacy note, unused icon classes) | 96 selectors removed |
| 2. Conflicts | Declarations overridden later in the cascade by the same selector, in the same media or container context and with the same or higher importance. Same-rule fallbacks such as `height: 100vh; height: 100dvh` were kept. | 72 dead declarations removed |
| 3. Tokens | Hardcoded animation durations in popovers, dialogs and the timer moved onto `--dur-2`/`--dur-3`, so they follow the faster low-power mode (`html.is-lite`) | 12 values |
| 3. Tokens | Raw arranging z-indexes 40/41/45 moved onto a new `--z-arrange` layer token | 3 values |
| | **Total** | 12,817 → 12,202 lines (−615) |

A mistake was caught and reverted. The first pruning run also dropped selectors like `:is(.dead, .live)`, and the visual diff flagged 44 changed Settings screens. The CSS was restored from the v2.0.300 build and the pruner fixed to ignore dead classes that only appear as one alternative inside `:is()`.

## Checked and left as is (deliberate)

| Finding | Why it stays |
| --- | --- |
| `--dur-*` redefined in `layout.css` under `html.is-lite` | An intentional faster motion scale for low-power devices, not a conflict |
| Small z-index values (1–11) | Local stacking inside one component, not global layers. Global layers already use the `--z-*` scale (raised → tooltip). |
| Dynamic classes such as `shadow-${part}-${k}`, `home-corner-${c}`, `et-note-bg-${c}`, `is-${tone}` | Built in JS, so they look unused to a text search |
| 156 `!important` rules | See below |

## Not done: needs a dedicated pass

1. **`!important` (156)**
   - Concentrated in `layout.css` (45) and `overrides.css` (42).
   - Most fight other `!important` rules for states the screenshot net doesn't cover: wallpaper mode, hover, arranging, performance mode and reduced motion.
   - Removing them safely needs those states added to the visual tests first.
2. **`overrides.css` as a "fixes" file**
   - Its rules should move to their owning files (`settings.css`, `layout.css`, `dock.css`).
   - That changes the cascade order for each moved rule, so each move needs the same visual check.
3. **Colours: 61 distinct hex values**
   - Mostly brand presets, semantic colours and favicon or app colours.
   - The fragmented ones are in the pomodoro and flip clock (`#0b0b0c`, `#111214`, `#151618`…), which could become 2–3 flip tokens.
4. **Radii: 36 distinct values**
   - Most go through `--r-*` tokens.
   - The remaining one-offs (2px, 5px, 6px) are small inner elements.

## Score (0 = intentional, 10 = severe)

| Area | Before | After |
| --- | ---: | ---: |
| Dead CSS | 6 | 2 |
| Conflicting rules | 5 | 2 |
| Specificity / `!important` | 7 | 7 |
| Token use (motion, layers) | 4 | 2 |
| File architecture (`overrides.css`) | 6 | 6 |
