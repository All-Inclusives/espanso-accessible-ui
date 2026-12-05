/*
 * Construit un aperçu de l'écran d'import en simulant le dépôt d'un fichier
 * dans l'interface réelle. La page est générée dans app/ pour que les chemins
 * relatifs (polices, logo, scripts) restent valides, puis supprimée.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const app = path.join(root, "app");
const out = path.join(root, "exemples");
fs.mkdirSync(out, { recursive: true });

const sample = [
  "# fichier de démonstration (valeurs fictives)",
  "matches:",
  '  - trigger: ":secu"',
  '    replace: "2 85 07 75 123 456 78"',
  '  - trigger: ":courriel"',
  '    replace: "marie.dupont@example.org"',
  '  - trigger: ":adresse"',
  "    replace: |-",
  "      12 rue des Lilas",
  "      75011 Paris",
  '  - trigger: ":date"',
  '    replace: "{{mydate}}"',
  "    vars:",
  "      - name: mydate",
  "        type: date",
  "        params:",
  '          format: "%d/%m/%Y"',
  '  - regex: "\\\\d{5}"',
  '    replace: "code postal"',
  '  - trigger: ":courriel"',
  '    replace: "doublon@example.org"'
].join("\n");

const html = fs.readFileSync(path.join(app, "index.html"), "utf8");
const harness = `
<script>
window.addEventListener("load", function () {
  setTimeout(function () {
    var setup = document.getElementById("setupDialog");
    if (setup && setup.open) setup.close();
    var text = ${JSON.stringify(sample)};
    var input = document.getElementById("openFile");
    var dt = new DataTransfer();
    dt.items.add(new File([text], "base.yml", { type: "text/yaml" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change"));
  }, 900);
});
</script>
`;
const previewPath = path.join(app, "_apercu-import.html");
fs.writeFileSync(previewPath, html.replace("</body>", harness + "</body>"), "utf8");

const edge = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
].find((p) => fs.existsSync(p));

try {
  if (edge) {
    const shot = path.join(out, "apercu-import.png");
    const ud = path.join(process.env.TEMP || ".", "edge-import-" + Date.now());
    execFileSync(edge, [
      "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-breakpad",
      "--disable-crash-reporter", "--hide-scrollbars", "--window-size=1280,1000",
      "--virtual-time-budget=4000", "--user-data-dir=" + ud,
      "--screenshot=" + shot,
      "file:///" + previewPath.replace(/\\/g, "/")
    ], { stdio: "pipe" });
    console.log("Aperçu écrit : " + shot);
  } else {
    console.log("Edge introuvable : aperçu HTML seulement.");
  }
} finally {
  fs.unlinkSync(previewPath);
}
