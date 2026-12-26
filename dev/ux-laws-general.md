# UX/UI rules for any app

A portable rulebook for reviewing and building interfaces. It draws on Laws of UX, Nielsen Norman Group, IBM Carbon, the W3C ARIA Authoring Practices, WCAG 2.2 and Wikipedia's guide to signs of AI writing. Each rule has an ID so reviews and commits can cite it, for example "fixes DLG-3".

How to use it: copy this file into a project, then add a line to that project's `CLAUDE.md` (or README), such as "Check UI changes against the rule IDs in docs/ux-laws-general.md." A file alone fixes nothing; it works when reviews and changes are checked against it.

## 1. Laws

| ID | Law | Rule |
| --- | --- | --- |
| L-AES | Aesthetic-usability effect | Polish earns patience. One consistent shape, radius and shadow language across every surface. |
| L-CHO | Choice overload / Hick's law | Show the few options most people change. Everything else sits one click away under a clearly named fold. |
| L-CHK | Chunking / Miller's law | Groups of about 3 to 7 controls, each under a short heading. |
| L-CLD | Cognitive load | One way to do each thing. No duplicate controls for the same setting. |
| L-DOH | Doherty threshold | Every control responds within 400 ms. Apply changes live where it is safe, without a Save button. |
| L-FIT | Fitts's law | Targets are at least 24 px (WCAG minimum), 32 px on desktop and 44 px on touch. Close and confirm sit near where the pointer already is. |
| L-JAK | Jakob's law | Behave like the platform: Esc closes, Enter confirms, Tab moves, Ctrl or Cmd+K searches, links look like links. |
| L-REG | Common region / proximity | A card or region means "these belong together". Do not put a card inside a card. |
| L-SIM | Similarity | The same kind of control looks the same everywhere: one switch, one slider, one chip style. |
| L-PRG | Prägnanz | Simple, memorable silhouettes with one radius family. |
| L-MMD | Mental model | Name things after what people see, not internal terms. |
| L-PAU | Paradox of the active user | People skip manuals. Teach in place with empty states and hints, never a wall of text. |
| L-PEK | Peak-end rule | The first run and every confirmation are peaks. Make them calm and quick. |
| L-POS | Postel's law | Accept loose input (URLs without https, mixed-case names, pasted spaces). Store and show it tidily. |
| L-SEL | Von Restorff | One primary action per surface. If everything is highlighted, nothing is. |
| L-SER | Serial position | Most used option first, reset and danger actions last. |
| L-TES | Tesler's law | Complexity moves into smart defaults, not onto the user. |
| L-ZEI | Zeigarnik / goal gradient | Show progress ("2 of 5") in multi-step flows. |

## 2. Nielsen's 10 heuristics, as checks

| ID | Check |
| --- | --- |
| H1 | Every action gives visible feedback (state change, live preview or toast). |
| H2 | Plain words, no jargon, one spelling convention throughout. |
| H3 | Undo for destructive actions. Esc always exits. |
| H4 | One name per feature everywhere ("Tasks", never "To-dos" in one place and "Tasks" in another). |
| H5 | Prevent errors: confirm irreversible actions, disable impossible ones. |
| H6 | Show the current value next to each control. |
| H7 | A keyboard path exists for every mouse action. |
| H8 | Minimal surface: rarely used controls sit behind one fold. |
| H9 | Error messages say what happened and how to fix it. |
| H10 | Help in context: tooltips, empty states and a searchable help page. |

## 3. Must-haves

Every shipped screen passes these. A failure here blocks release.

### States
- ST-1: Every view designs five states: empty, loading, partial, full and error.
- ST-2: Loading under 300 ms shows nothing. Longer shows a skeleton in the real layout, never a spinner that shifts content.
- ST-3: Errors keep what the user typed. Nothing is lost on a failed save.
- ST-4: Offline or failed network says so, and retries on its own when it can.
- ST-5: Long text, huge numbers, zero items and 1,000 items all render without breaking the layout.

### Accessibility (WCAG 2.2 AA)
- A11Y-1: Text contrast 4.5:1, large text and icons 3:1, focus rings 3:1.
- A11Y-2: Every control has an accessible name. Icon-only buttons get `aria-label` and a tooltip.
- A11Y-3: Visible `:focus-visible` ring on every interactive element; focus is never hidden behind sticky bars.
- A11Y-4: Colour is never the only signal. Pair it with an icon, text or shape.
- A11Y-5: Respect `prefers-reduced-motion`, `prefers-color-scheme` and `prefers-contrast`.
- A11Y-6: Works at 200% zoom and 320 px wide without horizontal scrolling.
- A11Y-7: Live changes are announced with `role="status"` or `aria-live`.
- A11Y-8: Headings form a real outline (one h1, no skipped levels). Landmarks mark header, nav and main.

### Performance
- PERF-1: First paint under 1 s on a mid-range laptop; interactions under 100 ms.
- PERF-2: No layout shift after load (CLS under 0.1). Reserve space for images and late content.
- PERF-3: Animate only `transform` and `opacity`. Never width, height, top, left, margins or large blurs.
- PERF-4: Images are sized for their box and in a modern format (WebP or AVIF).
- PERF-5: Test on the weakest device your users have, not your own machine.

### Responsive
- RES-1: Layouts work from 320 px to 2560 px wide and at 90 to 200% browser zoom.
- RES-2: Touch targets 44 px on touch screens; hover-only features have a tap or keyboard path.
- RES-3: On small screens, stack in reading order and simplify dense views instead of shrinking them.

### Forms
- FRM-1: Labels sit above or beside fields, never only as a placeholder.
- FRM-2: Validate on blur or submit, not on every keystroke. Errors appear next to the field.
- FRM-3: An invalid submit moves focus to the first error and gives a short shake or highlight.
- FRM-4: Use the right input type (`email`, `url`, `tel`, `number`) and `autocomplete`.
- FRM-5: Primary button names the result ("Create board"), never "Submit" or "OK".

### Data and trust
- TRU-1: Destructive actions offer Undo, or a confirm that names what will be lost.
- TRU-2: Say where data is stored and how to export it.
- TRU-3: Ask for permissions at the moment they are needed, with a reason.

## 4. Component specs

### Progressive disclosure (NN/g)
- PD-1: At most 2 levels. Basics are visible and advanced options sit in one fold.
- PD-2: Frequently used controls go on the first level, judged by frequency, not by feature owner.
- PD-3: Label the fold with what is inside ("Font and shadow"), not "Advanced".
- PD-4: Never split controls that people use together.
- PD-5: One path to each option.

### Accordions (NN/g)
- ACC-1: Use them only when people need a few of many sections.
- ACC-2: The whole header row is the toggle, with a caret on the right that rotates.
- ACC-3: Several can be open at once; opening one never auto-closes another.
- ACC-4: Headings summarise their content. A count or current value may show beside them.
- ACC-5: Do not wrap 1 or 2 controls in an accordion.
- ACC-6: Enter or Space toggles, and `aria-expanded` reflects the state.

### Dialogs and modals (NN/g, W3C APG)
- DLG-1: Use a modal only for decisions that block progress or are irreversible. Everything else is inline or a toast.
- DLG-2: `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to the visible title.
- DLG-3: Focus moves in on open, Tab is trapped inside, Esc closes, focus returns to the opener.
- DLG-4: A one-line title in sentence case, 1 to 3 short sentences, actions right-aligned with the primary last.
- DLG-5: One radius family, about 24 px padding, max width about 420 px, a soft scrim, one shadow level.
- DLG-6: A destructive primary action is red and names the action ("Delete board").
- DLG-7: Clicking the backdrop dismisses a non-destructive dialog.

### Toasts and notifications (Carbon, NN/g)
- TST-1: Toasts are for passive, low-stakes confirmations. Errors that need action go inline or stay until dismissed.
- TST-2: Status icon, title, optional one-line body, optional single action ("Undo") and a close button.
- TST-3: Success green, info accent, warning amber, error red.
- TST-4: About 4 s for success, at least 6 s with an action; errors stay. The timer pauses on hover and focus.
- TST-5: Newest first, at most 3 at once.
- TST-6: `role="status"`, or `role="alert"` for errors. Esc dismisses.

### Menus and popovers
- MNU-1: Open instantly (under 100 ms), anchored to their trigger, never covering it.
- MNU-2: Arrow keys move, Enter picks, Esc closes and returns focus to the trigger.
- MNU-3: Items are verbs or nouns in sentence case; destructive items sit last, set apart.
- MNU-4: Inner item radius = menu radius minus menu padding (see DET-1).

### Switches, sliders, chips
- CTL-1: Switches apply immediately with no Save button. Label on the left, switch on the right.
- CTL-2: Every slider shows its value, and arrow keys step it.
- CTL-3: Segmented chips for 2 to 4 exclusive options. Above 4, use a select.

### Links in content
- LNK-1: Detect URLs in user text and render them as links that open in a new tab with `rel="noopener noreferrer"`.
- LNK-2: In editable text, a plain click keeps editing and Ctrl or Cmd+click opens the link.

### Keyboard and mouse parity
- KB-1: Every clickable element is a real `button` or `a`, or has `tabindex="0"` and responds to Enter and Space.
- KB-2: Visible `:focus-visible` ring, no ring on mouse click.
- KB-3: Esc closes the topmost layer first (menu, then dialog, then panel).
- KB-4: Right-click menus also open with the Menu key or Shift+F10.
- KB-5: Drag and drop has a keyboard equivalent.

### Theming and colour
- COL-1: Text 4.5:1 on its own surface, faint text included. Icons and status marks 3:1.
- COL-2: Light surfaces sit 2 to 5 L* apart, dark surfaces at least 4. In dark mode a raised surface is lighter, never darker.
- COL-3: The accent is a scale (rest, hover, press, text-on-surface). Text on the accent is computed for contrast, never hand-picked white.
- COL-4: Red means destructive, whatever the accent.
- COL-5: Derive shades with `color-mix()` from one variable, not new hex values.
- COL-6: Dark mode is not pure black. Tint the dark neutrals slightly (around 5 to 10%) toward the accent or brand so the chrome belongs to the theme.
- COL-7: Follow the OS colour scheme on first run until the user picks a mode.

### Details
- DET-1: Nested corners are concentric: inner radius = outer radius - padding, clamped at 0.
- DET-2: Corners come from a few tokens (for example xs, sm, md, lg, pill), never one-off values.
- DET-3: Spacing sits on a 4 px grid. Same thing, same size: rows in one list share one height and gap.
- DET-4: Space inside a group is smaller than space between groups.
- DET-5: Numbers use `font-variant-numeric: tabular-nums` and one format per screen.
- DET-6: Thin, quiet scrollbars that match the surface; never a heavy default bar inside a panel.
- DET-7: Images are never blurred or upscaled past their source; use the right size for the screen's pixel density.

### Opinion and density
- OPN-1: Before adding a surface, answer: why would someone open this, what would they want next, and what can be left out?
- OPN-2: A detail that is the same on every row is noise. Remove it.
- OPN-3: If a row names a thing, that name links to it.
- OPN-4: Onboarding sets something up. It never only explains.
- DEN-1: One visible action per row. The rest go in a menu with words, not a strip of icons.
- DEN-2: A row answers "what is in here?" without being opened, and never repeats what the page already says.
- DEN-3: The same action appears once per screen.
- DEN-4: Never reserve space for a control that is hidden until hover.
- DEN-5: Icons are SVG from one set, never emoji or typed symbols.

### Feel and motion
- FEL-1: Reward an achievement, never routine use (task done, list cleared, upload finished).
- FEL-2: Word finishing as a win ("Done"), never as a loss.
- FEL-3: Design the scary moment first. Anything irreversible offers Undo and says so before the click.
- FEL-4: Each motion beat lasts under half a second, never blocks input, and stops for reduced motion.
- FEL-5: Motion explains something: a menu rises from its trigger, a ticked box draws its check, a changed number pops, an invalid field shakes. Nothing loops for no reason.
- FEL-6: One easing curve and two or three durations across the app.

### Quiet details
- QUI-1: Spacing separates first. A line is only for two panes side by side, tabs, or setting a destructive item apart.
- QUI-2: Buttons in one column share a width; controls in one row share a height and corner.
- QUI-3: An empty state is a short sentence and one button.
- QUI-4: No box inside a box. An input and its button sit side by side.
- QUI-5: Arrows point where they go: right opens a page, down expands in place.
- QUI-6: A hint adds something the label does not already say. Otherwise delete it.
- QUI-7: Never repeat the heading in its rows, or show a zero count.
- QUI-8: Tabs need two or more choices. One choice is a title.
- QUI-9: Borders are hairlines at 6 to 10% of the text colour, or none. Prefer a border on hover over a permanent one.

## 5. AI slop: interface tells

"AI slop" is content made with generative AI that reads as low-effort and generic (Wikipedia, "AI slop"; Word of the Year 2025 for Merriam-Webster and the American Dialect Society). In interfaces it shows up as the same predictable defaults. Each line pairs the tell with its fix.

### Colour and surfaces
- SLP-C1: Purple-to-blue or violet-to-pink gradients on backgrounds, buttons or the active nav item → one neutral surface, accent only where it means something.
- SLP-C2: Gradient text in headings, numbers or the logo → solid text. (A gradient the user chose for their own content is a feature, not slop.)
- SLP-C3: Coloured glows and coloured shadows, glowing pills → remove; depth comes from surface steps and hairlines.
- SLP-C4: Radial colour washes, blurred blobs and orbs behind content → remove.
- SLP-C5: Neon or high-contrast coloured borders, or a thin white border on every dark card → a quiet hairline, or none.
- SLP-C6: Five near-identical tints of one hue for text → three text roles: primary, secondary, muted.
- SLP-C7: Everything highlighted → one accent, used once or twice per screen.
- SLP-C8: Glassmorphism everywhere with a white inner highlight → a plain raised surface.
- SLP-C9: Pure black (#000 or #0d1117) dark mode that ignores the brand → a dark neutral tinted toward the accent (COL-6).
- SLP-C10: Indigo or purple as the default accent because the framework shipped it → the brand's own colour.

### Type
- SLP-T1: Headings at weight 700 to 900 → 400 to 600; hierarchy comes from size and colour.
- SLP-T2: UPPERCASE LABELS with wide tracking → sentence case at normal tracking.
- SLP-T3: Too many sizes and weights on one screen → a short scale and two weights.
- SLP-T4: Mixed number formats ($48,210 next to $124,860.40) → one format, tabular figures.
- SLP-T5: Negative letter spacing on small text → zero or slightly positive.
- SLP-T6: Italic for emphasis → colour or weight.
- SLP-T7: Title Case On Every Heading → sentence case.
- SLP-T8: Inter or the framework default font nobody chose → a family picked for the product's character.

### Icons
- SLP-I1: Emoji as icons, in labels, buttons or status (🚀 ✨ 🔥 💡 ✅) → one line-icon set, or nothing.
- SLP-I2: ✨ sparkles for anything AI → remove, or a plain icon only where it explains something.
- SLP-I3: Icons in many sizes, strokes and colours → one size, one stroke, text-role colour.
- SLP-I4: An icon before every heading and every list item → drop icons that add nothing.
- SLP-I5: Mixed icons and words in one bar (some buttons text, some icons) → one style per group, or let the user choose.

### Spacing and layout
- SLP-S1: Arbitrary values (13 px, 7 px, 31 px) → steps on the 4 px grid.
- SLP-S2: Rows or cards in one set with different heights, gaps or padding → one size.
- SLP-S3: Everything stacked and centred, hero then three equal feature cards → an asymmetric layout or a real product view.
- SLP-S4: Bento grids of equal cards, each with the same mini chart → vary sizes; one main chart.
- SLP-S5: Floating pill header, pill buttons, pill inputs, pill cards → radius by size and nesting (DET-1).
- SLP-S6: Settings or dashboards that show every option at once → progressive disclosure (PD-1) and a start page that routes.

### Components
- SLP-K1: "PRO", "New ✨", "Beta 🚀" badges everywhere → remove, or one quiet text badge.
- SLP-K2: Glowing count pills → quiet muted text.
- SLP-K3: Stat cards stuffed with sparklines, tallies and icons → a label, a number and a change with what it compares to.
- SLP-K4: Rainbow bars within one series, glowing bars → one accent for the bar that matters, neutral for the rest.
- SLP-K5: Logo as a gradient tile with a sparkle → the product name in the main font, plus a flat mark.
- SLP-K6: Placeholder data ("John Doe", "$123,456", "[X]", "Lorem ipsum") → plausible real data.
- SLP-K7: Avatar stacks and five-star rows without a source → remove unless real and cited.

### Motion
- SLP-M1: `animate-pulse`, `ping`, shimmer or breathing glows on things that are not live → remove.
- SLP-M2: `transition: all` → name the properties.
- SLP-M3: Bouncy springs and `hover:scale` on cards → a colour or surface change; a tiny scale-down on press.
- SLP-M4: Every card flying in from a different side on load → at most one short fade and rise.
- SLP-M5: Parallax and floating elements → static, with motion only where it explains something.

### Visuals
- SLP-V1: Glossy 3D blobs, chrome shapes, nebulas, glowing grids → the product itself, or one concrete object from its world.
- SLP-V2: Robots, glowing brains, circuit lines and holograms for anything AI → show what the AI produces.
- SLP-V3: Text or fake buttons baked into an image → real text in the page.
- SLP-V4: An image with a hard edge and a different black than the page → match the background and soften the edge.
- SLP-V5: Blurry, over-compressed or upscaled images → sharp images at the right size (DET-7).

## 6. AI slop: writing tells

From Wikipedia's "Signs of AI writing" guide (WikiProject AI Cleanup). These apply to interface copy, docs, release notes, marketing and commit messages. One tell may be coincidence; several together are a strong sign.

### Content
- SLP-W1: Puffed-up significance: "plays a pivotal role", "a testament to", "marks a significant milestone", "reflects broader trends" → say what the thing does.
- SLP-W2: Superficial analysis tacked on with an -ing phrase: "..., highlighting its importance", "..., showcasing its versatility" → cut it.
- SLP-W3: Vague attribution: "experts say", "many users find", "widely regarded as" → name the source or cut it.
- SLP-W4: Vague connection: "is associated with", "is connected to" → state the actual relationship.
- SLP-W5: Formulaic "Challenges" and "Future prospects" endings: "Despite its strengths, X faces challenges..." → cut, or say something specific.
- SLP-W6: Undue emphasis on notability, awards, press coverage or online presence → only what is true and relevant.
- SLP-W7: Unverifiable claims ("Loved by 10,000+ teams", "10x faster") → make them specific and sourced, or remove them.

### Language
- SLP-L1: "AI vocabulary" in clusters. Common across eras: additionally, align with, boasts, bolstered, crucial, delve, elevate, emphasizing, enduring, enhance, fostering, garner, highlighting, interplay, intricate, key, landscape, leverage, meticulously, multifaceted, pivotal, seamless, showcasing, tapestry, testament, underscore, unlock, valuable, vibrant. Newer models: challenge, clearer, dependable, echoed, foster, matters, practical, prioritize, quietly, steady, universally. → plain words.
- SLP-L2: Avoiding "is" and "has": "serves as", "stands as", "marks", "features", "offers" → "is", "has".
- SLP-L3: Negative parallelisms: "not just X, but also Y", "not X, but Y", "Y rather than X" → state Y.
- SLP-L4: Rule of three everywhere: "fast, simple, and powerful" → keep the one that is true and specific.
- SLP-L5: Hype words: supercharge, revolutionize, game-changing, magic, effortless, next-level → what it actually does.
- SLP-L6: Hedging disclaimers: "it's important to note", "should not be confused with", "this does not establish" → cut.
- SLP-L7: Short, clipped sentences all 8 to 20 words with heavy comma use → vary the rhythm naturally.

### Style and markup
- SLP-F1: Title Case Headings → sentence case.
- SLP-F2: Bold sprinkled through prose → bold only for a scannable label, rarely.
- SLP-F3: Inline-header lists everywhere ("**Speed:** ...") → prose or a plain list where it reads better.
- SLP-F4: Emoji at the start of headings or list items → none.
- SLP-F5: Curly quotes and apostrophes mixed with straight ones in code or UI strings → one convention.
- SLP-F6: Exclamation marks in interface text → none.
- SLP-F7: Trailing periods on labels, buttons and headings → none; only multi-sentence paragraphs keep periods.
- SLP-F8: Greeting headlines ("Welcome back, Sam! 👋") → the page or context as the title.
- SLP-F9: Wordy placeholders ("Search anything...") → "Search".
- SLP-F10: Wrong heading levels (several h1s, skipped levels) → a real outline.

### Leftovers that give it away
- SLP-X1: Chatbot correspondence left in the product: "Certainly! Here's...", "I hope this helps", "Let me know if..." → remove.
- SLP-X2: Unfilled templates and placeholders: "[Your Company]", "INSERT_URL_HERE", "2026-xx-xx", example.com subpages → real content.
- SLP-X3: Markdown in places that do not render it (asterisks, `#` headings, ``` fences) → the platform's own formatting.
- SLP-X4: Leaked tool artefacts such as "contentReference[oaicite:1]" or `utm_source=chatgpt.com` in links → remove.
- SLP-X5: Broken or invented links and references → every link opens and says what it claims.
- SLP-X6: Code comments that narrate the obvious, or tell the reader what was "preserved" or "fixed" → delete, or explain why, not what.
- SLP-X7: Commit messages and changelogs listing every file touched in a uniform bullet style → say what changed for the user.

## 7. Review checklist

Run before shipping a screen:
- [ ] Every rule in section 3 (Must-haves) passes.
- [ ] Spacing is on the 4 px grid and equal things have equal sizes.
- [ ] Nested corners are concentric; corners come from tokens.
- [ ] One neutral ramp, three text roles, one accent with enough contrast; dark mode is tinted, not black.
- [ ] No hue gradients on chrome, gradient text, glows, coloured shadows or blobs.
- [ ] No emoji in the interface; one icon set at one size and stroke.
- [ ] Weights 400 to 600, sentence case, no tracked uppercase labels, tabular numbers.
- [ ] No exclamation marks, trailing periods on short strings, greeting headlines, hype words or unverified claims.
- [ ] No "AI vocabulary" clusters, negative parallelisms or rule-of-three padding in the copy.
- [ ] No looping or bouncy motion; one easing curve; transform and opacity only.
- [ ] Every state (empty, loading, error) is designed.
- [ ] Keyboard-only pass and screen reader pass done.
- [ ] Template check: swap the product name for another product's. If the screen still fits, push the copy, the visual and one signature detail until it does not.

## 8. Sources
- Laws of UX: https://lawsofux.com/
- NN/g, 10 usability heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
- NN/g, progressive disclosure: https://www.nngroup.com/articles/progressive-disclosure/
- NN/g, accordions on desktop: https://www.nngroup.com/articles/accordions-on-desktop/
- NN/g, modal and nonmodal dialogs: https://www.nngroup.com/articles/modal-nonmodal-dialog/
- NN/g, indicators, validations and notifications: https://www.nngroup.com/articles/indicators-validations-notifications/
- IBM Carbon, notification usage: https://carbondesignsystem.com/components/notification/usage/
- W3C ARIA APG, modal dialog: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Wikipedia, AI slop: https://en.wikipedia.org/wiki/AI_slop
- Wikipedia, Signs of AI writing: https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
- Unslop (Damir Sokolovsky, CC BY 4.0), interface slop signs: https://x.com/heydamir
