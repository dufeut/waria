// React 19: the generated typings augment React.JSX.IntrinsicElements.
import type {} from "@dufeut/waria/jsx";

export const tree = <w-tree multiselect value="a" />;
export const split = <w-split direction="vertical" min={10} />;
export const onResize = (
  <w-split onresize={(e) => console.log(e.detail.sizes)} />
);

// @ts-expect-error "diagonal" is not a declared direction
export const bad = <w-split direction="diagonal" />;
