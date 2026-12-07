import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CATALOG_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "explorerMessages.json"
);

let cachedCatalog = null;

function loadCatalog() {
  cachedCatalog ||= JSON.parse(readFileSync(CATALOG_PATH, "utf8"));
  return cachedCatalog;
}

/**
 * Résout un message multilingue de l'orchestrateur depuis `explorerMessages.json`
 * avec interpolation sécurisée des variables `{key}`.
 */
export function getExplorerMessage(key, lang = "fr", vars = {}) {
  const catalog = loadCatalog();
  const entry = catalog[key];
  if (!entry) return "";
  const template = entry[lang] || entry.fr || "";
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ""));
}
