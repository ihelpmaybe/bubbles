import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

/** Thin wrap — existing index.html + classic kit/adapters. Dark-first in HTML. */
function copyUnbundled(relPaths) {
  return {
    name: "copy-unbundled-face",
    closeBundle() {
      const dist = path.resolve("dist");
      for (const rel of relPaths) {
        const src = path.resolve(rel);
        if (!fs.existsSync(src)) continue;
        const dest = path.resolve(dist, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.cpSync(src, dest, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [
    copyUnbundled([
      "app.js",
      "styles.css",
      "adapters",
      "kit",
      "vendor",
      "lib",
      "logos",
      "data",
      "assets",
    ]),
  ],
  server: {
    host: "127.0.0.1",
    port: 5283,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 5283,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: "index.html",
    },
  },
});
