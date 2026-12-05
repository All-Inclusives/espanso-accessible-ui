/*
 * Mes raccourcis — cœur métier partagé
 * All-Inclusive — 2026
 *
 * Ce fichier ne touche à rien : il transforme une liste de raccourcis en
 * fichier YAML pour espanso, et en document imprimable. Il est chargé par
 * l'interface (app/index.html) et testé par tests/core.test.mjs.
 */
(function (root) {
  "use strict";

  var CATEGORIES = ["Administratif", "Santé", "Coordonnées", "Travail", "Autre"];
  var MAX_TRIGGER = 16;

  /* ------------------------------------------------------------------ */
  /* Validation                                                          */
  /* ------------------------------------------------------------------ */

  // Un objet Date venu d'une autre "realm" (iframe, test, vm) n'est pas
  // reconnu par instanceof : on teste la forme, pas la classe.
  function asDate(value) {
    return value && typeof value.getTime === "function" && !isNaN(value.getTime()) ? value : new Date();
  }

  function normalizeContent(s) {
    return String(s == null ? "" : s).replace(/[ \t]+(\r?\n)/g, "$1").replace(/[\s\uFEFF]+$/, "");
  }

  function cleanTrigger(t) {
    return String(t == null ? "" : t).trim();
  }

  /**
   * Vérifie un déclencheur. Retourne {ok, code, params, message}.
   * « message » reste en français : il sert aux tests et à la ligne de commande.
   * L'interface utilise « code » pour traduire.
   */
  function validateTrigger(trigger, others, selfId) {
    var t = cleanTrigger(trigger);
    if (t === "") return { ok: false, code: "trigger.empty", message: "Écrivez le code à taper (par exemple :secu)." };
    if (/\s/.test(t)) return { ok: false, code: "trigger.space", message: "Le code ne peut pas contenir d'espace." };
    if (t.length > MAX_TRIGGER)
      return { ok: false, code: "trigger.long", message: "Le code est trop long (" + MAX_TRIGGER + " caractères maximum)." };
    if (t.indexOf("{{") !== -1)
      return { ok: false, code: "trigger.placeholder", message: "Le code ne peut pas contenir {{ }}." };

    var bare = t.replace(/^[:;,.]/, "");
    if (bare.length < 2)
      return { ok: false, code: "trigger.short", message: "Le code est trop court : ajoutez au moins 2 lettres après le signe." };

    var list = others || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === selfId) continue;
      if (cleanTrigger(list[i].trigger).toLowerCase() === t.toLowerCase())
        return {
          ok: false,
          code: "trigger.duplicate",
          params: { label: list[i].label },
          message: "Ce code est déjà utilisé par « " + list[i].label + " »."
        };
    }

    if (t.length <= 3 && !/^[:;,.]/.test(t))
      return {
        ok: false,
        code: "trigger.prefix",
        message: "Un code aussi court risque de se déclencher tout seul : ajoutez un signe devant (par exemple ;secu)."
      };

    return { ok: true, code: "", message: "" };
  }

  /**
   * Liste des problèmes du formulaire, dans l'ordre : [{field, code, params}].
   * L'interface s'en sert pour traduire et placer les messages.
   */
  function validateSnippet(s, others) {
    var problems = [];
    if (!String(s.label || "").trim()) problems.push({ field: "label", code: "err.label" });
    var tv = validateTrigger(s.trigger, others, s.id);
    if (!tv.ok) problems.push({ field: "trigger", code: "err." + tv.code, params: tv.params });
    if (!normalizeContent(s.content)) problems.push({ field: "content", code: "err.content" });
    return problems;
  }

  /* ------------------------------------------------------------------ */
  /* Écriture YAML                                                       */
  /* ------------------------------------------------------------------ */

  function q(value) {
    // JSON.stringify produit exactement la syntaxe des chaînes YAML entre
    // guillemets doubles (\n, \", \\, \uXXXX) : c'est sûr et lisible.
    return JSON.stringify(String(value));
  }

  function isBlockSafe(text) {
    var lines = text.split("\n");
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (/^\s/.test(l)) return false; // indentation ambiguë
      if (/\t/.test(l)) return false;
      if (/[ ]+$/.test(l)) return false;
      if (i === 0 && l === "") return false;
    }
    return true;
  }

  /**
   * Écrit un scalaire YAML : une ligne simple quand c'est possible,
   * un bloc littéral pour les textes de plusieurs lignes.
   */
  function yamlScalar(name, value, indent) {
    var pad = new Array(indent + 1).join(" ");
    var text = String(value == null ? "" : value);
    if (text.indexOf("\n") === -1) return [pad + name + ": " + q(text)];
    if (isBlockSafe(text)) {
      var out = [pad + name + ": |-"];
      var lines = text.split("\n");
      for (var i = 0; i < lines.length; i++) out.push(pad + "  " + lines[i]);
      return out;
    }
    return [pad + name + ": " + q(text)];
  }

  function formatTemplate(template, params) {
    if (!params) return template;
    return String(template).replace(/\{(\w+)\}/g, function (whole, key) {
      return params[key] === undefined || params[key] === null ? whole : String(params[key]);
    });
  }

  // Traduction facultative : sans fonction fournie, on garde le français.
  function say(opts, key, fallback, params) {
    if (opts && typeof opts.t === "function") {
      var value = opts.t(key, params);
      if (value && value !== key) return value;
    }
    return formatTemplate(fallback, params);
  }

  /**
   * Construit le fichier de matches espanso.
   * @param {Array} snippets
   * @param {{date?:Date, t?:Function}} opts
   */
  function toEspansoYaml(snippets, opts) {
    opts = opts || {};
    var date = asDate(opts.date);
    var lines = [];

    lines.push("# " + say(opts, "yaml.h1", "Raccourcis espanso — générés par « Mes raccourcis » (All-Inclusive)"));
    lines.push("# " + say(opts, "yaml.date", "Date") + " : " + formatDate(date) + " " + formatTime(date));
    lines.push("#");
    lines.push("# " + say(opts, "yaml.h2", "Comment l'utiliser :"));
    lines.push("#   1. " + say(opts, "yaml.step1", "Enregistrez ce fichier dans le dossier « match » d'espanso :"));
    lines.push("#      (Windows : %APPDATA%\\espanso\\match)");
    lines.push("#   2. " + say(opts, "yaml.step2", "espanso recharge le fichier automatiquement."));
    lines.push("#");
    lines.push("# " + say(opts, "yaml.privacy1", "Ce fichier contient peut-être des données personnelles :"));
    lines.push("# " + say(opts, "yaml.privacy2", "ne le partagez pas et ne le mettez pas dans un dossier synchronisé."));
    lines.push("");

    if (!snippets || snippets.length === 0) {
      lines.push("matches: []");
      return lines.join("\n") + "\n";
    }

    lines.push("matches:");
    var current = null;
    for (var i = 0; i < snippets.length; i++) {
      var s = snippets[i];
      if (s.category && s.category !== current) {
        current = s.category;
        lines.push("");
        lines.push("  # ---- " + current + " ----");
      }
      var trig = cleanTrigger(s.trigger);
      lines.push("  - trigger: " + q(trig));
      lines.push("    label: " + q(s.label));
      var body = normalizeContent(s.content);
      Array.prototype.push.apply(lines, yamlScalar("replace", body, 4));
      if (s.sensitive) lines.push("    force_clipboard: true");
    }
    return lines.join("\n") + "\n";
  }

  /* ------------------------------------------------------------------ */
  /* Pense-bête imprimable                                              */
  /* ------------------------------------------------------------------ */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(d) {
    var dd = String(d.getDate()).padStart(2, "0");
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    return dd + "/" + mm + "/" + d.getFullYear();
  }

  function formatTime(d) {
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function sortByCategory(snippets) {
    var order = CATEGORIES.slice();
    return snippets.slice().sort(function (a, b) {
      var ia = order.indexOf(a.category), ib = order.indexOf(b.category);
      if (ia === -1) ia = order.length;
      if (ib === -1) ib = order.length;
      if (ia !== ib) return ia - ib;
      return String(a.label).localeCompare(String(b.label), "fr");
    });
  }

  var FONT_FACES = [
    '@font-face{font-family:"Source Sans 3";src:url("fonts/SourceSans3-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap;}',
    '@font-face{font-family:"Source Sans 3";src:url("fonts/SourceSans3-Bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap;}'
  ].join("\n");

  /**
   * Feuille de style d'impression. A5 par défaut : une feuille de poche qui
   * tient sur un bureau, recto-verso. A4 en option pour les grands caractères.
   */
  function printCss(paper) {
    var a5 = paper !== "a4";
    var m = a5
      ? { page: "A5", margin: "9mm 9mm 10mm 9mm", width: "130mm", body: "9.5pt", h1: "18pt",
          code: "12pt", what: "9.5pt", pad: "2.4mm 2mm", logo: "13mm", th: "7.5pt", foot: "7pt" }
      : { page: "A4", margin: "14mm 14mm 16mm 14mm", width: "182mm", body: "11pt", h1: "26pt",
          code: "15pt", what: "11.5pt", pad: "3mm 3mm", logo: "16mm", th: "9.5pt", foot: "8.5pt" };

    return [
      FONT_FACES,
      "@page { size: " + m.page + " portrait; margin: " + m.margin + "; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; background: #fff; color: #111; }",
      "body { font-family: 'Source Sans 3', 'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; font-size: " + m.body + "; line-height: 1.35; }",
      ".sheet { width: " + m.width + "; margin: 0 auto; }",
      "header { display: flex; align-items: center; gap: 3mm; border-bottom: 2.5px solid #ed7203; padding-bottom: 2mm; margin-bottom: 3mm; }",
      ".logo { width: " + m.logo + "; height: " + m.logo + "; flex: none; }",
      "h1 { font-size: " + m.h1 + "; margin: 0; line-height: 1.05; letter-spacing: -0.01em; }",
      ".sub { font-size: 8.5pt; margin: 0.6mm 0 0; }",
      ".how { border: 1pt solid #111; padding: 2mm 3mm; margin: 0 0 3mm 0; }",
      ".how h2 { font-size: 9pt; margin: 0 0 1.2mm 0; text-transform: uppercase; letter-spacing: 0.06em; }",
      ".how ol { margin: 0; padding-left: 5mm; font-size: 8.5pt; }",
      ".how li { margin: 0.5mm 0; }",
      "table { width: 100%; border-collapse: collapse; }",
      "caption { text-align: left; font-size: 10pt; font-weight: 700; padding: 0 0 1.5mm 0; }",
      "th, td { text-align: left; vertical-align: top; padding: " + m.pad + "; border-bottom: 0.5pt solid #999; }",
      "thead th { font-size: " + m.th + "; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1.1pt solid #111; }",
      "td.cat { font-size: " + m.th + "; width: 17mm; color: #333; }",
      "td.code { width: 25mm; }",
      "code { font-family: Consolas, 'Courier New', monospace; font-size: " + m.code + "; font-weight: 700; white-space: nowrap; }",
      "td.what { font-size: " + m.what + "; }",
      ".mask { font-size: 8pt; font-style: italic; }",
      "tr { page-break-inside: avoid; }",
      "footer { margin-top: 3mm; border-top: 0.6pt solid #111; padding-top: 1.5mm; font-size: " + m.foot + "; display: flex; justify-content: space-between; gap: 4mm; }",
      ".note { font-size: 7.5pt; margin-top: 2mm; }",
      "@media screen { body { background: #e9e9e9; padding: 8mm 0; } .sheet { background: #fff; padding: 9mm; box-shadow: 0 2px 12px rgba(0,0,0,.25); } }"
    ].join("\n");
  }

  /**
   * Document HTML autonome, prêt à imprimer.
   * @param {Array} snippets
   * @param {{name?:string, date?:Date, t?:Function}} opts
   */
  function buildPrintDocument(snippets, opts) {
    opts = opts || {};
    var date = asDate(opts.date);
    var rows = sortByCategory(snippets || []);
    var tr = function (key, fallback, params) { return say(opts, key, fallback, params); };
    var example = rows.length ? cleanTrigger(rows[0].trigger) : ":secu";

    var body = [];
    body.push('<div class="sheet">');
    body.push('<header>');
    body.push('<img class="logo" src="assets/logo.svg" alt="" onerror="this.style.display=\'none\'">');
    body.push('<div class="head-text">');
    body.push("<h1>" + esc(tr("print.title", "Mes raccourcis")) + "</h1>");
    body.push(
      '<p class="sub">' +
        (opts.name
          ? esc(tr("print.sub", "{name} — à garder près de l’ordinateur. Fait le {date}.", { name: opts.name, date: formatDate(date) }))
          : esc(tr("print.subNoName", "À garder près de l’ordinateur. Fait le {date}.", { date: formatDate(date) }))) +
        "</p>"
    );
    body.push("</div>");
    body.push("</header>");

    body.push('<section class="how">');
    body.push("<h2>" + esc(tr("print.how", "Comment s’en servir")) + "</h2>");
    body.push("<ol>");
    body.push("<li>" + esc(tr("print.step1", "Cliquez dans la case où vous devez écrire.")) + "</li>");
    body.push("<li>" + esc(tr("print.step2", "Tapez le code de la première colonne (par exemple {example}).", { example: example })) + "</li>");
    body.push("<li>" + esc(tr("print.step3", "Le texte s’écrit tout seul. Vous pouvez continuer votre phrase.")) + "</li>");
    body.push("</ol>");
    body.push("</section>");

    if (rows.length === 0) {
      body.push("<p>" + esc(tr("list.empty.title", "Aucun raccourci pour le moment.")) + "</p>");
    } else {
      body.push("<table>");
      body.push("<caption>" + esc(tr("print.caption", "Les codes à taper")) + "</caption>");
      body.push(
        "<thead><tr><th scope=\"col\">" + esc(tr("print.cat", "Catégorie")) +
        "</th><th scope=\"col\">" + esc(tr("print.code", "Code à taper")) +
        "</th><th scope=\"col\">" + esc(tr("print.what", "Ce qui s’écrit")) + "</th></tr></thead>"
      );
      body.push("<tbody>");
      var lastCat = null;
      var spanLeft = 0;
      for (var i = 0; i < rows.length; i++) {
        var s = rows[i];
        var isNew = s.category !== lastCat || spanLeft === 0;
        if (isNew) {
          lastCat = s.category;
          spanLeft = 1;
          for (var j = i + 1; j < rows.length && rows[j].category === lastCat; j++) spanLeft++;
        }
        body.push("<tr>");
        if (isNew) body.push('<td class="cat" rowspan="' + spanLeft + '">' + esc(s.category || "") + "</td>");
        body.push('<td class="code"><code>' + esc(cleanTrigger(s.trigger)) + "</code></td>");
        body.push(
          '<td class="what">' +
            esc(s.label) +
            (s.sensitive ? ' <span class="mask">' + esc(tr("print.masked", "(donnée protégée, non imprimée)")) + "</span>" : "") +
            "</td>"
        );
        body.push("</tr>");
        spanLeft--;
      }
      body.push("</tbody>");
      body.push("</table>");
    }

    body.push("<p class=\"note\">" + esc(tr("print.note",
      "Ce feuillet ne contient aucun texte confidentiel : seuls les codes et leur description sont imprimés.")) + "</p>");
    body.push("<footer>");
    body.push("<span>" + esc(tr("print.footer1", "Mes raccourcis — All-Inclusive")) + "</span>");
    body.push("<span>" + esc(tr("print.footer2", "Fait avec espanso (espanso.org)")) + "</span>");
    body.push("</footer>");
    body.push("</div>");

    return (
      '<!doctype html><html lang="' + (opts.lang || "fr") + '"><head><meta charset="utf-8">' +
      "<title>" + esc(tr("print.title", "Mes raccourcis")) + " — " + esc(tr("print.caption", "pense-bête")) + "</title>" +
      "<style>" +
      printCss(opts.paper) +
      "</style></head><body>" +
      body.join("") +
      "</body></html>"
    );
  }

  function snippetCountLabel(n) {
    return n === 0 ? "aucun" : n === 1 ? "1 raccourci" : n + " raccourcis";
  }

  root.RaccourcisCore = {
    CATEGORIES: CATEGORIES,
    MAX_TRIGGER: MAX_TRIGGER,
    normalizeContent: normalizeContent,
    cleanTrigger: cleanTrigger,
    validateTrigger: validateTrigger,
    validateSnippet: validateSnippet,
    toEspansoYaml: toEspansoYaml,
    buildPrintDocument: buildPrintDocument,
    sortByCategory: sortByCategory,
    formatDate: formatDate,
    snippetCountLabel: snippetCountLabel
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
