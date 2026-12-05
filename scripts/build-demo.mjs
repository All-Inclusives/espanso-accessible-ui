import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "exemples");
fs.mkdirSync(out, { recursive: true });

const source = fs.readFileSync(path.join(root, "app", "core.js"), "utf8");
const context = vm.createContext({});
vm.runInContext(source, context, { filename: "core.js" });
const C = context.RaccourcisCore;

const snippets = [
  { id: "1", trigger: ":secu", label: "Numéro de sécurité sociale", category: "Administratif", sensitive: true,
    content: "2 85 07 75 123 456 78" },
  { id: "2", trigger: ":naissance", label: "Date de naissance", category: "Administratif", sensitive: true,
    content: "07/05/1985" },
  { id: "3", trigger: ":dossier", label: "Numéro de dossier", category: "Administratif", sensitive: false,
    content: "DOS-2026-00417" },
  { id: "4", trigger: ":adresse", label: "Adresse complète", category: "Coordonnées", sensitive: true,
    content: "12 rue des Lilas\n75011 Paris" },
  { id: "5", trigger: ":courriel", label: "Adresse électronique", category: "Coordonnées", sensitive: false,
    content: "marie.dupont@example.org" },
  { id: "6", trigger: ":tel", label: "Numéro de téléphone", category: "Coordonnées", sensitive: false,
    content: "06 12 34 56 78" },
  { id: "7", trigger: ":medecin", label: "Mon médecin traitant", category: "Santé", sensitive: false,
    content: "Dr Sophie Martin — 01 23 45 67 89" },
  { id: "8", trigger: ":bonjour", label: "Formule de politesse", category: "Travail", sensitive: false,
    content: "Bonjour,\nJe vous remercie pour votre message et je reviens vers vous rapidement.\nBien cordialement," }
];

const yaml = C.toEspansoYaml(snippets, { date: new Date(2026, 11, 5, 9, 12) });
fs.writeFileSync(path.join(out, "mes-raccourcis-demo.yml"), yaml, "utf8");

const html = C.buildPrintDocument(snippets, { name: "Marie Dupont", date: new Date(2026, 11, 5) });
fs.writeFileSync(path.join(out, "pense-bete-demo.html"), html, "utf8");

// Le rendu se fait depuis app/ pour que l'URL des polices reste valide.
const renderPath = path.join(root, "app", "_pense-bete-demo.html");
fs.writeFileSync(renderPath, html, "utf8");

const edge = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
].find((p) => fs.existsSync(p));

try {
  if (edge) {
    const fileUrl = "file:///" + renderPath.replace(/\\/g, "/");
    execFileSync(edge, [
      "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-breakpad",
      "--disable-crash-reporter", "--no-pdf-header-footer",
      "--virtual-time-budget=3000",
      `--print-to-pdf=${path.join(out, "pense-bete-demo.pdf")}`,
      fileUrl
    ], { stdio: "pipe" });
    execFileSync(edge, [
      "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-breakpad",
      "--disable-crash-reporter", "--hide-scrollbars", "--window-size=559,794",
      "--virtual-time-budget=3000",
      `--screenshot=${path.join(out, "pense-bete-demo.png")}`,
      fileUrl
    ], { stdio: "pipe" });
    console.log("PDF et PNG générés.");
  } else {
    console.log("Edge introuvable : HTML seulement.");
  }
} catch (error) {
  console.log("Rendu navigateur indisponible (" + (error.code || error.status) + ") : HTML seulement.");
} finally {
  fs.unlinkSync(renderPath);
}

console.log("Exemples écrits dans " + out);
