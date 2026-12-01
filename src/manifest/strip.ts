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
  "emits.change": 1,
  event: 0,
};

/** Names the helpers are exported under; each must be bound to waria's own. */
const HELPERS = new Set(["prop", "common", "emits", "event"]);

const METADATA_KEYS = new Set(["description", "emits", "slots"]);
const SCOPE = /\/src\/(components|factory\/api)\//;
const API_DIR = /\/src\/factory\/api\//;
// Import specifiers that resolve to the helpers: the factory barrel from a
// component, or a sibling module from inside factory/api.
const HELPER_SOURCE = /(^|\/)factory(\/api(\/(index|props|emits))?|\/index)?(\.[jt]s)?$/;
const SIBLING_SOURCE = /^\.\/(index|props|emits)(\.[jt]s)?$/;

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

const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const LOOPS = new Set(["ForStatement", "ForInStatement", "ForOfStatement"]);

/** Identifiers bound by a parameter or declarator pattern. */
function patternNames(p: Node | null | undefined, out: string[]): void {
  if (!p) return;
  if (p.type === "Identifier") out.push(p.name as string);
  else if (p.type === "AssignmentPattern") patternNames(p.left as Node, out);
  else if (p.type === "RestElement") patternNames(p.argument as Node, out);
  else if (p.type === "ArrayPattern") for (const e of p.elements as (Node | null)[]) patternNames(e, out);
  else if (p.type === "ObjectPattern") {
    for (const q of p.properties as Node[]) patternNames((q.type === "Property" ? q.value : q.argument) as Node, out);
  }
}

/** Names declared directly in a statement list (`let`/`const`/`var`, functions, classes). */
function declaredIn(stmts: Node[], out: string[]): void {
  for (const raw of stmts) {
    const st = raw.type === "ExportNamedDeclaration" ? (raw.declaration as Node | null) : raw;
    if (!st) continue;
    if (st.type === "VariableDeclaration") {
      for (const d of st.declarations as Node[]) patternNames(d.id as Node, out);
    } else if (st.type === "FunctionDeclaration" || st.type === "ClassDeclaration") {
      const id = st.id as Node | null;
      if (id) out.push(id.name as string);
    }
  }
}

/** `var` declarations anywhere in a function body, not crossing nested functions. */
function hoistedVars(n: Node, out: string[]): void {
  if (n.type === "VariableDeclaration" && n.kind === "var") {
    for (const d of n.declarations as Node[]) patternNames(d.id as Node, out);
  }
  for (const key in n) {
    const child = n[key];
    for (const c of Array.isArray(child) ? child : [child]) {
      if (isNode(c) && !FUNCTIONS.has(c.type)) hoistedVars(c, out);
    }
  }
}

/** Names a scope-creating node declares for its own subtree. */
function scopeNames(n: Node): string[] {
  const out: string[] = [];
  if (FUNCTIONS.has(n.type)) {
    if (n.type === "FunctionExpression") patternNames(n.id as Node | null, out);
    for (const p of n.params as Node[]) patternNames(p, out);
    const body = n.body as Node;
    if (body.type === "BlockStatement") hoistedVars(body, out);
  } else if (n.type === "BlockStatement" || n.type === "StaticBlock") {
    declaredIn(n.body as Node[], out);
  } else if (n.type === "SwitchStatement") {
    for (const c of n.cases as Node[]) declaredIn(c.consequent as Node[], out);
  } else if (LOOPS.has(n.type)) {
    const init = (n.type === "ForStatement" ? n.init : n.left) as Node | null;
    if (init?.type === "VariableDeclaration") declaredIn([init], out);
  } else if (n.type === "CatchClause") {
    patternNames(n.param as Node | null, out);
  } else if (n.type === "ClassExpression") {
    patternNames(n.id as Node | null, out);
  }
  return out;
}

/**
 * Visits every node with the set of helper names that an inner scope has
 * re-declared (a parameter, `const`, nested function, ...). Inside such a
 * scope the name no longer refers to waria's helper.
 */
function walk(
  node: Node,
  visit: (n: Node, shadowed: ReadonlySet<string>) => void,
  skip: Set<Node>,
  helpers: ReadonlySet<string>,
  shadowed: ReadonlySet<string> = new Set(),
): void {
  if (skip.has(node)) return;
  const own = scopeNames(node).filter((name) => helpers.has(name) && !shadowed.has(name));
  if (own.length) shadowed = new Set([...shadowed, ...own]);
  visit(node, shadowed);
  for (const key in node) {
    const child = node[key];
    if (Array.isArray(child)) {
      for (const c of child) if (isNode(c)) walk(c, visit, skip, helpers, shadowed);
    } else if (isNode(child)) {
      walk(child, visit, skip, helpers, shadowed);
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

/**
 * Maps each local name bound to a helper to the helper's exported name:
 * imports from the factory (aliases included) and, inside factory/api, the
 * module's own top-level declarations. Anything else that happens to be
 * called `prop`, `event`, ... is left alone, including a name re-declared in
 * an inner scope (see walk); the bundle leak check catches a description that
 * slips through this way.
 */
function helperBindings(program: Node, inApi: boolean): Map<string, string> {
  const bound = new Map<string, string>();
  for (const stmt of program.body as Node[]) {
    if (stmt.type === "ImportDeclaration") {
      const source = (stmt.source as Node).value as string;
      if (!HELPER_SOURCE.test(source) && !(inApi && SIBLING_SOURCE.test(source))) continue;
      for (const spec of stmt.specifiers as Node[]) {
        if (spec.type !== "ImportSpecifier") continue;
        const imported = spec.imported as Node;
        const name = (imported.name ?? imported.value) as string;
        if (HELPERS.has(name)) bound.set((spec.local as Node).name as string, name);
      }
      continue;
    }
    if (!inApi) continue;
    const decl = stmt.type === "ExportNamedDeclaration" ? (stmt.declaration as Node | null) : stmt;
    if (!decl) continue;
    if (decl.type === "FunctionDeclaration") {
      const name = (decl.id as Node).name as string;
      if (HELPERS.has(name)) bound.set(name, name);
    } else if (decl.type === "VariableDeclaration") {
      for (const d of decl.declarations as Node[]) {
        const id = d.id as Node;
        if (id.type === "Identifier" && HELPERS.has(id.name as string)) {
          bound.set(id.name as string, id.name as string);
        }
      }
    }
  }
  return bound;
}

/** `prop.string`, `prop["string"]`, `p.string` (aliased) or `event` → table key. */
function helperName(
  callee: Node,
  bound: Map<string, string>,
  shadowed: ReadonlySet<string>,
): string | undefined {
  const local = (n: Node): string | undefined =>
    shadowed.has(n.name as string) ? undefined : bound.get(n.name as string);
  if (callee.type === "Identifier") return local(callee);
  if (callee.type !== "MemberExpression") return undefined;
  const obj = callee.object as Node;
  const prop = callee.property as Node;
  if (obj.type !== "Identifier") return undefined;
  const root = local(obj);
  if (root === undefined) return undefined;
  if (!callee.computed && prop.type === "Identifier") return `${root}.${prop.name as string}`;
  if (callee.computed && isStringLiteral(prop)) return `${root}.${stringValue(prop)}`;
  return undefined;
}

function stringValue(n: Node): string {
  if (n.type === "Literal") return n.value as string;
  return ((n.quasis as Node[])[0].value as { cooked: string }).cooked;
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

  const program = parseAst(code) as unknown as Node;
  const inApi = API_DIR.test(path);
  const bound = helperBindings(program, inApi);

  // Removes description / emits / slots from an object literal, including
  // from object literals spread into it.
  const removed = new Set<Node>();
  const stripKeys = (obj: Node): void => {
    const props = obj.properties as Node[];
    props.forEach((p, i) => {
      if (p.type === "SpreadElement") {
        const arg = p.argument as Node;
        if (arg.type === "ObjectExpression") stripKeys(arg);
        return;
      }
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
  };

  walk(program, (n, shadowed) => {
    // Rule 1: drop description / emits / slots from defineComponent({...})
    if (n.type === "CallExpression" && (n.callee as Node).type === "Identifier" &&
        (n.callee as Node).name === "defineComponent") {
      const arg = (n.arguments as Node[])[0];
      if (arg?.type === "ObjectExpression") stripKeys(arg);
      return;
    }

    // Rule 2: blank the description argument of helper calls
    if (n.type === "CallExpression") {
      const name = helperName(n.callee as Node, bound, shadowed);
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

    // Rules 3 and 4 apply to the helpers' own modules only.
    if (!inApi) return;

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
  }, removed, new Set(bound.keys()));

  if (!s.hasChanged()) return null;
  return { code: s.toString(), map: s.generateMap({ hires: true, source: id }) };
}
