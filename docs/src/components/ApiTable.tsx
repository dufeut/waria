import type { ReactNode } from "react";
import manifest from "@site/../custom-elements.json";

type Described = { name: string; description?: string };
type Attribute = Described & { type?: { text: string }; default?: string };
type Event = Described & { type?: { text: string } };
type Declaration = {
  tagName?: string;
  attributes?: Attribute[];
  events?: Event[];
  slots?: Described[];
};

const declarations: Declaration[] = (
  manifest as { modules: { declarations?: Declaration[] }[] }
).modules.flatMap((m) => m.declarations ?? []);

const Dash = () => <>—</>;
const code = (text?: string): ReactNode =>
  text === undefined || text === null ? <Dash /> : <code>{text}</code>;

/** `CustomEvent<{ value: string }>` -> `{ value: string }`; none -> undefined. */
const detail = (text?: string) => {
  const match = text?.match(/^CustomEvent<(.*)>$/s);
  const inner = match?.[1].trim();
  return inner && inner !== "null" && inner !== "void" ? inner : undefined;
};

const Table = ({
  head,
  rows,
}: {
  head: string[];
  rows: ReactNode[][];
}) => (
  <table>
    <thead>
      <tr>
        {head.map((h) => (
          <th key={h}>{h}</th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map((cells, i) => (
        <tr key={i}>
          {cells.map((cell, j) => (
            <td key={j}>{cell}</td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);

export default function ApiTable({
  tag,
  kind,
}: {
  tag: string;
  kind: "props" | "events" | "slots";
}) {
  const decl = declarations.find((d) => d.tagName === tag);
  if (!decl) throw new Error(`ApiTable: no declaration for <${tag}>`);

  const text = (value?: string) => value || <Dash />;

  if (kind === "props") {
    const items = decl.attributes ?? [];
    if (!items.length) return null;
    return (
      <Table
        head={["Prop", "Type", "Default", "Description"]}
        rows={items.map((a) => [
          <code>{a.name}</code>,
          code(a.type?.text),
          code(a.default),
          text(a.description),
        ])}
      />
    );
  }
  if (kind === "events") {
    const items = decl.events ?? [];
    if (!items.length) return null;
    return (
      <Table
        head={["Event", "Detail", "Description"]}
        rows={items.map((e) => [
          <code>{e.name}</code>,
          code(detail(e.type?.text)),
          text(e.description),
        ])}
      />
    );
  }
  const items = decl.slots ?? [];
  if (!items.length) return null;
  return (
    <Table
      head={["Slot", "Description"]}
      rows={items.map((s) => [<code>{s.name}</code>, text(s.description)])}
    />
  );
}
