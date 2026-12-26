import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build`        -> normal multi-file build in dist/ (for GitHub Pages / itch.io)
// `npm run build:single` -> one self-contained index.html in dist-single/ (easy to share)
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    // Havok ships its own .wasm file; Vite's dependency pre-bundler must leave it alone.
    optimizeDeps: { exclude: ["@babylonjs/havok"] },
    plugins: single ? [viteSingleFile()] : [],
    build: {
      outDir: single ? "dist-single" : "dist",
      // The game, plus two pages of their own: the hero model test (#16) and the faces. The single file holds only the game.
      rolldownOptions: single ? {} : { input: ["index.html", "model-test.html", "faces.html"] },
      chunkSizeWarningLimit: 8000,
      // In single-file mode, inline everything (including the physics .wasm) as data URLs.
      assetsInlineLimit: single ? 100_000_000 : 4096,
    },
  };
});
