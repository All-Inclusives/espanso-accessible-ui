import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const root = path.resolve(import.meta.dirname, "..");
const context = vm.createContext({});
for (const file of ["core.js", "yaml.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "app", file), "utf8"), context, { filename: file });
}
const C = context.RaccourcisCore;
const Y = context.RaccourcisYaml;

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

// Reproduction fidèle de la forme d'un fichier espanso réel (valeurs fictives).
const REAL_SHAPE = `# espanso match file

# yaml-language-server: $schema=https://raw.githubusercontent.com/espanso/espanso/dev/schemas/match.schema.json

matches:
  # Simple text replacement
  - trigger: ":ward"
    replace: "motdepasse"
  - trigger: ":phone"
    replace: "06 12 34 56 78"                  
  - trigger: ":catch"
    replace: "Chercheur autodidacte en solutions d'accessibilité."
  # NOTE: espanso uses YAML to define matches

  # Print the current date
  - trigger: ":date"
    replace: "{{mydate}}"
    vars:
      - name: mydate
        type: date
        params:
          format: "%d/%m/%Y"

  # Print the output of a shell command
  - trigger: ":shell"
    replace: "{{output}}"
    vars:
      - name: output
        type: shell
        params:
          cmd: "echo 'Hello from your shell'"
`;

console.log("Lecture d'un vrai fichier espanso");

test("le fichier réel est lu sans erreur", () => {
  const parsed = Y.parseYaml(REAL_SHAPE);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.value.entries[0][0], "matches");
});

test("cinq entrées, dont deux avec variables", () => {
  const r = Y.importEspansoYaml(REAL_SHAPE).report;
  assert.equal(r.total, 5);
  assert.equal(r.ok, 3);
  assert.equal(r.attention, 2);
  assert.equal(r.ignored, 0);
});

test("les espaces de fin de ligne ne cassent pas la valeur", () => {
  const s = Y.importEspansoYaml(REAL_SHAPE).snippets;
  assert.equal(s.find((x) => x.trigger === ":phone").content, "06 12 34 56 78");
});

test("les apostrophes et accents sont conservés", () => {
  const s = Y.importEspansoYaml(REAL_SHAPE).snippets;
  assert.match(s.find((x) => x.trigger === ":catch").content, /d'accessibilité/);
});

test("les variables sont signalées, pas perdues", () => {
  const r = Y.importEspansoYaml(REAL_SHAPE);
  const date = r.report.items.find((i) => i.trigger === ":date");
  assert.equal(date.status, "attention");
  assert.match(date.reasons.map((x) => x.message).join(), /variables dynamiques/);
  assert.equal(r.snippets.find((x) => x.trigger === ":date").content, "{{mydate}}");
});

console.log("Constructions YAML");

test("bloc littéral |", () => {
  const y = Y.parseYaml('matches:\n  - trigger: ":a"\n    replace: |\n      ligne 1\n      ligne 2\n');
  assert.equal(y.ok, true);
  assert.equal(Y.toPlain(y.value).matches[0].replace, "ligne 1\nligne 2\n");
});

test("bloc |− supprime le saut final", () => {
  const y = Y.parseYaml('matches:\n  - trigger: ":a"\n    replace: |-\n      ligne 1\n      ligne 2\n');
  assert.equal(Y.toPlain(y.value).matches[0].replace, "ligne 1\nligne 2");
});

test("bloc replié >", () => {
  const y = Y.parseYaml('matches:\n  - trigger: ":a"\n    replace: >-\n      un deux\n      trois\n');
  assert.equal(Y.toPlain(y.value).matches[0].replace, "un deux trois");
});

test("guillemets doubles avec échappements", () => {
  const y = Y.parseYaml('matches:\n  - trigger: ":a"\n    replace: "l1\\nl2 \\"x\\" \\\\ \\u00e9"\n');
  assert.equal(Y.toPlain(y.value).matches[0].replace, 'l1\nl2 "x" \\ é');
});

test("guillemets simples avec '' ", () => {
  const y = Y.parseYaml("matches:\n  - trigger: ':a'\n    replace: 'c''est'\n");
  assert.equal(Y.toPlain(y.value).matches[0].replace, "c'est");
});

test("liste de déclencheurs en ligne", () => {
  const y = Y.parseYaml('matches:\n  - triggers: [":a", ":b"]\n    replace: "x"\n');
  const s = Y.importEspansoYaml('matches:\n  - triggers: [":a", ":b"]\n    replace: "x"\n').snippets;
  assert.equal(y.ok, true);
  assert.equal(s[0].trigger, ":a");
});

test("remplacement numérique", () => {
  const s = Y.importEspansoYaml('matches:\n  - trigger: ":n"\n    replace: 42\n').snippets;
  assert.equal(s[0].content, "42");
});

test("commentaire de catégorie repris", () => {
  const text = 'matches:\n  # ---- Santé ----\n  - trigger: ":medecin"\n    replace: "Dr X"\n';
  assert.equal(Y.importEspansoYaml(text).snippets[0].category, "Santé");
});

console.log("Ce qui n'est pas importable est dit");

test("expression régulière ignorée avec raison", () => {
  const r = Y.importEspansoYaml('matches:\n  - regex: "\\\\d{3}"\n    replace: "x"\n');
  assert.equal(r.report.ignored, 1);
  assert.match(r.report.items[0].reasons.map((x) => x.message).join(), /expression régulière/);
});

test("formulaire importé en texte fixe, signalé", () => {
  const r = Y.importEspansoYaml('matches:\n  - trigger: ":f"\n    form: "Bonjour [[nom]]"\n');
  assert.equal(r.report.attention, 1);
  assert.equal(r.snippets[0].content, "Bonjour [[nom]]");
});

test("html ignoré, pas deviné", () => {
  const r = Y.importEspansoYaml('matches:\n  - trigger: ":h"\n    html: "<b>x</b>"\n');
  assert.equal(r.report.ignored, 1);
});

test("doublon de code signalé", () => {
  const r = Y.importEspansoYaml('matches:\n  - trigger: ":a"\n    replace: "1"\n  - trigger: ":A"\n    replace: "2"\n');
  assert.equal(r.report.attention, 1);
  assert.match(r.report.items[1].reasons.map((x) => x.message).join(), /déjà présent/);
});

test("tabulation refusée avec numéro de ligne", () => {
  const r = Y.importEspansoYaml('matches:\n\t- trigger: ":a"\n');
  assert.equal(r.ok, false);
  assert.match(r.report.errors[0].message, /Ligne \d+ : .*tabulation/);
});

test("fichier sans « matches » refusé clairement", () => {
  const r = Y.importEspansoYaml('config: 1\n');
  assert.equal(r.ok, false);
  assert.match(r.report.errors[0].message, /Aucune clé « matches »/);
});

test("fichier de commentaires : refusé explicitement", () => {
  const r = Y.importEspansoYaml("# rien\n");
  assert.equal(r.ok, false);
  assert.match(r.report.errors[0].message, /Aucune clé « matches »/);
});

test("liste vide : zéro entrée, pas d'erreur", () => {
  const r = Y.importEspansoYaml("matches: []\n");
  assert.equal(r.ok, true);
  assert.equal(r.report.total, 0);
});

test("ancre non résolue : note, pas plantage", () => {
  const r = Y.importEspansoYaml('anchors:\n  - "&a"\nmatches:\n  - trigger: ":a"\n    replace: *a\n');
  assert.equal(r.ok, true);
  assert.ok(r.report.notes.length >= 1);
});

console.log("Aller-retour import → export → import");

test("le fichier produit se relit à l'identique", () => {
  const first = Y.importEspansoYaml(REAL_SHAPE).snippets;
  const exported = C.toEspansoYaml(first, { date: new Date(2026, 11, 5) });
  const second = Y.importEspansoYaml(exported).snippets;

  assert.equal(second.length, first.length);
  first.forEach((s, i) => {
    assert.equal(second[i].trigger, s.trigger);
    assert.equal(second[i].label, s.label);
    assert.equal(second[i].content, s.content);
  });
});

test("un texte multiligne survit à l'aller-retour", () => {
  const source = [{ id: "1", trigger: ":m", label: "Multi", category: "Travail", content: "a\n\nb\nc" }];
  const back = Y.importEspansoYaml(C.toEspansoYaml(source)).snippets;
  assert.equal(back[0].content, "a\n\nb\nc");
});

test("les catégories survivent à l'aller-retour", () => {
  const source = [{ id: "1", trigger: ":m", label: "Multi", category: "Santé", content: "x" }];
  const back = Y.importEspansoYaml(C.toEspansoYaml(source)).snippets;
  assert.equal(back[0].category, "Santé");
});

test("les caractères spéciaux survivent à l'aller-retour", () => {
  const tricky = 'a: b # c "d" \\ e\tfin';
  const source = [{ id: "1", trigger: ":t", label: "Piège", category: "Autre", content: tricky }];
  const back = Y.importEspansoYaml(C.toEspansoYaml(source)).snippets;
  assert.equal(back[0].content, tricky);
});

console.log("\n" + passed + " tests réussis.");
