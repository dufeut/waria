/**
 * Build-time transform that strips API metadata (descriptions, emits, slots)
 * from component sources. The metadata exists only for scripts/manifest.mjs;
 * nothing reads it at runtime. Wired into vite.config.ts with apply: "build",
 * so the dev server, vitest, Playwright and the manifest script never see it.
 */

import MagicString, { type SourceMap } from "magic-string";
import { parseAst } from "vite";

/** Zero-based index of the description argument of each metadata helper. */
export const DESCRIPTION_ARG: Readonly<Record<string, number>> = {
  "prop.string": 1,
  "prop.number": 1,
  "prop.boolean": 1,
  "prop.oneOf": 3,
  "common.value": 0,
  "common.label": 1,
  "common.disabled": 0,
  "common.open": 0,
  "common.portal": 1,
  "common.required": 0,
  "common.name": 0,
  "common.placement": 1,
  "common.orientation": 1,
  event: 0,
};

const METADATA_KEYS = new Set(["description", "emits", "slots"]);
const SCOPE = /\/src\/(components|factory\/api)\//;

// Minimal ESTree shape: every node has a type and source offsets.
interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && typeof (value as Node).type === "string";
}

function walk(node: Node, visit: (n: Node) => void, skip: Set<Node>): void {
  if (skip.has(node)) return;
  visit(node);
  for (const key in node) {
    const child = node[key];
    if (Array.isArray(child)) {
      for (const c of child) if (isNode(c)) walk(c, visit, skip);
    } else if (isNode(child)) {
      walk(child, visit, skip);
    }
  }
}

function isStringLiteral(n: Node): boolean {
  return (
    (n.type === "Literal" && typeof n.value === "string") ||
    (n.type === "TemplateLiteral" && (n.expressions as Node[]).length === 0)
  );
}

function keyName(n: Node): string | undefined {
  const key = n.key as Node | undefined;
  if (!key || n.computed) return undefined;
  if (key.type === "Identifier") return key.name as string;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  return undefined;
}

function calleeName(callee: Node): string | undefined {
  if (callee.type === "Identifier") return callee.name as string;
  if (callee.type !== "MemberExpression" || callee.computed) return undefined;
  const obj = callee.object as Node;
  const prop = callee.property as Node;
  if (obj.type !== "Identifier" || prop.type !== "Identifier") return undefined;
  return `${obj.name as string}.${prop.name as string}`;
}

function lineOf(code: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset; i++) if (code.charCodeAt(i) === 10) line++;
  return line;
}

export function stripApiMetadata(
  code: string,
  id: string,
): { code: string; map: SourceMap } | null {
  const path = id.split("?")[0].replace(/\\/g, "/");
  if (!SCOPE.test(path)) return null;

  const s = new MagicString(code);
  // The line refers to esbuild's output (types and comments gone), so the
  // message also quotes the call and argument to find it in the source.
  const fail = (n: Node, callee: string): never => {
    throw new Error(
      `stripApiMetadata: non-literal description in ${callee}() argument \`${code.slice(n.start, n.end)}\` ` +
        `at ${path} (transformed line ${lineOf(code, n.start)})`,
    );
  };

  const removed = new Set<Node>();
  walk(parseAst(code) as unknown as Node, (n) => {
    // Rule 1: drop description / emits / slots from defineComponent({...})
    if (n.type === "CallExpression" && calleeName(n.callee as Node) === "defineComponent") {
      const arg = (n.arguments as Node[])[0];
      if (arg?.type !== "ObjectExpression") return;
      const props = arg.properties as Node[];
      props.forEach((p, i) => {
        if (p.type !== "Property" || !METADATA_KEYS.has(keyName(p) ?? "")) return;
        const next = props[i + 1];
        let end = next ? next.start : p.end;
        if (!next) {
          const tail = /^\s*,\s*/.exec(code.slice(end));
          if (tail) end += tail[0].length;
        }
        s.remove(p.start, end);
        removed.add(p);
      });
      return;
    }

    // Rule 2: blank the description argument of helper calls
    if (n.type === "CallExpression") {
      const name = calleeName(n.callee as Node);
      const index = name === undefined ? undefined : DESCRIPTION_ARG[name];
      if (index === undefined) return;
      const arg = (n.arguments as Node[])[index];
      if (!arg) return;
      if (isStringLiteral(arg)) {
        s.overwrite(arg.start, arg.end, '""');
      } else if (!(arg.type === "Identifier" && arg.name === "description")) {
        // A forwarded `description` parameter is fine: its sources (defaults,
        // SLOT_DESCRIPTIONS values, call-site literals) are blanked here too.
        fail(arg, name as string);
      }
      return;
    }

    // Rule 3: blank string defaults of parameters named `description`
    if (n.type === "AssignmentPattern") {
      const left = n.left as Node;
      const right = n.right as Node;
      if (left.type === "Identifier" && left.name === "description" && isStringLiteral(right)) {
        s.overwrite(right.start, right.end, '""');
      }
      return;
    }

    // Rule 4: blank SLOT_DESCRIPTIONS values, keep its keys
    if (n.type === "VariableDeclarator") {
      const target = n.id as Node;
      const init = n.init as Node | null;
      if (target.type !== "Identifier" || target.name !== "SLOT_DESCRIPTIONS") return;
      if (init?.type !== "ObjectExpression") return;
      for (const p of init.properties as Node[]) {
        const value = p.value as Node | undefined;
        if (p.type === "Property" && value && isStringLiteral(value)) {
          s.overwrite(value.start, value.end, '""');
        }
      }
    }
  }, removed);

  if (!s.hasChanged()) return null;
  return { code: s.toString(), map: s.generateMap({ hires: true, source: id }) };
}
