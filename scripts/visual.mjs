#!/usr/bin/env node
// Runs the visual regression spec in the Playwright Linux image, where the
// reference screenshots were taken (and where CI runs them).
//
//   node scripts/visual.mjs            compare
//   node scripts/visual.mjs --update   rewrite tests/visual.spec.ts-snapshots
//
// Extra arguments go to `playwright test`, e.g. `-g Tabs`.
// Linux node_modules live in a Docker volume so the host's stay untouched.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(
  readFileSync(new URL("../node_modules/@playwright/test/package.json", import.meta.url), "utf8"),
);
const image = `mcr.microsoft.com/playwright:v${version}-noble`;
const { packageManager } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

const args = process.argv.slice(2).map((a) => (a === "--update" ? "--update-snapshots" : a));
const script = [
  `npm install -g --silent ${packageManager}`,
  "CI=true pnpm install --frozen-lockfile --config.confirmModulesPurge=false >/dev/null",
  `pnpm exec playwright test --project=visual ${args.map((a) => `'${a.replace(/'/g, "'\\''")}'`).join(" ")}`,
].join(" && ");

const result = spawnSync(
  "docker",
  [
    "run", "--rm", "--ipc=host",
    "-v", `${process.cwd()}:/work`,
    "-v", "waria-visual-node-modules:/work/node_modules",
    "-v", "waria-visual-pnpm-store:/root/.local/share/pnpm",
    "-w", "/work",
    image,
    "bash", "-c", script,
  ],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
