import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relativ, damit derselbe Build lokal und unter /tiefstand/ auf GitHub Pages läuft.
  base: "./",
  build: { target: "es2023", chunkSizeWarningLimit: 2000 },
  test: { include: ["src/**/*.test.ts", "tests/**/*.test.ts"] },
});
