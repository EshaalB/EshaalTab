"use strict";

(() => {
  const S = window.SettingsShared;

  const GROUPS = [["web"], ["ai"], ["sites"]];

  function render(settings) {
    const engines = WidgetsRenderer.getEngines();
    const enabled =
      settings.enabledEngines || StorageManager.DEFAULT_SETTINGS.enabledEngines;
    const barHidden = settings.widgets?.navSearch === false;

    const order = GROUPS.map(([group]) => group);
    const rows = Object.entries(engines).sort(
      ([, a], [, b]) => order.indexOf(a.group || "web") - order.indexOf(b.group || "web"),
    );
    const grid = `
          <div class="st-eng-grid" role="group" aria-label="Search engines">
            ${rows
              .map(([key, eng]) => {
                const locked = key === "default";
                const on = locked || enabled.includes(key);
                return `
              <label class="st-eng-row${on ? " is-on" : ""}" title="${escapeHtml(eng.name)}">
                ${WidgetsRenderer.engineIcon(key, 20)}
                <span class="st-eng-name">${escapeHtml(eng.name)}</span>
                <input type="checkbox" class="st-eng-chk" data-eng-key="${key}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} aria-label="Show ${escapeHtml(eng.name)} in the search menu" />
              </label>`;
              })
              .join("")}
          </div>`;

    return `
      <div class="st-container">
        <div id="stEngineList" class="et-settings-search-grid" data-page="search">
          ${barHidden ? `<div class="st-hint">The search bar is hidden. Turn it on in Home widgets.</div>` : ""}
          ${grid}
        </div>
      </div>`;
  }

  function bind() {
    const live = () => StorageManager.getSettings();
    wireFavicons($("stEngineList"));
    const checkboxes = () => [...document.querySelectorAll(".st-eng-chk")];

    const applyEnabled = (keys) => {
      const s = live();
      s.enabledEngines = ["default", ...keys.filter((k) => k !== "default")];
      StorageManager.saveSettings();
    };

    checkboxes().forEach((chk) => {
      chk.addEventListener("change", () => {
        chk.closest(".st-eng-row")?.classList.toggle("is-on", chk.checked);
        const keys = checkboxes().filter((c) => c.checked).map((c) => c.dataset.engKey);
        applyEnabled(keys);

        const s = live();
        if (!s.enabledEngines.includes(s.searchEngine)) {
          s.searchEngine = "default";
          StorageManager.saveSettings();
        }
        WidgetsRenderer.initNavSearch();
      });
    });
  }

  S.registerTab("search", { render, bind });
})();
