/*
 * Vérifie qu'un fichier YAML espanso est lisible par l'application.
 * Usage : node scripts/check-import.mjs [chemin.yml]
 * Par défaut : %APPDATA%\espanso\match\base.yml
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, "app", "yaml.js"), "utf8"), context, { filename: "yaml.js" });
const Y = context.RaccourcisYaml;

const target = process.argv[2] || path.join(os.homedir(), "AppData", "Roaming", "espanso", "match", "base.yml");
if (!fs.existsSync(target)) {
  console.error("Fichier introuvable : " + target);
  process.exit(2);
}

const text = fs.readFileSync(target, "utf8");
console.log("Fichier   : " + target);
console.log("Taille    : " + text.length + " caractères, " + text.split(/\r?\n/).length + " lignes\n");

const parsed = Y.parseYaml(text);
if (!parsed.ok) {
  console.log("ÉCHEC DE LECTURE — ligne " + parsed.error.line + " : " + parsed.error.message);
  process.exit(1);
}
console.log("Lecture YAML : OK");

const result = Y.importEspansoYaml(text, { category: "Autre" });
const r = result.report;

console.log("Racine      : " + parsed.value.entries.map((e) => e[0]).join(", "));
console.log(
  "Résultat    : " + r.total + " entrées — " +
  r.ok + " importables, " + r.attention + " à vérifier, " + r.ignored + " ignorées"
);
if (r.errors.length) {
  console.log("\nERREURS");
  r.errors.forEach((e) => console.log("  ! " + (e.message || e)));
}
if (r.notes.length) {
  console.log("\nREMARQUES");
  r.notes.forEach((e) => console.log("  - " + (e.message || e)));
}

console.log("\nDÉTAIL");
const pad = (s, n) => (s + " ".repeat(n)).slice(0, n);
console.log("  " + pad("LIGNE", 6) + pad("ÉTAT", 10) + pad("CODE", 16) + "LIBELLÉ");
r.items.forEach((it) => {
  const flags = it.reasons.length ? "  ← " + it.reasons.map((x) => x.message || x).join(" ; ") : "";
  console.log("  " + pad(String(it.line || "?"), 6) + pad(it.status, 10) + pad(it.trigger, 16) + it.label + flags);
});

const dupes = {};
result.snippets.forEach((s) => {
  const k = s.trigger.toLowerCase();
  dupes[k] = (dupes[k] || 0) + 1;
});
const collisions = Object.keys(dupes).filter((k) => dupes[k] > 1);
if (collisions.length) console.log("\nDOUBLONS : " + collisions.join(", "));

console.log("\n" + JSON.stringify(result.snippets.map((s) => ({ code: s.trigger, nom: s.label, protégé: s.sensitive })), null, 2));
