import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "app", "core.js"), "utf8");
const context = vm.createContext({});
vm.runInContext(source, context, { filename: "core.js" });
const C = context.RaccourcisCore;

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

const base = { id: "1", trigger: ":secu", label: "Numéro de sécurité sociale", category: "Administratif", content: "2 85 07 75 123 456 78" };

console.log("YAML espanso");

test("un raccourci simple produit un match lisible", () => {
  const yaml = C.toEspansoYaml([base], { date: new Date(2026, 11, 5, 12, 30) });
  assert.match(yaml, /^matches:$/m);
  assert.match(yaml, /^ {2}- trigger: ":secu"$/m);
  assert.match(yaml, /^ {4}label: "Numéro de sécurité sociale"$/m);
  assert.match(yaml, /^ {4}replace: "2 85 07 75 123 456 78"$/m);
  assert.match(yaml, /Date : 05\/12\/2026 12:30/);
});

test("les données protégées forcent le presse-papier", () => {
  const yaml = C.toEspansoYaml([{ ...base, sensitive: true }]);
  assert.match(yaml, /^ {4}force_clipboard: true$/m);
});

test("un texte multiligne passe en bloc littéral", () => {
  const yaml = C.toEspansoYaml([{ ...base, content: "ligne 1\nligne 2" }]);
  assert.match(yaml, /^ {4}replace: \|-$/m);
  assert.match(yaml, /^ {6}ligne 1$/m);
  assert.match(yaml, /^ {6}ligne 2$/m);
});

test("un texte commençant par une espace reste entre guillemets", () => {
  const yaml = C.toEspansoYaml([{ ...base, content: "  indenté\nsuite" }]);
  assert.match(yaml, /replace: " {2}indenté\\nsuite"/);
  assert.doesNotMatch(yaml, /replace: \|/);
});

test("les caractères dangereux sont échappés", () => {
  const yaml = C.toEspansoYaml([{ ...base, content: 'a: b # c "d" \\ e' }]);
  assert.match(yaml, /replace: "a: b # c \\"d\\" \\\\ e"/);
});

test("une liste vide reste valide", () => {
  assert.match(C.toEspansoYaml([]), /^matches: \[\]$/m);
});

test("les catégories séparent les blocs", () => {
  const yaml = C.toEspansoYaml([
    base,
    { ...base, id: "2", trigger: ":mail", label: "Courriel", category: "Coordonnées", content: "a@b.fr" }
  ]);
  assert.match(yaml, /# ---- Administratif ----/);
  assert.match(yaml, /# ---- Coordonnées ----/);
  assert.equal((yaml.match(/^ {2}- trigger:/gm) || []).length, 2);
});

console.log("Validation des codes");

test("un code avec espace est refusé", () => {
  assert.equal(C.validateTrigger("mon code", []).ok, false);
});

test("un code existant est refusé, même avec une autre casse", () => {
  const r = C.validateTrigger(":SECU", [base], "autre");
  assert.equal(r.ok, false);
  assert.match(r.message, /déjà utilisé/);
});

test("son propre code reste accepté à la modification", () => {
  assert.equal(C.validateTrigger(":secu", [base], base.id).ok, true);
});

test("un code nu trop court est refusé, un code signé court est accepté", () => {
  assert.equal(C.validateTrigger("ab", []).ok, false);
  assert.equal(C.validateTrigger(";ab", []).ok, true);
});

test("le formulaire signale les trois champs obligatoires", () => {
  const problems = C.validateSnippet({ id: "x", label: "", trigger: "", content: "" }, []);
  const fields = Array.from(problems.map((p) => p.field)).sort();
  assert.deepEqual(fields, ["content", "label", "trigger"]);
  assert.ok(problems.every((p) => typeof p.code === "string" && p.code.indexOf("err.") === 0));
});

test("le message d'erreur reste disponible en français", () => {
  const r = C.validateTrigger("ab", []);
  assert.equal(r.code, "trigger.prefix");
  assert.match(r.message, /se déclencher tout seul/);
});

console.log("Pense-bête imprimable");

test("le document contient code et description", () => {
  const doc = C.buildPrintDocument([base], { name: "Marie", date: new Date(2026, 11, 5) });
  assert.match(doc, /<code>:secu<\/code>/);
  assert.match(doc, /Numéro de sécurité sociale/);
  assert.match(doc, /Marie/);
});

test("le contenu d'une donnée protégée n'est jamais imprimé", () => {
  const doc = C.buildPrintDocument([{ ...base, sensitive: true }], {});
  assert.doesNotMatch(doc, /2 85 07 75/);
  assert.match(doc, /donnée protégée/);
});

test("le HTML saisi ne peut pas s'échapper", () => {
  const doc = C.buildPrintDocument([{ ...base, label: "<script>alert(1)</script>" }], {});
  assert.doesNotMatch(doc, /<script>alert/);
  assert.match(doc, /&lt;script&gt;/);
});

test("les raccourcis sont groupés par catégorie", () => {
  const doc = C.buildPrintDocument(
    [base, { ...base, id: "2", trigger: ":mail", label: "Courriel", category: "Coordonnées", content: "x" }],
    {}
  );
  const admin = doc.indexOf("Administratif");
  const coord = doc.indexOf("Coordonnées");
  assert.ok(admin > -1 && coord > -1);
  const firstRow = doc.indexOf('<td class="code">');
  const secuRow = doc.indexOf("<code>:secu</code>");
  assert.ok(firstRow < secuRow);
});

test("la feuille est en A5 par défaut", () => {
  const doc = C.buildPrintDocument([base], {});
  assert.match(doc, /@page \{ size: A5 portrait/);
});

test("le format A4 reste disponible", () => {
  const doc = C.buildPrintDocument([base], { paper: "a4" });
  assert.match(doc, /@page \{ size: A4 portrait/);
});

test("le logo figure sur la feuille", () => {
  const doc = C.buildPrintDocument([base], {});
  assert.match(doc, /<img class="logo" src="assets\/logo\.svg"/);
});

console.log("\n" + passed + " tests réussis.");
