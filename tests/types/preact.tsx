/** @jsxImportSource preact */
// Preact: the generated typings augment preact's JSX namespace.
import type {} from "@dufeut/waria/jsx";

export const tree = <w-tree multiselect value="a" />;
export const split = <w-split direction="vertical" min={10} />;

// @ts-expect-error "diagonal" is not a declared direction
export const bad = <w-split direction="diagonal" />;
