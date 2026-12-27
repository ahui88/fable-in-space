import { defineConfig } from "vite";

// The private preview page: few files with short names. `npx vite build -c vite.preview.config.ts`
export default defineConfig({
  base: "./",
  optimizeDeps: { exclude: ["@babylonjs/havok"] },
  build: {
    outDir: "dist-preview",
    chunkSizeWarningLimit: 20000,
    assetsInlineLimit: 7000,
    rolldownOptions: { input: ["index.html"], output: { codeSplitting: false, entryFileNames: "a/game.js", assetFileNames: "a/[name].[ext]" } },
  },
});
