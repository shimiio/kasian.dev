/**
 * Vim's insert mode on the name (home and /portfolio):
 *
 *   i / a / A   type at the end of the name      I   at its start
 *   Esc         back to normal mode (a click elsewhere does the same)
 *
 * In normal mode the name ends in the blinking block cursor; in insert mode
 * the block goes away and the text caret, a thin bar, takes its place, and
 * "-- INSERT --" shows at the bottom of the screen, like in vim. What was
 * typed stays until the page is loaded again. A keyboard-only toy: the
 * footer hint says it exists (on devices with a keyboard and mouse).
 */

const MAX = 40; // letters: enough for any name, not for an essay

let mode: HTMLElement | null = null;

const nameEl = () => document.querySelector<HTMLElement>("[data-name]");

const leave = () => {
  const el = nameEl();
  if (el) {
    el.removeAttribute("contenteditable");
    el.classList.remove("name-insert");
  }
  mode?.remove();
  mode = null;
  window.getSelection()?.removeAllRanges();
};

const enter = (el: HTMLElement, atStart: boolean) => {
  el.contentEditable = "plaintext-only";
  el.spellcheck = false; // no red squiggles under a name
  el.classList.add("name-insert");
  el.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(atStart);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);

  mode = document.createElement("div");
  mode.className = "insert-mode";
  mode.setAttribute("aria-hidden", "true");
  mode.textContent = "-- INSERT --";
  document.body.append(mode);

  el.addEventListener("blur", leave, { once: true });
};

addEventListener("keydown", (e) => {
  const el = nameEl();
  if (!el) return;

  if (el.isContentEditable) {
    if (e.key === "Escape") {
      e.preventDefault();
      el.blur(); // → leave()
    } else if (e.key === "Enter") {
      e.preventDefault(); // one line is enough (the <br> on home can still go)
    }
    return;
  }

  if (!["i", "a", "A", "I"].includes(e.key)) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
  if (document.querySelector("dialog[open]")) return;
  // The first key during the boot animation only skips it (boot.ts).
  if (document.documentElement.classList.contains("booting")) return;

  e.preventDefault(); // or the "i" itself would be typed into the name
  enter(el, e.key === "I");
});

// No essays: past MAX letters, typing and pasting stop.
addEventListener("beforeinput", (e) => {
  const el = nameEl();
  if (!el || e.target !== el || !e.inputType.startsWith("insert")) return;
  const adding = e.data?.length ?? e.dataTransfer?.getData("text/plain").length ?? 1;
  const selected = window.getSelection()?.toString().length ?? 0;
  if ((el.textContent?.length ?? 0) - selected + adding > MAX) e.preventDefault();
});

// A page swap (ClientRouter) brings the name back; the mode line must go too.
document.addEventListener("astro:before-swap", leave);
