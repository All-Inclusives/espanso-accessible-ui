/*
 * Lecteur YAML minimaliste, sans dépendance — spécialisé fichiers espanso.
 * All-Inclusive — 2026
 *
 * Il ne prétend pas lire tout YAML : il lit ce qu'espanso écrit dans un
 * fichier de matches, et il signale explicitement le reste plutôt que de
 * produire un résultat faux.
 */
(function (root) {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Modèle de nœuds                                                     */
  /* ------------------------------------------------------------------ */

  function map(entries, line) { return { type: "map", entries: entries, line: line }; }
  function seq(items, line) { return { type: "seq", items: items, line: line }; }
  function scalar(value) { return { type: "scalar", value: value }; }

  function mapGet(node, key) {
    if (!node || node.type !== "map") return undefined;
    for (var i = node.entries.length - 1; i >= 0; i--) {
      if (node.entries[i][0] === key) return node.entries[i][1];
    }
    return undefined;
  }

  function toPlain(node) {
    if (!node) return null;
    if (node.type === "scalar") return node.value;
    if (node.type === "seq") return node.items.map(toPlain);
    var out = {};
    for (var i = 0; i < node.entries.length; i++) out[node.entries[i][0]] = toPlain(node.entries[i][1]);
    return out;
  }

  function str(node) {
    if (!node) return "";
    if (node.type === "scalar") return node.value === null || node.value === undefined ? "" : String(node.value);
    return "";
  }

  /* ------------------------------------------------------------------ */
  /* Analyse lexicale de surface                                         */
  /* ------------------------------------------------------------------ */

  function indentOf(line) {
    var n = 0;
    while (n < line.length && line.charAt(n) === " ") n++;
    if (n < line.length && line.charAt(n) === "\t") return -1;
    return n;
  }

  function isSeqItem(content) {
    return content === "-" || content.slice(0, 2) === "- ";
  }

  // Coupe « clé: valeur » en ignorant les deux-points entre guillemets.
  function splitKeyValue(content) {
    var quote = null;
    for (var i = 0; i < content.length; i++) {
      var c = content.charAt(i);
      if (quote) {
        if (c === "\\" && quote === '"') { i++; continue; }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === ":" && (i + 1 === content.length || content.charAt(i + 1) === " ")) {
        return [content.slice(0, i).trim(), content.slice(i + 1).trim()];
      }
    }
    return null;
  }

  // Retire un commentaire de fin de ligne, hors guillemets.
  function stripInlineComment(text) {
    var quote = null;
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      if (quote) {
        if (c === "\\" && quote === '"') { i++; continue; }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'") { quote = c; continue; }
      if (c === "#" && (i === 0 || text.charAt(i - 1) === " ")) return text.slice(0, i);
    }
    return text;
  }

  var ESCAPES = { n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\", "/": "/", "0": "\0", b: "\b", f: "\f" };

  function unescapeDouble(body) {
    var out = "";
    for (var i = 0; i < body.length; i++) {
      var c = body.charAt(i);
      if (c !== "\\") { out += c; continue; }
      var n = body.charAt(++i);
      if (n === "u" || n === "x") {
        var len = n === "u" ? 4 : 2;
        var hex = body.slice(i + 1, i + 1 + len);
        if (hex.length === len && /^[0-9a-fA-F]+$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += len;
        } else out += n;
        continue;
      }
      out += Object.prototype.hasOwnProperty.call(ESCAPES, n) ? ESCAPES[n] : n;
    }
    return out;
  }

  function parseScalarText(raw) {
    var text = raw.trim();
    if (text === "") return null;
    var first = text.charAt(0);
    if (first === '"' && text.length >= 2 && text.charAt(text.length - 1) === '"') {
      return unescapeDouble(text.slice(1, -1));
    }
    if (first === "'" && text.length >= 2 && text.charAt(text.length - 1) === "'") {
      return text.slice(1, -1).replace(/''/g, "'");
    }
    var plain = stripInlineComment(text).trim();
    if (plain === "" || plain === "~" || plain === "null" || plain === "Null" || plain === "NULL") return null;
    if (plain === "true" || plain === "True" || plain === "TRUE") return true;
    if (plain === "false" || plain === "False" || plain === "FALSE") return false;
    if (/^-?\d+$/.test(plain)) return parseInt(plain, 10);
    if (/^-?\d*\.\d+$/.test(plain)) return parseFloat(plain);
    return plain;
  }

  // [a, b, "c, d"] — listes en ligne.
  function parseFlowSeq(text) {
    var body = text.trim();
    if (body.charAt(0) === "[") body = body.slice(1);
    if (body.charAt(body.length - 1) === "]") body = body.slice(0, -1);
    var parts = [], cur = "", quote = null;
    for (var i = 0; i < body.length; i++) {
      var c = body.charAt(i);
      if (quote) {
        cur += c;
        if (c === "\\" && quote === '"') { cur += body.charAt(++i); continue; }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'") { quote = c; cur += c; continue; }
      if (c === ",") { parts.push(cur); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim() !== "") parts.push(cur);
    return parts.map(function (p) { return scalar(parseScalarText(p)); });
  }

  var CATEGORY_COMMENT = /^#\s*-{2,}\s*(.+?)\s*-{2,}\s*$/;

  /* ------------------------------------------------------------------ */
  /* Analyse syntaxique                                                  */
  /* ------------------------------------------------------------------ */

  /**
   * @returns {{ok:boolean, value?:object, error?:{line:number,message:string}}}
   */
  function parseYaml(text) {
    var lines = String(text == null ? "" : text).replace(/^\uFEFF/, "").split(/\r\n|\n|\r/);
    var n = lines.length;

    function fail(line, message) {
      var e = new Error(message);
      e.line = line + 1;
      throw e;
    }

    function skipBlank(from) {
      var i = from, comment = "";
      while (i < n) {
        var t = lines[i].trim();
        if (t === "") { i++; continue; }
        if (t.charAt(0) === "#") { comment = t; i++; continue; }
        break;
      }
      return { index: i, comment: comment };
    }

    function indentAt(i) {
      var ind = indentOf(lines[i]);
      if (ind < 0) fail(i, "tabulation dans l’indentation (interdit en YAML)");
      return ind;
    }

    // Renvoie {node, next} : « next » est la première ligne non consommée.
    function parseInlineValue(raw, lineIndex, ownerIndent) {
      var text = raw.trim();

      if (text === "") {
        var next = skipBlank(lineIndex + 1);
        if (next.index < n && indentAt(next.index) > ownerIndent) {
          var child = parseBlock(next.index, indentAt(next.index));
          return { node: child.node, next: child.next };
        }
        return { node: scalar(null), next: lineIndex + 1 };
      }

      if (text.charAt(0) === "|" || text.charAt(0) === ">") {
        return parseBlockScalar(text, lineIndex, ownerIndent);
      }

      if (text.charAt(0) === "[") return { node: seq(parseFlowSeq(text), lineIndex + 1), next: lineIndex + 1 };

      if (text.charAt(0) === "*") return { node: scalar(null), next: lineIndex + 1 };
      if (text.charAt(0) === "&") {
        var rest = text.replace(/^&\S+\s*/, "");
        if (rest === "") {
          var sub = skipBlank(lineIndex + 1);
          if (sub.index < n && indentAt(sub.index) > ownerIndent) {
            var nested = parseBlock(sub.index, indentAt(sub.index));
            return { node: nested.node, next: nested.next };
          }
          return { node: scalar(null), next: lineIndex + 1 };
        }
        return { node: scalar(parseScalarText(rest)), next: lineIndex + 1 };
      }

      return { node: scalar(parseScalarText(text)), next: lineIndex + 1 };
    }

    function parseBlockScalar(header, lineIndex, ownerIndent) {
      var style = header.charAt(0);
      var chomp = /[+-]/.test(header) ? header.match(/[+-]/)[0] : "";
      var i = lineIndex + 1;
      var captured = [];
      var base = null;

      while (i < n) {
        var line = lines[i];
        if (line.trim() === "") { captured.push(""); i++; continue; }
        var ind = indentOf(line);
        if (ind < 0 || ind <= ownerIndent) break;
        if (base === null) base = ind;
        captured.push(line.slice(Math.min(base, ind)));
        i++;
      }

      while (captured.length && captured[captured.length - 1] === "") captured.pop();

      var value = style === ">"
        ? captured.join(" ").replace(/ {2,}/g, " ").trim()
        : captured.join("\n");
      if (chomp !== "-") value += "\n";
      if (chomp === "+") value += "\n";
      return { node: scalar(value), next: i };
    }

    // Dernier commentaire « # ---- Catégorie ---- » avant une entrée.
    function categoryBefore(i) {
      for (var j = i - 1; j >= 0; j--) {
        var t = lines[j].trim();
        if (t === "") continue;
        if (t.charAt(0) === "#") {
          var m = CATEGORY_COMMENT.exec(t);
          if (m) return m[1];
          continue;
        }
        return null;
      }
      return null;
    }

    function parseSeq(start, indent) {
      var items = [];
      var i = start;
      while (i < n) {
        var skipped = skipBlank(i);
        i = skipped.index;
        if (i >= n) break;
        var ind = indentAt(i);
        var content = lines[i].slice(ind);
        if (ind !== indent || !isSeqItem(content)) break;

        var rest = content.slice(1).trim();
        var itemLine = i;
        var category = categoryBefore(itemLine);

        var node;
        if (rest === "") {
          var sub = skipBlank(i + 1);
          if (sub.index < n && indentAt(sub.index) > indent) {
            var parsed = parseBlock(sub.index, indentAt(sub.index));
            node = parsed.node;
            i = parsed.next;
          } else {
            node = scalar(null);
            i++;
          }
        } else if (splitKeyValue(rest)) {
          var result = parseMapWithFirst(rest, i, indent + 2);
          node = result.node;
          i = result.next;
        } else {
          node = scalar(parseScalarText(rest));
          i++;
        }

        if (node.type === "map") {
          node.line = itemLine + 1;
          if (category) node.category = category;
        }
        items.push(node);
      }
      return { node: seq(items, start + 1), next: i };
    }

    function parseMapWithFirst(firstContent, lineIndex, indent) {
      var entries = [];
      var kv = splitKeyValue(firstContent);
      var first = parseInlineValue(kv[1], lineIndex, indent);
      entries.push([kv[0], first.node]);
      var next = parseMapEntries(first.next, indent, entries);
      return { node: map(entries, lineIndex + 1), next: next };
    }

    function parseMapEntries(start, indent, entries) {
      var i = start;
      while (i < n) {
        var skipped = skipBlank(i);
        i = skipped.index;
        if (i >= n) break;
        var ind = indentAt(i);
        if (ind !== indent) break;
        var content = lines[i].slice(ind);
        if (isSeqItem(content)) break;
        var kv = splitKeyValue(content);
        if (!kv) fail(i, "ligne incomprise (attendu « clé: valeur ») : " + content.slice(0, 60));
        var value = parseInlineValue(kv[1], i, indent);
        entries.push([kv[0], value.node]);
        i = value.next;
      }
      return i;
    }

    function parseBlock(start, indent) {
      var content = lines[start].slice(indent);
      if (isSeqItem(content)) return parseSeq(start, indent);
      var entries = [];
      var next = parseMapEntries(start, indent, entries);
      return { node: map(entries, start + 1), next: next };
    }

    try {
      var first = skipBlank(0);
      var startIndex = first.index;
      while (startIndex < n && lines[startIndex].trim() === "---") {
        startIndex = skipBlank(startIndex + 1).index;
      }
      if (startIndex >= n) return { ok: true, value: map([], 1) };
      var doc = parseBlock(startIndex, indentAt(startIndex));
      return { ok: true, value: doc.node };
    } catch (error) {
      return { ok: false, error: { line: error.line || 0, message: error.message } };
    }
  }

  /* ------------------------------------------------------------------ */
  /* Import espanso                                                      */
  /* ------------------------------------------------------------------ */

  var UNSUPPORTED = {
    html: { code: "reason.unsupported.html", message: "remplacement HTML : non pris en charge" },
    image_path: { code: "reason.unsupported.image", message: "image : non prise en charge" },
    markdown: { code: "reason.unsupported.markdown", message: "markdown : non pris en charge" }
  };

  function reason(code, params, message) {
    return { code: code, params: params || {}, message: message };
  }

  function triggerOf(item) {
    var t = mapGet(item, "trigger");
    if (t && t.type === "scalar" && t.value !== null) return String(t.value);
    var list = mapGet(item, "triggers");
    if (list && list.type === "seq" && list.items.length) return str(list.items[0]);
    return "";
  }

  /**
   * Lit un fichier YAML espanso et le convertit en raccourcis de l'application.
   * @returns {{ok:boolean, snippets:Array, report:object}}
   */
  function importEspansoYaml(text, opts) {
    opts = opts || {};
    var report = { total: 0, ok: 0, attention: 0, ignored: 0, items: [], errors: [], notes: [] };
    var parsed = parseYaml(text);

    if (!parsed.ok) {
      report.errors.push(reason(
        "reason.yaml",
        { line: parsed.error.line, message: parsed.error.message },
        "Ligne " + parsed.error.line + " : " + parsed.error.message
      ));
      return { ok: false, snippets: [], report: report };
    }

    var root = parsed.value;
    if (!root || root.type !== "map") {
      report.errors.push(reason("import.notObject", {}, "Le fichier ne contient pas d’objet YAML à la racine."));
      return { ok: false, snippets: [], report: report };
    }

    if (mapGet(root, "imports")) report.notes.push(reason("note.imports", {},
      "Les « imports » d’autres fichiers ne sont pas repris : importez chaque fichier séparément."));
    if (mapGet(root, "anchors")) report.notes.push(reason("note.anchors", {}, "Les « anchors » ne sont pas repris."));
    if (mapGet(root, "global_vars")) report.notes.push(reason("note.globalVars", {},
      "Les « global_vars » ne sont pas repris : les raccourcis qui les utilisent resteront dynamiques côté espanso."));

    var matches = mapGet(root, "matches");
    if (!matches) {
      report.errors.push(reason("import.noMatches", {},
        "Aucune clé « matches » trouvée : ce fichier n’est pas un fichier de raccourcis espanso."));
      return { ok: false, snippets: [], report: report };
    }
    if (matches.type !== "seq") {
      report.errors.push(reason("import.badMatches", {}, "« matches » doit être une liste."));
      return { ok: false, snippets: [], report: report };
    }

    var snippets = [];
    var seen = {};

    matches.items.forEach(function (item, index) {
      report.total++;
      var entry = { line: item && item.line ? item.line : null, trigger: "", label: "", status: "ok", reasons: [] };

      if (!item || item.type !== "map") {
        entry.status = "ignore";
        entry.reasons.push(reason("reason.unreadable", {}, "entrée illisible"));
        report.ignored++;
        report.items.push(entry);
        return;
      }

      var trigger = triggerOf(item);
      entry.trigger = trigger;
      var regex = mapGet(item, "regex");
      var formNode = mapGet(item, "form");
      var vars = mapGet(item, "vars");

      var labelNode = mapGet(item, "label") || mapGet(item, "comment");
      var label = str(labelNode) || trigger || "Raccourci " + (index + 1);
      entry.label = label;

      var contentNode = mapGet(item, "replace");
      var unsupportedKey = Object.keys(UNSUPPORTED).filter(function (k) { return mapGet(item, k); })[0];

      if (regex) {
        entry.status = "ignore";
        entry.reasons.push(reason("reason.regex", {}, "déclencheur par expression régulière : impossible à éditer ici"));
      } else if (!trigger) {
        entry.status = "ignore";
        entry.reasons.push(reason("reason.noTrigger", {}, "aucun déclencheur"));
      } else if (unsupportedKey) {
        entry.status = "ignore";
        entry.reasons.push(reason(UNSUPPORTED[unsupportedKey].code, {}, UNSUPPORTED[unsupportedKey].message));
      } else if (!contentNode && !formNode) {
        entry.status = "ignore";
        entry.reasons.push(reason("reason.noContent", {}, "aucun texte de remplacement"));
      }

      var content = "";
      if (entry.status !== "ignore") {
        if (formNode) {
          content = str(formNode);
          entry.status = "attention";
          entry.reasons.push(reason("reason.form", {}, "formulaire espanso : son contenu est importé comme texte fixe"));
        } else if (contentNode.type === "scalar") {
          content = str(contentNode);
        } else {
          entry.status = "ignore";
          entry.reasons.push(reason("reason.unreadable", {}, "texte de remplacement illisible"));
        }

        if (entry.status !== "ignore" && content === "") {
          entry.status = "ignore";
          entry.reasons.push(reason("reason.empty", {}, "texte vide"));
        }

        if (entry.status !== "ignore" && vars) {
          entry.status = "attention";
          entry.reasons.push(reason("reason.vars", {}, "contient des variables dynamiques (date, script…) : à revérifier"));
        }

        if (entry.status !== "ignore" && /[ \t]/.test(trigger)) {
          if (entry.status === "ok") entry.status = "attention";
          entry.reasons.push(reason("reason.space", {}, "le code contient un espace"));
        }

        if (entry.status !== "ignore" && seen[trigger.toLowerCase()]) {
          if (entry.status === "ok") entry.status = "attention";
          entry.reasons.push(reason("reason.duplicate", {}, "code déjà présent plus haut dans ce fichier"));
        }
      }

      if (entry.status === "ignore") {
        report.ignored++;
      } else {
        seen[trigger.toLowerCase()] = true;
        snippets.push({
          id: opts.makeId ? opts.makeId() : "imp" + index + "_" + Math.random().toString(36).slice(2, 8),
          trigger: trigger,
          label: label,
          category: item.category || opts.category || "Autre",
          content: content,
          sensitive: !!mapGet(item, "force_clipboard")
        });
        if (entry.status === "attention") report.attention++;
        else report.ok++;
      }

      report.items.push(entry);
    });

    return { ok: true, snippets: snippets, report: report };
  }

  root.RaccourcisYaml = {
    parseYaml: parseYaml,
    importEspansoYaml: importEspansoYaml,
    toPlain: toPlain
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
