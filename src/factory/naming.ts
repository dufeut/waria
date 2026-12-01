/**
 * Naming helpers shared by the factory and manifest tooling
 */

/**
 * Convert camelCase to kebab-case
 */
export function toKebabCase(str: string): string {
  return str.replace(/([A-Z])/g, "-$1").toLowerCase();
}

/**
 * Convert a custom element tag to PascalCase ("w-context-menu" -> "WContextMenu")
 */
export function toPascalCase(tag: string): string {
  return tag
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}
