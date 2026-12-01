import { describe, it, expectTypeOf } from "vitest";
import { defineComponent, event } from "./index";
import type { DetailOf } from "./types";

// Type-only assertions: enforced by `tsc --noEmit` (@ts-expect-error lines).
// The schemas are built inside a never-called function so nothing touches the DOM.
function typeAssertions(): void {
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
      // @ts-expect-error wrong detail type
      ctx.emit("select", { value: 1 });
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
    expectTypeOf<DetailOf<{ description: string }>>().toEqualTypeOf<undefined>();
  });

  it("keeps the assertions function referenced", () => {
    expectTypeOf(typeAssertions).toBeFunction();
  });
});
