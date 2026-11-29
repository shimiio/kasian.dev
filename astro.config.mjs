// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://kasian.dev",
  trailingSlash: "ignore",
  integrations: [mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
    // No inline scripts: small ones would be inlined into the HTML, and the
    // CSP on the server (script-src 'self') blocks those.
    build: { assetsInlineLimit: 0 },
  },
});
