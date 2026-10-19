# EshaalTab component audit

This audit checks each common component individually against one question: is this the simplest, clearest and least disruptive pattern for the task? Items marked "done" were fixed in this pass.

**Verdicts:**
- **KEEP**: appropriate and well designed.
- **REFINE**: correct pattern, poor execution.
- **SIMPLIFY**: useful but overbuilt.
- **REPLACE**: wrong pattern for the task.
- **REMOVE**: adds no value.

## Summary table

| Component | Location | Purpose | UX problem | Visual problem | Verdict | Fix |
|---|---|---|---|---|---|---|
| Confirm dialog | Everywhere (`showConfirm`) | Destructive or tab-opening actions | Generic "Are you sure?" copy | Tinted icon tile, everything centred, pill buttons, 24px corners even with Sharp on, drop shadow | REFINE | Done: left-aligned head with ×, no icon, compact 36px buttons with themed corners, no shadow, shorter copy |
| Prompt dialog | New board, rename board, workspace, session | Enter one name | Labels ended in ":"; "Save" for creating; an empty name went through silently | — | REFINE | Done: action labels (Create, Rename), labels linked to inputs, "Board name can't be empty" |
| Add link / Edit link | Boards | Add a link to a board | Optional field came before the required one; placeholder repeated the label; "URL is required." | "Edit Link" in title case | REFINE | Done: Link field first and focused, "example.com" placeholder, "Add link" button, specific error |
| Pin a link | Home pinned links | Pin a link straight to Home | Same field-order and copy issues; button said "Pin" | — | REFINE | Done: Link first, Title optional, "Pin link" |
| Weather location | Home weather | Set a city | "Save" was vague | — | REFINE | Done: "Use city" |
| Add task | Notes > Tasks | Title, optional date and time | Mostly right | Shadow; fixed corners | REFINE | Done: border instead of shadow; corners from the theme |
| Delete note | Notes sidebar × | Irreversible delete | Confirmation is correct, since there's no undo | — | KEEP | — |
| Delete board | Board ⋯ menu | Destructive | Asks only when a board has 3 or more links; small boards go straight away. Proportionate. | — | KEEP | — |
| Open N tabs | Board "Open all" | Protects the browser | Justified; the button names the count | — | KEEP | — |
| Import bookmarks | Settings > Data | Adds boards | Additive and skips duplicates, so the confirmation is borderline; kept because it can create many boards | — | KEEP | Done: copy shortened |
| Restore backup / Reset / Delete all boards | Settings > Data | Irreversible | Long "Are you sure" paragraphs; "Reset everything" | Large red pill dominated the dialog | REFINE | Done: short specific copy; "Reset" and "Delete boards"; compact danger button |
| Theme code dialog | Settings > Looks | Fallback when copying is blocked | Justified fallback | — | KEEP | — |
| Tasks dialog (Home "show all") | Home Tasks | Reorder and see all tasks | Justified: it's a focused list task | — | KEEP | — |
| Board ⋯ menu | Board header | Secondary board actions | Frequent actions (Add link, open) are also visible on the board, so the menu holds secondary items. Delete is separated. | Items rendered as browser-default buttons with borders | REFINE | Done: reset the menu item styles |
| Notes ⋯ menu | Notes toolbar | Text size, clipboard, word count | Holds genuinely secondary items | Opened off-screen | REFINE | Done: anchored to its button |
| Export menu | Notes toolbar | Pick an export format | Right pattern: a short list of 3 | Bordered pill items | REFINE | Done |
| Toasts | Everywhere | Feedback | Some were long, technical ("JSON format") or written four different ways | Tinted icon circle | REFINE | Done: shortened about 20 messages; plain icon. Undo toasts last at least 7 seconds (unchanged). |
| Tooltips | Popup, welcome, Settings > Help | Clarify icon buttons | Some repeated visible text ("Read later"). The shortcut warning lived only in a tooltip. | — | SIMPLIFY | Done: removed the redundant ones; the shortcut warning is now visible text |
| Boards empty state | Boards with no boards | First-run guidance | Logo, title, paragraph and button | Logo with an accent glow drop-shadow | SIMPLIFY | Done: title, one line and the button |
| Notes empty states | Tasks, Clipboard, Calendar day | Explain the empty list | One short line each | — | KEEP | — |
| Widget right-click menu | Home widgets | Per-widget actions | Fine | Icons on tinted tiles | REFINE | Done: plain icons |
| Quick search command icons | Ctrl+K palette | Show the action type | Fine | Accent-filled icon squares | REFINE | Done: plain icons |
| Notes, Tasks and Clipboard tabs | Notes sidebar | Switch between 3 related views | Correct use of tabs | — | KEEP | — |
| List / Calendar tabs | Tasks | Two views of the same data | Correct | — | KEEP | — |
| Month / Week / Day | Calendar | Mutually exclusive view | Correct segmented control with 3 options | — | KEEP | — |
| Settings panel | Settings | Occasional preferences | Drawer is right: you can see Home while adjusting | — | KEEP | — |
| Placeholders | All fields | Hint text | Placeholders were the same brightness as typed text, so they looked like real values | — | REFINE | Done: dimmed across the app |
| Text cursor | All fields | — | — | Accent-coloured caret | REMOVE | Done (previous pass) |

## Modals

All 15 dialogs share one component, so there's one consistent look and behaviour. Each one closes with ×, Esc, Cancel or a click outside, and focus moves in and returns to where it came from. Nested modals can't happen, because a new dialog replaces the current one.

- **Justified as modals:** destructive confirmations, open-many-tabs, backup restore, Add task, and the Tasks reorder list.
- **Could be inline in future:** rename board, workspace and session. Inline renaming in the title would avoid a modal. This isn't done here because it's a behaviour change for each object.

## Menus and dropdowns

No primary action is hidden only in a menu. Add link and opening a board are visible on the board itself, and Save and Export are visible in the Notes toolbar.

## Buttons

- **One primary per dialog.** Cancel is an outlined secondary.
- **Danger buttons** are red but now only as large as their label.
- **Vague labels:** no OK, Yes or Proceed remain. "Continue" appears only in onboarding, where it's appropriate.

## Forms

- Required fields come first and get focus.
- Labels are linked to their inputs, and placeholders give examples rather than repeating the label.
- Errors name the field and the fix: "Board name can't be empty", "Enter a link, like example.com".

## Toggles and checkboxes

Toggles are only used for on/off settings, and none of them trigger actions. Checkboxes are only used for tasks.

## Tabs and navigation

The top level is Home, Boards and Notes. Notes has three sub-views (Notes, Tasks, Clipboard), and Tasks has two (List and Calendar). There's no tab overflow at 420px.

## Cards and panels

Board cards represent boards, so they stay. The icon tiles inside menus, dialogs and toasts are gone. Pinned-link tiles are real objects (favicons), so they stay.

## Tooltips and help text

Redundant tooltips are removed, and essential information is never only in a tooltip.

## Toasts and alerts

Toasts are short, non-blocking and in plain language. Permission problems are explained in the toast that appears when you try the action.

## Empty, loading and error states

Empty states are one line and an action. Wallpapers load through a cached blob, so there's no skeleton. Errors are shown inline in dialogs and as toasts for background failures.

## Not changed, and why

- **Rename dialogs:** making them inline-editable changes behaviour across boards, workspaces and sessions. It's worth doing separately.
- **Toasts that repeat a visible change** ("Wallpaper applied", "Theme applied"): they're low cost and confirm saves that persist. Remove them if they feel noisy.
