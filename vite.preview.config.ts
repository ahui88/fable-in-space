import { defineConfig, type Plugin } from "vite";

// The private preview page: `npx vite build -c vite.preview.config.ts`. Few files with short names, and only
// file types that a Claude artifact serves: models and mirrors go inside game.js, packed data becomes text.
const FETCH = `<script>{const real=window.fetch;window.fetch=async(a,...b)=>{const u=String(a?.url??a);if(!/\\.bin$/.test(u))return real(a,...b);
const r=await real(u+".txt",...b);if(!r.ok)return r;const t=await r.text();let d;if(Uint8Array.fromBase64)d=Uint8Array.fromBase64(t);else{const s=atob(t);d=new Uint8Array(s.length);for(let i=0;i<s.length;i++)d[i]=s.charCodeAt(i)}return new Response(d)}}</script>`;
const dataAsText: Plugin = {
  name: "data-as-text",
  transformIndexHtml: { order: "post", handler: (html) => html.replace("<script", `${FETCH}<script`) },
  generateBundle(_, bundle) {
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type !== "asset" || !name.endsWith(".bin")) continue;
      this.emitFile({ type: "asset", fileName: `${name}.txt`, source: Buffer.from(file.source as Uint8Array).toString("base64") });
      delete bundle[name];
    }
  },
};
export default defineConfig({
  base: "./",
  define: { "import.meta.env.VITE_PREVIEW": JSON.stringify("yes") },
  plugins: [dataAsText],
  optimizeDeps: { exclude: ["@babylonjs/havok"] },
  build: {
    outDir: "dist-preview",
    chunkSizeWarningLimit: 20000,
    // An artifact holds 512 files at most, so small pictures travel inside game.js.
    assetsInlineLimit: (file, content) => (/\.(glb|hdr)$/.test(file) ? true : /\.bin$/.test(file) ? false : content.length < 40000),
    rolldownOptions: { input: ["index.html"], output: { codeSplitting: false, entryFileNames: "a/game.js", assetFileNames: "a/[name].[ext]" } },
  },
});
