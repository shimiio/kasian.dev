// The path that was asked for, before the boot animation types it out.
// A plain file, not an inline script: the CSP allows only 'self'.
document.querySelectorAll("[data-path]").forEach((el) => (el.textContent = location.pathname));
