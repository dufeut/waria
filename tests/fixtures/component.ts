// Mounts one component example from src/_examples/components by name:
// /tests/fixtures/component.html?c=tabs
// The examples double as demos, so tests and demos cannot drift apart.
import { App } from "../../src/index";

declare global {
  interface Window {
    __ready: boolean;
  }
}

const examples = import.meta.glob<string>("../../src/_examples/components/*.html", {
  query: "?raw",
  import: "default",
});

const name = new URLSearchParams(location.search).get("c") ?? "";
const load = examples[`../../src/_examples/components/${name}.html`];
if (!load) throw new Error(`No example named "${name}"`);

const tpl = document.createElement("template");
tpl.innerHTML = await load();
// Unwrap the demo's <w-view> so no router is involved.
const view = tpl.content.querySelector("w-view");
document.getElementById("root")!.append(...(view ? view.childNodes : tpl.content.childNodes));

App.start({ hash: true });
await customElements.whenDefined("w-slot");
window.__ready = true;
