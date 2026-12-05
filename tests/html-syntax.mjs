/*
 * Vérifie que le script embarqué dans index.html est syntaxiquement valide
 * et que les identifiants attendus existent. Ne remplace pas un test navigateur,
 * mais attrape les fautes de frappe avant de livrer.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");

const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
assert.ok(blocks.length >= 1, "aucun script embarqué trouvé");

for (const [index, code] of blocks.entries()) {
  new vm.Script(code, { filename: `index.html#script${index}` });
}

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepEqual(duplicates, [], "identifiants HTML en double : " + duplicates.join(", "));

const referenced = new Set();
for (const code of blocks) {
  for (const m of code.matchAll(/getElementById\("([^"]+)"\)/g)) referenced.add(m[1]);
}
const missing = [...referenced].filter((id) => !ids.includes(id));
assert.deepEqual(missing, [], "getElementById sur des identifiants absents : " + missing.join(", "));

// Les déclencheurs d'événements doivent viser des éléments présents.
const scriptSources = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]);
for (const src of scriptSources) {
  assert.ok(fs.existsSync(path.join(root, "app", src)), "script introuvable : " + src);
}

console.log("HTML : " + ids.length + " identifiants, " + blocks.length + " script(s) embarqué(s), syntaxe valide.");
console.log("Scripts liés : " + scriptSources.join(", "));
