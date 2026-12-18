import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const singleFile = process.env.SINGLE_FILE === "1";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: singleFile
    ? {
        outDir: "dist-single",
        emptyOutDir: true,
        assetsInlineLimit: 100000000,
        cssCodeSplit: false,
        chunkSizeWarningLimit: 2500,
        rollupOptions: {
          output: {
            format: "iife",
            inlineDynamicImports: true,
            entryFileNames: "bundle.js",
            assetFileNames: "bundle.[ext]",
          },
        },
      }
    : {
        chunkSizeWarningLimit: 1600,
      },
});
