"use strict";
(function () {
  var root = document.documentElement;
  root.classList.add("grid-booting");
  var vw = root.clientWidth || window.innerWidth || 0;
  var vh = root.clientHeight || window.innerHeight || 0;
  if (vw && vw < 480) root.classList.add("home-compact");
  setTimeout(function () {
    root.classList.remove("grid-booting");
  }, 2500);
  try {
    var mem = navigator.deviceMemory;
    var cores = navigator.hardwareConcurrency;
    if ((mem && mem <= 4) || (cores && cores <= 4)) root.classList.add("is-lite");
  } catch (e) {}
  try {
    var raw = localStorage.getItem("et_boot");
    if (!raw) return;
    var b = JSON.parse(raw);
    if (b.lite) root.classList.add("is-lite");
    if (typeof b.pageBg === "string" && /^#[0-9a-f]{3,6}$/i.test(b.pageBg)) {
      root.style.setProperty("--page-bg", b.pageBg);
      root.style.backgroundColor = b.pageBg;
    }
    if (/^(tl|tr|bl|br)$/.test(b.corner || "")) root.classList.add("boot-corner-" + b.corner);
    if (b.mode === "light" || b.mode === "dark") {
      root.style.colorScheme = b.mode;
      root.classList.add("boot-" + b.mode);
    }
  } catch (e) {}
})();
