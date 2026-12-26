# EshaalTab UX/UI rules

A working rulebook drawn from Laws of UX, Nielsen Norman Group, IBM Carbon, the W3C ARIA Authoring Practices and the catalogs listed under Sources. Each rule has an ID so reviews and commits can cite it, for example "fixes DLG-3".

## 1. Laws

| ID | Law | Rule for EshaalTab |
| --- | --- | --- |
| L-AES | Aesthetic-usability effect | Polish earns patience. One consistent shape, radius and shadow language across every surface. |
| L-CHO | Choice overload / Hick's law | Show the few options most people change. Everything else sits one click away under a clearly named fold. |
| L-CHK | Chunking / Miller's law | Groups of about 3 to 7 controls, each under a short heading. |
| L-CLD | Cognitive load | One way to do each thing. No duplicate controls for the same setting. |
| L-DOH | Doherty threshold | Every control responds within 400 ms. Apply changes live, without a Save button. |
| L-FIT | Fitts's law | Targets are at least 32 px (44 px on touch). Close and confirm sit near where the pointer already is. |
| L-JAK | Jakob's law | Behave like the browser and OS: Esc closes, Enter confirms, Tab moves, Ctrl+K searches, links look like links. |
| L-REG | Common region / proximity | A card or region means "these belong together". Do not put a card inside a card. |
| L-SIM | Similarity | The same kind of control looks the same everywhere: one switch, one slider, one chip style. |
| L-PRG | Prägnanz | Simple, memorable silhouettes: rounded rectangles with one radius family, no fussy outlines. |
| L-MMD | Mental model | Name things after what people see: "Clock", "Date", "Weather", not internal terms. |
| L-PAU | Paradox of the active user | People skip manuals. Teach in place with a short tour, empty states and hints, never a wall of text. |
| L-PEK | Peak-end rule | The first run and every confirmation are peaks. Make them calm and quick. |
| L-POS | Postel's law | Accept loose input (URLs without https, mixed-case names). Store and show it tidily. |
| L-SEL | Selective attention / Von Restorff | Highlight one primary action per surface. A small status icon marks success, warning or error; a neutral message has none. |
| L-SER | Serial position | Put the most used setting first and the reset or danger actions last. |
| L-TES | Tesler's law | Complexity moves into smart defaults (system theme, suggested layout), not onto the user. |
| L-ZEI | Zeigarnik / goal gradient | Show progress ("2 of 5") in multi-step flows. |

## 2. Nielsen's 10 heuristics, as checks

| ID | Check |
| --- | --- |
| H1 | Every action gives visible feedback (toast, state change or live preview). |
| H2 | Plain words, no jargon, British spelling throughout. |
| H3 | Undo for destructive actions. Esc always exits. |
| H4 | Consistent labels: one name per feature in every place ("Tasks", not "To-dos" in one place and "Tasks" in another). |
| H5 | Prevent errors by confirming irreversible actions and disabling impossible ones. |
| H6 | Show the current value next to each control. |
| H7 | A keyboard path exists for every mouse action. |
| H8 | Minimal surface: hide rarely used controls behind one fold. |
| H9 | Error messages say what happened and how to fix it. |
| H10 | Help in context: a tour, tooltips and a searchable Help page. |

## 3. Component specs

### Progressive disclosure (NN/g)
- PD-1: At most 2 levels. Basics are visible and advanced options sit in one fold.
- PD-2: Put frequently used controls on the first level, judged by frequency, not by feature owner.
- PD-3: Label the fold with what is inside ("Font and shadow"), not "Advanced".
- PD-4: Never split controls that people use together.
- PD-5: One path to each option.

### Accordions (NN/g)
- ACC-1: Use them only when people need a few of many sections.
- ACC-2: The whole header row is the toggle, with a caret on the right that rotates.
- ACC-3: Several can be open at once, and opening one never auto-closes another.
- ACC-4: Headings summarise their content. A count or the current value may show beside the heading.
- ACC-5: Use them only to collapse long content. Do not wrap 1 or 2 controls in an accordion.
- ACC-6: Keyboard: Enter or Space toggles, and `aria-expanded` reflects the state.

### Dialogs and modals (NN/g, W3C APG)
- DLG-1: Use a modal only for decisions that block progress or are irreversible. Everything else is inline or a toast.
- DLG-2: Use `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to the visible title.
- DLG-3: Focus moves into the dialog on open, Tab is trapped inside, Esc closes, and focus returns to the opener.
- DLG-4: Anatomy: an optional icon badge, a title (one line, sentence case), body text (1 to 3 short sentences), and actions right-aligned with the primary action last.
- DLG-5: Shape: one radius family (card 20 px, buttons a full pill), 24 px padding, max width about 420 px, a soft scrim and a single shadow level.
- DLG-6: A destructive primary action is red and names the action ("Delete board", not "OK").
- DLG-7: Clicking the backdrop dismisses a non-destructive dialog.

### Toasts and notifications (Carbon, NN/g)
- TST-1: Use toasts only for passive, low-stakes confirmations. Errors that need action go inline, or stay until dismissed.
- TST-2: Anatomy: a 4 px left accent bar in the status colour, a status icon, a title, an optional one-line body, an optional single action ("Undo"), and a close ×.
- TST-3: Status colours: success green, info accent or blue, warning amber, error red.
- TST-4: Duration is about 4 s for success or info, at least 6 s with an action, and errors stay until dismissed. The timer pauses on hover and focus.
- TST-5: Stack newest first, show at most 3, with an 8 px gap.
- TST-6: Use `role="status"` (polite), or `role="alert"` for errors. The × is a button with an accessible name, and Esc dismisses.

### Switches, sliders, chips
- CTL-1: Switches apply immediately with no Save button. The label is on the left and the switch is right-aligned.
- CTL-2: Every slider shows its value, and arrow keys step it.
- CTL-3: Use segmented chips for 2 to 4 mutually exclusive options. Above 4, use a select.

### Links in content
- LNK-1: Detect URLs in user text and render them as links: underlined, in the accent colour, and opening in a new tab with `rel="noopener noreferrer"`.
- LNK-2: In editable text, a plain click keeps editing and Ctrl or Cmd plus click opens the link (the same convention as Docs and Notion). A hover hint says so.

### Keyboard and mouse parity
- KB-1: Every clickable element is a real `button` or `a`, or has `tabindex="0"` and responds to Enter and Space.
- KB-2: Show a visible `:focus-visible` ring and no ring on mouse click.
- KB-3: Esc closes the topmost layer (menu, then dialog, then panel).
- KB-4: Right-click menus also open with the Menu key or Shift+F10.
- KB-5: Drag and drop has a keyboard equivalent (arrow keys or Move up and Move down).

### Theming
- THM-1: On first run, follow the OS colour scheme (`prefers-color-scheme`) and keep following it until the user picks a mode.

### Colour
- COL-1: Read text at 4.5:1 or better on its own panel, `--text-faint` included. Icons and status marks need 3:1.
- COL-2: Light surfaces sit about 2 to 5 L* apart, dark surfaces at least 4. In dark mode a raised surface is always lighter.
- COL-3: The accent is a scale: `--accent-color` at rest, `--accent-hover` and `--accent-press` for states, `--accent-ink` for text. Never white text by hand; use `--accent-contrast`.
- COL-4: Red means destructive, whatever the accent. Coloured text uses `--danger-text` or `--warning-text`; `--danger` is a fill.
- COL-5: Derive shades with `color-mix()` from one variable, not new hex values.

### Opinion
- OPN-1: Before adding a surface, answer: why would someone open this, what would they want next, and what can be left out?
- OPN-2: A detail that is the same on every row is noise. Remove it.
- OPN-3: If a row names a thing (a board, a note), that name links to it.
- OPN-4: Onboarding sets something up. It never only explains.

### Density
- DEN-1: One visible action per row, the one people came for. The rest go in a ⋯ menu with words, not a strip of icons.
- DEN-2: A row answers "what is in here?" without being opened (site icons, a date), and never repeats what the page already says.
- DEN-3: The same action appears once per screen.
- DEN-4: Show a number as a small chart when its trend matters, and hide the chart when there is no data.
- DEN-6: Never reserve space for a control that is hidden until hover; text lines up with the content below it.
- DEN-7: A scroll area must fit the content we ship by default, and cut a row in half when it does scroll.
- DEN-5: Icons are SVG, never emoji or typed symbols. Labels are sentence case without wide letter spacing.

### Feel
- FEL-1: Reward an achievement, never routine use. The beats are: task done, list cleared, focus session finished.
- FEL-2: Word finishing as a win ("Done"), never as a loss ("Deleting").
- FEL-3: Design the scary moment first. Anything irreversible saves a copy or offers Undo, and says so before the click.
- FEL-4: Each beat lasts under half a second, never blocks input, and stops for reduced motion and performance mode.

## 4. Sources
- Laws of UX: https://lawsofux.com/
- NN/g, 10 usability heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
- NN/g, progressive disclosure: https://www.nngroup.com/articles/progressive-disclosure/
- NN/g, accordions on desktop: https://www.nngroup.com/articles/accordions-on-desktop/
- NN/g, modal and nonmodal dialogs: https://www.nngroup.com/articles/modal-nonmodal-dialog/
- NN/g, indicators, validations and notifications: https://www.nngroup.com/articles/indicators-validations-notifications/
- IBM Carbon, notification usage: https://carbondesignsystem.com/components/notification/usage/
- W3C ARIA APG, modal dialog: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
- Catalogs for visual references (most content needs a login or a paid plan): https://baymard.com/, https://mobbin.com/, https://pageflows.com/, https://www.pttrns.com/, https://designsystemsrepo.com/

### Quiet details
- QUI-1: Spacing separates first. A line is only for two panes side by side, tabs, or setting a destructive item apart.
- QUI-2: Buttons in one column share a width, and controls in one row share a height and corner.
- QUI-3: An empty state is a short sentence and one button. Add a picture only if it explains something.
- QUI-4: No box inside a box. An input and its button sit side by side on the card.
- QUI-6: A hint adds something the label does not already say, such as a limit, a side effect or a cost. Otherwise delete it.
- QUI-7: Never repeat the heading in its rows, or show a zero count.
- QUI-8: Tabs need two or more choices. One choice is a title.
- QUI-5: Arrows point where they go: right opens a page, down expands in place.
