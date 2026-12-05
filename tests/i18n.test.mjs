/*
 * Vérifie que toutes les langues couvrent exactement les mêmes clés que le
 * français, et que les {paramètres} sont conservés partout.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const context = vm.createContext({});
const app = path.join(root, "app");

vm.runInContext(fs.readFileSync(path.join(app, "i18n.js"), "utf8"), context, { filename: "i18n.js" });

const langDir = path.join(app, "lang");
const files = fs.readdirSync(langDir).filter((f) => f.endsWith(".js")).sort();
for (const file of files) {
  vm.runInContext(fs.readFileSync(path.join(langDir, file), "utf8"), context, { filename: file });
}

const I = context.RaccourcisI18n;
const codes = I.LANGS.map((l) => l.code);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log("  ok   " + name);
  } catch (error) {
    console.error("  FAIL " + name);
    throw error;
  }
}

function placeholders(text) {
  return [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

console.log("Catalogue de langues");

test("toutes les langues annoncées sont chargées", () => {
  const missing = Array.from(codes).filter((c) => !I.has(c));
  assert.deepEqual(missing, [], "langues sans dictionnaire : " + missing.join(", "));
  assert.deepEqual(files.map((f) => f.replace(".js", "")).sort(), Array.from(codes).sort());
});

test("le français est la référence", () => {
  assert.ok(I.has("fr"));
});

const baseKeys = Array.from(I.keys("fr")).sort();

for (const code of codes.filter((c) => c !== "fr")) {
  test(code + " couvre les mêmes clés", () => {
    const keys = Array.from(I.keys(code)).sort();
    const missing = baseKeys.filter((k) => keys.indexOf(k) === -1);
    const extra = keys.filter((k) => baseKeys.indexOf(k) === -1);
    assert.deepEqual(missing, [], code + " : clés manquantes → " + missing.join(", "));
    assert.deepEqual(extra, [], code + " : clés en trop → " + extra.join(", "));
  });

  test(code + " conserve les paramètres {…}", () => {
    I.setLang("fr");
    const problems = [];
    for (const key of baseKeys) {
      const expected = placeholders(I.t.call(null, key)); // valeur de la langue courante
      if (!expected.length) continue;
      // On relit la valeur de la langue testée via une bascule temporaire.
      I.setLang(code);
      const actual = placeholders(I.t(key));
      if (actual.length !== expected.length || actual.join() !== expected.join()) {
        problems.push(key + " (" + actual.join(",") + " au lieu de " + expected.join(",") + ")");
      }
    }
    I.setLang("fr");
    assert.deepEqual(problems, [], code + " : paramètres perdus → " + problems.join("; "));
  });
}

console.log("Comportement");

test("le pluriel suit le nombre", () => {
  I.setLang("fr");
  assert.equal(I.t("list.count", { n: 1 }), "1 raccourci");
  assert.equal(I.t("list.count", { n: 4 }), "4 raccourcis");
});

test("une clé inconnue ne casse pas l'interface", () => {
  I.setLang("fr");
  assert.equal(I.t("cle.inexistante"), "cle.inexistante");
});

test("chaque valeur est non vide", () => {
  const empty = [];
  for (const code of codes) {
    I.setLang(code);
    for (const key of baseKeys) {
      if (!String(I.t(key)).trim()) empty.push(code + ":" + key);
    }
  }
  I.setLang("fr");
  assert.deepEqual(empty, [], "valeurs vides : " + empty.join(", "));
});

console.log("\n" + passed + " tests réussis.");
