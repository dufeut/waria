#!/bin/bash
# Docs test: build the site (fails on broken internal links/anchors),
# then check every link in the built HTML and README with lychee.
#
# Requires: pnpm, lychee (https://lychee.cli.rs) — skipped with a warning if missing.

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/docs"

# Prefer a global pnpm; fall back to the version pinned via corepack.
if command -v pnpm >/dev/null 2>&1; then PNPM=(pnpm); else PNPM=(corepack pnpm); fi

echo -e "${YELLOW}[1/3]${NC} Clearing Docusaurus cache..."
"${PNPM[@]}" clear >/dev/null 2>&1 || true

echo -e "${YELLOW}[2/3]${NC} Building documentation..."
if ! "${PNPM[@]}" build; then
  echo -e "${RED}Build failed.${NC} Fix the errors above before committing."
  exit 1
fi

echo -e "${YELLOW}[3/3]${NC} Checking links..."
if ! command -v lychee >/dev/null 2>&1; then
  echo -e "${YELLOW}lychee not installed; skipping external link check.${NC}"
  echo "Install: https://lychee.cli.rs/installation/"
  exit 0
fi

# The site is served under /waria/, so stage it there for root-relative links.
SITE="$(mktemp -d)"
trap 'rm -rf "$SITE"' EXIT
cp -r build "$SITE/waria"

# lychee is a native binary: on Git Bash (Windows) give it Windows paths.
native() { (cd "$1" && (pwd -W 2>/dev/null || pwd)); }
SITE_N="$(native "$SITE")"
ROOT_N="$(native "$ROOT")"

cd "$SITE"
# Raw GitHub URLs on main (e.g. README logo) resolve to the working tree instead.
if lychee --no-progress --config "$ROOT_N/lychee.toml" --root-dir "$SITE_N" \
  --remap "https://raw\.githubusercontent\.com/dufeutech/waria/main/(.*) file:///${ROOT_N#/}/\$1" \
  'waria/**/*.html' "$ROOT/README.md"; then
  echo -e "${GREEN}All checks passed.${NC}"
else
  echo -e "${RED}Broken links found.${NC}"
  exit 1
fi
