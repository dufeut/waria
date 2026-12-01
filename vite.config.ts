import { defineConfig } from "vitest/config";

const globalName = "waria";

// Keep this config boring: no custom plugins, no unsafe minifier options.
// Terser's defaults are within ~1% of any hand-tuned setting and assume
// nothing about the code (getters, prototypes, property names).
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
  build: {
    lib: {
      entry: "src/index.ts",
      name: globalName,
      formats: ["es", "iife"],
    },
    minify: "terser",
    target: "es2022",
    rollupOptions: {
      output: [
        {
          format: "es",
          entryFileNames: "index.js",
          assetFileNames: "index[extname]",
        },
        {
          format: "iife",
          name: globalName,
          entryFileNames: `${globalName}.iife.js`,
          assetFileNames: "index[extname]",
        },
      ],
    },
  },
  server: {
    open: true,
  },
});
