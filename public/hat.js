// New Year's hat: 1 Dec – 14 Jan (Old New Year). ?hat shows it any day,
// ?hat=0 hides it. Easter egg: a click knocks it off, and it stays off until
// the browser session ends. Loaded right after the hat in index.astro.
// A plain file, not an inline script: the CSP allows only 'self'.
(() => {
  const hat = document.querySelector("[data-hat]");
  if (!hat) return;
  const now = new Date();
  const season = now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 14);
  const force = new URLSearchParams(location.search).get("hat");
  const knocked = sessionStorage.getItem("hat-off") === "1";
  if (force === null ? season && !knocked : force !== "0") hat.hidden = false;

  hat.addEventListener(
    "click",
    () => {
      sessionStorage.setItem("hat-off", "1");
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        hat.hidden = true;
        return;
      }
      // Flicked up and to the left, then it tumbles down off the screen.
      const fall = innerHeight - hat.getBoundingClientRect().top + 60;
      const start = getComputedStyle(hat).translate; // lifted by :hover
      hat.classList.add("hat-falling");
      hat
        .animate(
          [
            { translate: start === "none" ? "0 0" : start, rotate: "0deg", easing: "cubic-bezier(0.2, 0.6, 0.4, 1)" },
            { translate: "-0.35em -0.45em", rotate: "-35deg", offset: 0.22, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
            { translate: `-1.1em ${fall}px`, rotate: "-250deg" },
          ],
          { duration: 1100, fill: "forwards" },
        )
        .finished.then(() => (hat.hidden = true));
    },
    { once: true },
  );
})();
