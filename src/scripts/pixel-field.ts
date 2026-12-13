/**
 * Pixel colour field: one slow colour glow rendered at a very low
 * resolution (one cell = CELL css px), quantised to a few brightness levels
 * and ordered-dithered (Bayer 4×4) between them, like old game graphics. The
 * canvas is upscaled with image-rendering: pixelated.
 *
 * The colour comes from <html data-backdrop>: a project's colour on its page,
 * a cool grey elsewhere. On a page change the glow fades to the new colour.
 */

// ── Tuning ───────────────────────────────────────────────────────────────
const CELL = 6; // size of one "pixel" in CSS px (was 8: finer reads calmer, less like a checkerboard)
const FPS = 12; // low frame rate: cheap, and the motion reads as stepped
const LEVELS = 4; // brightness steps between background and full tint
const STRENGTH = 0.28; // max share of colour over the background (0..1): brightness (was 0.2)
const GREY_STRENGTH = 0.42; // the same for a greyish colour (home); was 0.3
const SIZE = 1.25; // glow size
const SAT_KEEP = 0.55; // saturation of dark pixels vs the colour's own (0 = muddy, 1 = vivid)
const SOFT = 1.6; // soft cap on overlapping blobs: higher = brighter, flatter peaks
const TALL = 0.6; // on tall screens, blob size follows height × TALL instead of width
const FADE_MS = 1200; // colour change on entering / leaving a project
const BG = [12, 12, 14]; // --color-bg
// The window stands in the field like a clear box in a puddle: inside, the
// field is dimmed here and seeps in at the walls (see `through` in draw).
// Its knobs (--tank-wall, --tank-inner, --tank-seep, --tank-soften) live in
// global.css, read on every frame so they can be changed live in DevTools.
const knob = (name: string, fallback: number) => {
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isNaN(value) ? fallback : value; // 0 is a real value here
};


// The glow: radius (share of the larger screen side), weight, and a slow
// Lissajous path: centre (ox, oy) and swing (ax, ay) as shares of the screen,
// periods in seconds. It crosses the whole width, left edge to right edge,
// and the top two thirds. Kept as a list: the drawing below handles several
// blobs with dithered edges between them.
const BLOBS = [
  { r: 0.42, w: 1.0, px: 140, py: 190, ox: 0.5, oy: 0.35, ax: 0.36, ay: 0.25, phase: 0 },
] as const;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const parseColor = (value: string): number[] => {
  const hex = value.trim().match(/^#([0-9a-f]{6})$/i)?.[1];
  if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const n = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return n.length >= 3 ? n.slice(0, 3) : [154, 161, 171];
};

// RGB (0–255) ⇄ HSL (h in degrees, s and l in 0–1).
const toHsl = ([r, g, b]: number[]): number[] => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return [h, s, l];
};

const toRgb = ([h, s, l]: number[]): number[] => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hh = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const [r, g, b] =
    hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
};

const lerp = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

type State = { colours: number[][]; weights: number[]; size: number; strength: number };

/** data-backdrop → the glow's colour, weight, size and brightness. */
const targetState = (backdrop: string): State => {
  const colour = parseColor(backdrop.split(/\s+/)[0] ?? "");
  // A greyish colour (home) needs more brightness to look alive.
  const grey = toHsl(colour)[1] < 0.5;
  return {
    colours: [colour],
    weights: BLOBS.map((b) => b.w),
    size: SIZE,
    strength: grey ? GREY_STRENGTH : STRENGTH,
  };
};

/** A blob colour → its pixel colour at each brightness level (0 = background).
 *  Mixing towards near-black drains saturation (orange → brown), so each level
 *  gets the colour's saturation back, keeping its lightness. */
const levelPalette = (colour: number[], strength: number): number[][] => {
  const sat = Math.min(1, toHsl(colour)[1] * SAT_KEEP);
  return Array.from({ length: LEVELS + 1 }, (_, level) => {
    if (level === 0) return BG;
    const s = (level / LEVELS) * strength;
    const [h, , l] = toHsl(lerp(BG, colour, s));
    return toRgb([h, sat, l]);
  });
};

const canvas = document.querySelector<HTMLCanvasElement>("canvas.pixel-field");
const ctx = canvas?.getContext("2d");

if (canvas && ctx) {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let cols = 0;
  let rows = 0;
  let image: ImageData;

  // Size from the backdrop (100lvh: the viewport with mobile toolbars hidden),
  // so the toolbar sliding in and out while scrolling does not resize it.
  const backdrop = canvas.parentElement ?? root;
  const resize = () => {
    const box = backdrop.getBoundingClientRect();
    // The grid starts at the window's left edge (its width is a multiple of
    // CELL), so no cell is cut in half along the window's sides: one extra
    // column, shifted left by up to a cell.
    const left = document.querySelector(".tank")?.getBoundingClientRect().left ?? 0;
    const shift = ((left % CELL) + CELL) % CELL;
    canvas.style.left = shift ? `${shift - CELL}px` : "0";
    const nextCols = Math.ceil(box.width / CELL) + (shift ? 1 : 0);
    const nextRows = Math.ceil(box.height / CELL);
    if (nextCols === cols && nextRows === rows) return false;
    cols = nextCols;
    rows = nextRows;
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * CELL}px`;
    canvas.style.height = `${rows * CELL}px`;
    image = ctx.createImageData(cols, rows);
    return true;
  };

  // Page change: colour and brightness fade from the state at that moment to
  // this page's over FADE_MS.
  // Wall-clock time: the field keeps its position across reloads too.
  const clock = () => Date.now() / 1000;
  let key = root.dataset.backdrop ?? "";
  let from = targetState(key);
  let fadeStart = -Infinity;
  const fadeT = (now: number) => Math.min(1, (now - fadeStart) / FADE_MS);
  const current = (now: number): State => {
    const to = targetState(key);
    const f = ease(fadeT(now));
    if (f === 1) return to;
    return {
      colours: from.colours.map((c, i) => lerp(c, to.colours[i], f)),
      weights: lerp(from.weights, to.weights, f),
      size: from.size + (to.size - from.size) * f,
      strength: from.strength + (to.strength - from.strength) * f,
    };
  };
  const retarget = (now: number) => {
    const next = root.dataset.backdrop ?? "";
    if (next === key) return;
    from = current(now);
    key = next;
    fadeStart = reduced.matches ? -Infinity : now;
  };

  const draw = (now: number) => {
    const t = clock();
    const state = current(now);
    const side = Math.max(cols, rows * TALL) * state.size; // see TALL
    const blobs = BLOBS.map((b, i) => ({
      x: (b.ox + b.ax * Math.sin((t / b.px) * 2 * Math.PI + b.phase)) * cols,
      y: (b.oy + b.ay * Math.cos((t / b.py) * 2 * Math.PI + b.phase)) * rows,
      r2: (b.r * side) ** 2,
      w: state.weights[i],
    }));
    const palettes = state.colours.map((c) => levelPalette(c, state.strength));
    const k = new Float64Array(blobs.length);

    // How much of the field gets through at each cell (1 = all).
    // Inside the window: faint in the middle, brighter near any wall (the
    // water seeping in). Outside: back to full over --tank-soften cells, so
    // the wall itself is a soft, dithered edge, not a line. In cell units;
    // the window's top and bottom move with the page (see the scroll listener).
    let through: ((cx: number, cy: number) => number) | null = null;
    const win = document.querySelector(".tank");
    if (win) {
      const box = win.getBoundingClientRect();
      const offset = parseFloat(canvas.style.left) || 0;
      const l = (box.left - offset) / CELL;
      const r = (box.right - offset) / CELL;
      const t = box.top / CELL;
      const b = box.bottom / CELL;
      const wall = knob("--tank-wall", 0.8);
      const inner = knob("--tank-inner", 0.24);
      const reach = Math.max(0.1, knob("--tank-seep", 4));
      const soften = Math.max(0, knob("--tank-soften", 4));
      through = (cx, cy) => {
        const ox = Math.max(l - cx, 0, cx - r);
        const oy = Math.max(t - cy, 0, cy - b);
        if (ox > 0 || oy > 0) {
          const d = Math.hypot(ox, oy); // cells outside the window
          return soften > 0 && d < soften ? wall + (1 - wall) * (d / soften) : 1;
        }
        const d = Math.min(cx - l, r - cx, cy - t, b - cy); // cells from the nearest wall
        return inner + (wall - inner) * Math.exp(-d / reach);
      };
    }

    const data = image.data;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let total = 0;
        for (let j = 0; j < blobs.length; j++) {
          const b = blobs[j];
          const dx = x - b.x;
          const dy = y - b.y;
          k[j] = b.w * Math.exp(-(dx * dx + dy * dy) / b.r2);
          total += k[j];
        }
        // Brightness: soft-capped (overlaps approach full strength without
        // flattening into a solid patch), quantised to LEVELS steps; the Bayer
        // threshold decides per cell whether it rounds up or down.
        const v = (1 - Math.exp(-SOFT * total)) * LEVELS * (through ? through(x + 0.5, y + 0.5) : 1);
        const i = (y * cols + x) * 4;
        const level = Math.min(LEVELS, Math.floor(v + BAYER[(y & 3) * 4 + (x & 3)]));
        // Colour: one blob, picked by its share of this cell against a second
        // (transposed) Bayer threshold, so blob edges are dithered, not mixed.
        let pick = 0;
        if (level > 0) {
          const u = BAYER[(x & 3) * 4 + (y & 3)] * total;
          let acc = 0;
          for (let j = 0; j < blobs.length; j++) {
            acc += k[j];
            pick = j;
            if (u < acc) break;
          }
        }
        const px = palettes[pick][level];
        data[i] = px[0];
        data[i + 1] = px[1];
        data[i + 2] = px[2];
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  };

  // Pinch zoom (touchpad or phone): the blur under the window is redone for
  // the whole, now magnified, window on every frame, and zooming stutters.
  // While the page is zoomed in, and for a moment after any zoom step, the
  // field holds still and html[data-zoomed] turns the blur off (global.css).
  const vv = window.visualViewport;
  let zoomUntil = 0;
  let scale = vv?.scale ?? 1;
  vv?.addEventListener("resize", () => {
    if (Math.abs(vv.scale - scale) < 0.001) return; // toolbars, not a zoom
    scale = vv.scale;
    zoomUntil = performance.now() + 400;
  });
  // On a touch screen the first zoom step comes in a frame too late: the
  // blur was already being redone. Two fingers on the screen are known
  // before the browser starts zooming, so they count as zoomed right away.
  let pinching = false;
  const setPinch = (e: TouchEvent) => {
    const now = e.touches.length >= 2;
    if (now === pinching) return;
    pinching = now;
    if (now) root.setAttribute("data-zoomed", "");
    else zoomUntil = performance.now() + 400; // let the zoom settle
  };
  addEventListener("touchstart", setPinch, { passive: true });
  addEventListener("touchend", setPinch, { passive: true });
  addEventListener("touchcancel", setPinch, { passive: true });
  const zoomed = (now: number) => pinching || scale > 1.01 || now < zoomUntil;

  // Motion is drawn at FPS; while colours fade, every frame is drawn so the
  // fade itself stays smooth.
  let last = 0;
  const loop = (now: number) => {
    retarget(now);
    const z = zoomed(now);
    if (z !== "zoomed" in root.dataset) root.toggleAttribute("data-zoomed", z);
    if (z) {
      if (!reduced.matches) requestAnimationFrame(loop);
      return;
    }
    if (now - last >= 1000 / FPS || fadeT(now) < 1) {
      last = now;
      draw(now);
    }
    if (!reduced.matches) requestAnimationFrame(loop);
  };

  resize();
  draw(performance.now());
  // Only a real size change (rotation, window resize) recreates the canvas.
  // Watched on the backdrop itself, not the window: a tab laid out before it
  // had its real size (Zen measured a strip ~40px tall) gets no window
  // resize, and the field stayed that strip until a reload.
  new ResizeObserver(() => {
    if (resize()) draw(performance.now());
  }).observe(backdrop);
  // The window's top and bottom move with the page, so the field is
  // redrawn on scroll, not only at FPS. But only while one of them is on
  // screen (near the start or the end of the page), and once more after it
  // left: a redraw makes the browser redo the blur under the window, and
  // doing that on every scroll frame made scrolling lag.
  const EDGE_MARGIN = 200; // px around the screen: the soft wall, seep and blur fade
  let scrollQueued = false;
  let edgeShown = false;
  addEventListener(
    "scroll",
    () => {
      if ("zoomed" in root.dataset || scrollQueued) return;
      const box = document.querySelector(".tank")?.getBoundingClientRect();
      if (!box) return;
      const near = (y: number) => y > -EDGE_MARGIN && y < innerHeight + EDGE_MARGIN;
      const shown = near(box.top) || near(box.bottom);
      if (!shown && !edgeShown) return;
      edgeShown = shown;
      scrollQueued = true;
      requestAnimationFrame(() => {
        scrollQueued = false;
        draw(performance.now());
      });
    },
    { passive: true },
  );
  // With reduced motion: one still frame, redrawn (without a fade) on a page change.
  document.addEventListener("astro:after-swap", () => {
    if (!reduced.matches) return;
    retarget(performance.now());
    draw(performance.now());
  });
  requestAnimationFrame(loop);
}
