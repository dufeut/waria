// Mounts one example from the published agent skill by tag name:
// /tests/fixtures/skill.html?c=w-tabs
// Agents copy these examples into users' sites, so they must work as written.
import { App } from "../../src/index";
import { skillSnippets } from "../../src/manifest/skill";

declare global {
  interface Window {
    __ready: boolean;
  }
}

const tag = new URLSearchParams(location.search).get("c") ?? "";
const html = skillSnippets()[tag];
if (!html) throw new Error(`No skill example for "${tag}"`);

document.getElementById("root")!.innerHTML = html;
App.start({ hash: true });
await customElements.whenDefined("w-slot");
window.__ready = true;
