// Generates custom-elements.json from the defineComponent schemas.
// Usage: pnpm manifest [--dist]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// runnerImport closes its module runner once the entry module resolves, which
// breaks the lazy import inside loadDefinitions(), so use an SSR server.
const server = await createServer({
  root,
  appType: "custom",
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, watch: null },
});

let manifest;
try {
  const load = await server.ssrLoadModule("/src/manifest/load.ts");
  const build = await server.ssrLoadModule("/src/manifest/build.ts");
  manifest = build.buildManifest(await load.loadDefinitions());
} finally {
  await server.close();
}
const json = JSON.stringify(manifest, null, 2) + "\n";

const outputs = [resolve(root, "custom-elements.json")];
if (process.argv.includes("--dist")) {
  mkdirSync(resolve(root, "dist"), { recursive: true });
  outputs.push(resolve(root, "dist/custom-elements.json"));
}
for (const file of outputs) writeFileSync(file, json);
