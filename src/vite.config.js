import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// Each tool is one file, so a page loads only what it uses.
export default defineConfig(({ mode }) => ({
  plugins: [vue(), svelte()],
  build: {
    outDir: "dist",
    emptyOutDir: false,
    rollupOptions: {
      input: mode === "quote" ? "./vue/main.js" : "./svelte/main.js",
      output: { entryFileNames: `${mode === "quote" ? "quote" : "heat"}.js`, inlineDynamicImports: true },
    },
  },
}));
