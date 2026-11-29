// Boot animation gate (see src/scripts/boot.ts): adds html.booting before the
// page is painted, so the hidden parts never flash. On first load right here;
// after an in-page navigation on astro:after-swap, which runs before the new
// page is shown. Once per page per session; ?boot replays, ?boot=5 plays 5x
// slower. A plain file, not an inline script: the CSP allows only 'self'.
(() => {
  const root = document.documentElement;
  let safety = 0;
  const gate = () => {
    clearTimeout(safety);
    if (!root.dataset.boot) return;
    const params = new URLSearchParams(location.search);
    if (!params.has("boot") && sessionStorage.getItem("booted:" + location.pathname)) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.classList.add("booting");
    const slow = Number(params.get("boot")) || 1;
    safety = setTimeout(() => root.classList.remove("booting"), 8000 * slow);
  };
  gate();
  document.addEventListener("astro:after-swap", gate);
})();
