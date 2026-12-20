// The public demo page (site/), built into _site/ for GitHub Pages by
// `npm run build:site`. The card is bundled into the page from its source.

import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
  version: string;
};

export default defineConfig({
  root: "site",
  base: "./",
  define: {
    __VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: "../_site",
    emptyOutDir: true,
    target: "es2022",
  },
});
