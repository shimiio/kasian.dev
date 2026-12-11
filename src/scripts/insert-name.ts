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
 *
 * The page scrolls up to the name first. Its height is held from then on,
 * so the page below does not jump when the name gets shorter or is erased.
 * Erase the first letter, and the New Year's hat on it falls off, as if it
 * were clicked (public/hat.js).
 */

import { vimKey } from "./vim-key";

const MAX = 40; // letters: enough for any name, not for an essay

let mode: HTMLElement | null = null;

const nameEl = () => document.querySelector<HTMLElement>("[data-name]");

const leave = () => {
  const el = nameEl();
  if (el) {
    el.removeAttribute("contenteditable");
    el.classList.remove("name-insert");
    // Chrome keeps an emptied line alive with a placeholder <br>; out of
    // insert mode it would be one more line and push the page down.
    while (el.lastChild && (el.lastChild.nodeName === "BR" || !el.lastChild.textContent?.trim())) {
      el.lastChild.remove();
    }
  }
  mode?.remove();
  mode = null;
  window.getSelection()?.removeAllRanges();
};

const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");

const enter = (el: HTMLElement, atStart: boolean) => {
  // Hold the heading's height (in em, so it scales with the font).
  const h1 = el.closest<HTMLElement>("h1");
  if (h1 && !h1.style.minHeight) {
    h1.style.minHeight = `${h1.offsetHeight / parseFloat(getComputedStyle(h1).fontSize)}em`;
  }
  el.dataset.first ??= el.textContent?.[0] ?? "";

  el.contentEditable = "plaintext-only";
  el.spellcheck = false; // no red squiggles under a name
  el.classList.add("name-insert");
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "center", behavior: lessMotion.matches ? "auto" : "smooth" });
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

  const key = vimKey(e); // any layout (see vim-key.ts)
  if (!["i", "a", "A", "I"].includes(key)) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if ((e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) return;
  if (document.querySelector("dialog[open]")) return;
  // The first key during the boot animation only skips it (boot.ts).
  if (document.documentElement.classList.contains("booting")) return;

  e.preventDefault(); // or the "i" itself would be typed into the name
  enter(el, key === "I");
});

// No essays: past MAX letters, typing and pasting stop.
addEventListener("beforeinput", (e) => {
  const el = nameEl();
  if (!el || e.target !== el || !e.inputType.startsWith("insert")) return;
  const adding = e.data?.length ?? e.dataTransfer?.getData("text/plain").length ?? 1;
  const selected = window.getSelection()?.toString().length ?? 0;
  if ((el.textContent?.length ?? 0) - selected + adding > MAX) e.preventDefault();
});

// The first letter gone: the hat on it falls off (once; hat.js does the fall).
addEventListener("input", (e) => {
  const el = nameEl();
  if (!el || e.target !== el || el.textContent?.startsWith(el.dataset.first ?? "")) return;
  const hat = document.querySelector<HTMLElement>("[data-hat]");
  if (hat && !hat.hidden && !hat.classList.contains("hat-falling")) hat.click();
});

// A page swap (ClientRouter) brings the name back; the mode line must go too.
document.addEventListener("astro:before-swap", leave);
