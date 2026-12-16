/**
 * /portfolio: the short version for someone hiring. The rest of the site has
 * no job title on purpose; this page has one, the same as the CV, because
 * people come here from the CV. Project facts live with the projects
 * (`portfolio` in their frontmatter); what is only about this page is here.
 */

export const PORTFOLIO = {
  role: "Junior full-stack developer · .NET / React",
  /** The same role on the page: the title, then the stack as coloured tags. */
  title: "Junior full-stack developer",
  stack: [
    { label: ".NET", colour: "#b49cff" },
    { label: "React", colour: "#61dafb" },
  ],
  intro:
    "I like connecting things: a backend, a UI, a server, a chip on my desk. This is the short version. The long one, with the story and the thinking behind every project, is the [timeline](/).",
  availability:
    "Looking for an on-site junior full-stack or .NET role in Vienna. Full access to the Austrian labour market, no visa needed.",
  languages: "English (upper-intermediate) · German B1, ÖIF certified · Ukrainian, Russian (native)",
};

/** Order on the page: the CV's order, not the timeline's. "site" is this
 *  site, which has no story page of its own. */
export const ORDER = ["pare", "kel", "weather", "site", "esp32-sensor-net", "discord-llm"];

/** This site, as a row in the short list. */
export const SITE_ENTRY = {
  id: "site",
  title: "kasian.dev",
  when: "since nov 2026",
  line: "This site. Astro, served from my own VPS behind Caddy; CI deploys over rsync with a locked-down key; a strict CSP. Built with Claude Code; the sprites, texts and design calls are mine.",
  stack: ["Astro", "TypeScript", "Tailwind CSS", "Caddy", "GitHub Actions"],
  links: { github: "https://github.com/shimiio/kasian.dev" },
};

/** Pixel icons for skills (12×12, public/sprites/skills; the .aseprite
 *  sources are kept outside the repo). Only tools with a logo people know:
 *  those are what the eye looks for. Ideas (CQRS, clean architecture, auth,
 *  PTY…) have no shared image, so they stay text; an icon there would only
 *  add noise. */
const icon = (name: string) => `/sprites/skills/tech-${name}.png`;
export const TECH_ICONS: Record<string, string> = {
  "ASP.NET Core": icon("dotnet"),
  PostgreSQL: icon("psql"),
  React: icon("react"),
  TypeScript: icon("ts"),
  "TanStack Query": icon("tanstack"),
  Zustand: icon("zustand"),
  Docker: icon("docker"),
  "GitHub Actions": icon("github-actions"),
  "Linux VPS": icon("linux"),
  Caddy: icon("caddy"),
  "UI design in Figma": icon("figma"),
  Rust: icon("rust"),
  ESP32: icon("esp32"),
  "local LLMs (Ollama)": icon("ollama"),
};

/** Skill → where it can be seen. Only skills with a project behind them; the
 *  full list is in the CV. */
export const SKILLS: { skill: string; where: string[] }[] = [
  { skill: "ASP.NET Core · Clean Architecture · CQRS · EF Core · PostgreSQL", where: ["pare"] },
  { skill: "React · TypeScript · TanStack Query · Zustand", where: ["pare", "weather"] },
  { skill: "auth · security testing (OWASP Top 10)", where: ["pare"] },
  { skill: "Docker · GitHub Actions · Linux VPS · Caddy", where: ["pare", "site"] },
  { skill: "UI design in Figma", where: ["pare"] },
  { skill: "Rust · PTY · terminal protocols", where: ["kel"] },
  { skill: "ESP32 · sensors · ESP-NOW", where: ["esp32-sensor-net"] },
  { skill: "local LLMs (Ollama)", where: ["esp32-sensor-net", "discord-llm"] },
  { skill: "working with AI agents", where: ["kel", "site"] },
];

/** This site's colours: the accents of all its projects, in rainbow (hue)
 *  order. It has no colour of its own because it holds them all; the set
 *  grows by itself with every new project colour. */
export function rainbowColours(accents: (string | undefined)[]): string[] {
  const hue = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (!d) return 0;
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return h * 60;
  };
  return [...new Set(accents.filter((c): c is string => !!c))].sort((a, b) => hue(a) - hue(b));
}

/** The colours as hard vertical stripes, for text (background-clip). */
export function rainbow(accents: (string | undefined)[]): string {
  const colours = rainbowColours(accents);
  const step = 100 / colours.length;
  const stops = colours.map((c, i) => `${c} ${(i * step).toFixed(2)}% ${((i + 1) * step).toFixed(2)}%`);
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain text with [links](url) → HTML. Outside links open in a new tab. */
export function inlineLinks(text: string): string {
  return escape(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    const outside = /^https?:\/\//.test(href) && !href.startsWith("https://kasian.dev");
    const target = outside ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${href}"${target}>${label}</a>`;
  });
}
