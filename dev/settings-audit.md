# Settings duplication audit

Reviewed the rendered Settings pages and the widget inspectors, including their saved values.

| Repeated control | Current location |
| --- | --- |
| Boards background colour and strength, previously also on the opacity page | Boards → Background |
| Notes background colour and strength, previously also on the opacity page | Notes → Background |
| Search-bar background strength, previously also on the opacity page | Widgets → Search bar |
| Pinned-link background strength, previously also on the opacity page | Widgets → Pinned links |
| Tasks background strength, previously also on the opacity page | Widgets → Tasks |
| Greeting text size and widget size | One Text size slider under Greeting's Size and placement. It includes existing text and widget scaling; editing it uses native text sizing. |

The former Backgrounds & opacity page is now **Interface & effects**. It contains shared top-bar and panel backgrounds, performance, and Settings panel rotation. Links lead to the relevant object controls instead of repeating them. The older compact Style view also links to the shared page.

Colour mode, primary accent and performance already had a single location in the main Settings UI; browser checks confirm their old copies remain hidden.

These controls are intentionally separate:

- **Time text size** changes the digits; **Whole clock size** also scales the date and other clock contents.
- **Widget opacity** affects the whole widget; **Background strength** affects only its background.
- **App font** sets the shared font; widget fonts provide individual overrides.
- **Colour presets** change colours; **My looks** restore a saved configuration, including layout and mode.

Browser checks cover Gmail visibility after reload, picker preview, native-picker integration, fallback sampling from Page and Settings, cancellation, and sampling without activating the target button. They also confirm each object background control has one location.
