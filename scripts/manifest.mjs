// Generates custom-elements.json from the defineComponent schemas.
// Usage: pnpm manifest [--dist]
//   --dist also writes the package outputs, all derived from the manifest:
//     dist/custom-elements.json
//     dist/types/jsx.d.ts             (@wc-toolkit/jsx-types)
//     dist/types/vue.d.ts             (custom-element-vuejs-integration)
//     dist/vscode.html-custom-data.json (custom-element-vs-code-integration)
//     dist/web-types.json             (custom-element-jet-brains-integration)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

writeFileSync(resolve(root, "custom-elements.json"), json);

async function writeDist() {
  const dist = resolve(root, "dist");
  const types = resolve(dist, "types");
  mkdirSync(types, { recursive: true });
  writeFileSync(resolve(dist, "custom-elements.json"), json);

  // The JetBrains converter reads ./package.json when it is imported, so the
  // converters must load with the package root as the working directory.
  process.chdir(root);
  const [{ generateJsxTypes }, { generateVuejsTypes }, vscode, jetbrains] =
    await Promise.all([
      import("@wc-toolkit/jsx-types"),
      import("custom-element-vuejs-integration"),
      import("custom-element-vs-code-integration"),
      import("custom-element-jet-brains-integration"),
    ]);

  // JSX: augments React 19, Preact and Solid 1.x (plus the converter's other
  // JSX targets and global JSX), typed from the manifest's type text so
  // `values` unions are enforced. Augmentations of uninstalled frameworks are
  // ignored by TypeScript inside a .d.ts.
  generateJsxTypes(manifest, {
    outdir: types,
    fileName: "jsx.d.ts",
    useCemTypes: true,
    globalTypePath: ELEMENTS_IMPORT,
  });
  rewriteElementImport(resolve(types, "jsx.d.ts"));

  // Vue: event types are wrapped in CustomEvent<> by the converter, so hand
  // it the detail type rather than our full CustomEvent<...> text.
  generateVuejsTypes(unwrapEventTypes(manifest), {
    outdir: types,
    fileName: "vue.d.ts",
    hideLogs: true,
  });

  vscode.generateVsCodeCustomElementData(manifest, {
    outdir: dist,
    htmlFileName: "vscode.html-custom-data.json",
    cssFileName: null,
    hideLogs: true,
  });

  jetbrains.generateJetBrainsWebTypes(manifest, {
    outdir: dist,
    webTypesFileName: "web-types.json",
    hideLogs: true,
  });
}

// The JSX converter imports every element class by name for its `ref` typing,
// but waria registers elements without exporting per-element classes. Point
// the converter at a placeholder module, then alias each name it imported to
// the exported WComponent element type.
const ELEMENTS_IMPORT = "@waria/elements";

function rewriteElementImport(file) {
  const source = readFileSync(file, "utf8");
  const pattern = new RegExp(
    `import type \\{([^}]*)\\} from "${ELEMENTS_IMPORT}";`,
  );
  const match = pattern.exec(source);
  if (!match) throw new Error(`jsx.d.ts: no import from ${ELEMENTS_IMPORT}`);
  const names = match[1].split(",").map((n) => n.trim()).filter(Boolean);
  const aliases = [
    `import type { WComponent } from "../index.js";`,
    ...names.map((name) => `type ${name} = WComponent;`),
  ].join("\n");
  writeFileSync(file, source.replace(pattern, aliases));
}

function unwrapEventTypes(cem) {
  const copy = structuredClone(cem);
  for (const mod of copy.modules) {
    for (const decl of mod.declarations ?? []) {
      for (const event of decl.events ?? []) {
        const inner = /^CustomEvent<(.+)>$/s.exec(event.type?.text ?? "");
        if (inner) event.type = { ...event.type, text: inner[1] };
      }
    }
  }
  return copy;
}

if (process.argv.includes("--dist")) await writeDist();
