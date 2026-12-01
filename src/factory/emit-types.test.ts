import { describe, it, expectTypeOf } from "vitest";
import { defineComponent, event } from "./index";
import type { ComponentContext, DetailOf } from "./types";

function plainHelper(ctx: ComponentContext): void {
  ctx.emit("anything", 1);
}

function genericHelper<T extends HTMLElement>(ctx: ComponentContext<T>): T {
  return ctx.element;
}

// Type-only assertions: enforced by `tsc --noEmit` (@ts-expect-error lines).
// Exported and never called, so nothing touches the DOM at runtime.
export function typeAssertions(): void {
  defineComponent({
    tag: "w-emit-typed",
    emits: {
      select: event("x", { value: "string" }),
      close: event("closed"),
    },
    setup(ctx) {
      ctx.emit("select", { value: "a" });
      ctx.emit("close");
      // @ts-expect-error undeclared event
      ctx.emit("change", { value: "a" });
      expectTypeOf(ctx.emit<"select">).parameter(1).toEqualTypeOf<{ value: string } | undefined>();
      // @ts-expect-error wrong detail type
      ctx.emit("select", { value: 1 });

      // A typed context stays usable by helpers written against the default.
      plainHelper(ctx);
      genericHelper(ctx);
    },
  });

  defineComponent({
    tag: "w-emit-untyped",
    setup(ctx) {
      ctx.emit("anything", 1);
    },
  });
}

describe("typed emit", () => {
  it("maps detail shapes to TypeScript types", () => {
    expectTypeOf<DetailOf<{ description: string; detail: { value: "string" } }>>().toEqualTypeOf<{ value: string }>();
    expectTypeOf<DetailOf<{ description: string; detail: { v: "string[]" } }>>().toEqualTypeOf<{ v: string[] }>();
    expectTypeOf<DetailOf<{ description: string; detail: { el: "HTMLElement" } }>>().toEqualTypeOf<{ el: HTMLElement }>();
    expectTypeOf<DetailOf<{ description: string; detail: { item: "string | null" } }>>().toEqualTypeOf<{ item: string | null }>();
    expectTypeOf<DetailOf<{ description: string; detail: { row: "HTMLElement | null" } }>>().toEqualTypeOf<{ row: HTMLElement | null }>();
    expectTypeOf<DetailOf<{ description: string; detail: { sizes: "Record<string, string>" } }>>().toEqualTypeOf<{ sizes: Record<string, string> }>();
    expectTypeOf<DetailOf<{ description: string }>>().toEqualTypeOf<undefined>();
  });
});
