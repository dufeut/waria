// Fails if any description text from custom-elements.json appears in the
// shipped bundles. The strip-api-metadata Vite plugin removes it at build time.
// Run by `pnpm build` after scripts/manifest.mjs, so the manifest is current.
import { readFileSync } from "node:fs";

const BUNDLES = ["dist/index.js", "dist/waria.iife.js"];

// Descriptions that legitimately equal a runtime string. Each entry is named
// in the report. Keep this empty unless a real collision appears.
const ALLOW = new Set([]);

const manifest = JSON.parse(readFileSync("custom-elements.json", "utf8"));
const descriptions = new Set();
const add = (item) => {
  if (item?.description) descriptions.add(item.description);
};
for (const mod of manifest.modules ?? []) {
  for (const decl of mod.declarations ?? []) {
    add(decl);
    for (const key of ["attributes", "members", "events", "slots"]) {
      for (const item of decl[key] ?? []) add(item);
    }
  }
}

// A leaked description survives as a whole string literal. The minifier picks
// whichever quote needs the fewest escapes (a description containing `"` comes
// out in single quotes), so look for the literal in each quote style.
function literals(text) {
  const body = text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n");
  return [
    `"${body.replace(/"/g, '\\"')}"`,
    `'${body.replace(/'/g, "\\'")}'`,
    `\`${body.replace(/`/g, "\\`").replace(/\$\{/g, "\\${")}\``,
  ];
}

const leaks = [];
const allowed = [];
for (const file of BUNDLES) {
  const code = readFileSync(file, "utf8");
  for (const text of descriptions) {
    if (!literals(text).some((lit) => code.includes(lit))) continue;
    (ALLOW.has(text) ? allowed : leaks).push(`${file}: ${JSON.stringify(text)}`);
  }
}

for (const line of allowed) console.log(`allowed: ${line}`);
if (leaks.length > 0) {
  console.error(`check-bundle-metadata: ${leaks.length} description(s) leaked into the bundle:`);
  for (const line of leaks) console.error(`  ${line}`);
  process.exit(1);
}
console.log(
  `check-bundle-metadata: ${descriptions.size} descriptions checked in ${BUNDLES.length} bundles, 0 leaks`,
);
