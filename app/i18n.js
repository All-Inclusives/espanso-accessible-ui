/*
 * Internationalisation — All-Inclusive
 *
 * Chaque langue vit dans app/lang/<code>.js et s'enregistre auprès de
 * RaccourcisI18n.add(). Si une clé manque, on retombe sur l'anglais, puis
 * sur le français : l'interface n'affiche jamais de trou.
 */
(function (root) {
  "use strict";

  var registry = {};
  var current = "fr";
  var FALLBACKS = ["en", "fr"];
  var STORE_KEY = "allinclusive.raccourcis.lang";

  var LANGS = [
    { code: "fr", name: "Français", region: "FR" },
    { code: "en", name: "English", region: "GB" },
    { code: "de", name: "Deutsch", region: "DE" },
    { code: "es", name: "Español", region: "ES" },
    { code: "it", name: "Italiano", region: "IT" },
    { code: "nl", name: "Nederlands", region: "NL" },
    { code: "pt", name: "Português", region: "PT" }
  ];

  function add(code, dict) { registry[code] = dict; }
  function dictFor(code) { return registry[code] || {}; }

  function format(template, params) {
    if (!params) return template;
    return String(template).replace(/\{(\w+)\}/g, function (whole, key) {
      return params[key] === undefined || params[key] === null ? whole : String(params[key]);
    });
  }

  function t(key, params) {
    params = params || {};
    var candidates = [];
    if (params.n !== undefined && params.n !== null) {
      candidates.push(key + (params.n === 1 ? "_one" : "_many"));
    }
    candidates.push(key);

    var chain = [current].concat(FALLBACKS);
    for (var i = 0; i < candidates.length; i++) {
      for (var j = 0; j < chain.length; j++) {
        var dict = dictFor(chain[j]);
        if (Object.prototype.hasOwnProperty.call(dict, candidates[i])) {
          return format(dict[candidates[i]], params);
        }
      }
    }
    return key;
  }

  function setLang(code) {
    if (!registry[code]) return current;
    current = code;
    if (root.document && root.document.documentElement) {
      root.document.documentElement.setAttribute("lang", code);
    }
    try { root.localStorage.setItem(STORE_KEY, code); } catch (e) { /* stockage indisponible */ }
    return current;
  }

  function getLang() { return current; }

  function detect() {
    var stored = null;
    try { stored = root.localStorage.getItem(STORE_KEY); } catch (e) { /* ignore */ }
    if (stored && registry[stored]) return stored;
    var nav = root.navigator ? (root.navigator.language || "") : "";
    var short = String(nav).slice(0, 2).toLowerCase();
    if (registry[short]) return short;
    return "fr";
  }

  /* ------------------------------------------------------------------ */
  /* Application des traductions au DOM                                  */
  /* ------------------------------------------------------------------ */

  function apply(scope) {
    var host = scope || root.document;
    if (!host) return;

    var nodes = host.querySelectorAll("[data-i18n], [data-i18n-html]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.hasAttribute("data-i18n-html")) {
        el.innerHTML = t(el.getAttribute("data-i18n-html"));
      } else if (el.hasAttribute("data-i18n")) {
        el.textContent = t(el.getAttribute("data-i18n"));
      }
    }

    var attrs = [
      ["data-i18n-aria", "aria-label"],
      ["data-i18n-placeholder", "placeholder"],
      ["data-i18n-title", "title"]
    ];
    attrs.forEach(function (pair) {
      var list = host.querySelectorAll("[" + pair[0] + "]");
      for (var k = 0; k < list.length; k++) {
        list[k].setAttribute(pair[1], t(list[k].getAttribute(pair[0])));
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Petits drapeaux en SVG (aucune dépendance, rendu identique partout) */
  /* ------------------------------------------------------------------ */

  var FLAGS = {
    FR: '<rect width="3" height="2" fill="#0055A4"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#EF4135"/>',
    DE: '<rect width="3" height="0.667" fill="#000"/><rect y="0.667" width="3" height="0.667" fill="#DD0000"/><rect y="1.333" width="3" height="0.667" fill="#FFCE00"/>',
    IT: '<rect width="1" height="2" fill="#009246"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#CE2B37"/>',
    NL: '<rect width="3" height="0.667" fill="#AE1C28"/><rect y="0.667" width="3" height="0.667" fill="#fff"/><rect y="1.333" width="3" height="0.667" fill="#21468B"/>',
    ES: '<rect width="3" height="2" fill="#AA151B"/><rect y="0.5" width="3" height="1" fill="#F1BF00"/>',
    PT: '<rect width="3" height="2" fill="#DA291C"/><rect width="1.2" height="2" fill="#046A38"/><circle cx="1.2" cy="1" r="0.38" fill="#FFE900"/>',
    GB: '<rect width="60" height="40" fill="#012169"/><path d="M0 0 60 40M60 0 0 40" stroke="#fff" stroke-width="8"/><path d="M0 0 60 40M60 0 0 40" stroke="#C8102E" stroke-width="4"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="7"/>'
  };

  function flagSvg(region) {
    var inner = FLAGS[region] || FLAGS.FR;
    var box = region === "GB" ? "0 0 60 40" : "0 0 3 2";
    return '<svg viewBox="' + box + '" aria-hidden="true" focusable="false" preserveAspectRatio="none">' + inner + "</svg>";
  }

  /**
   * Dessine la barre de langues et branche le changement.
   * @param {HTMLElement} host
   * @param {Function} onChange
   */
  function renderLangBar(host, onChange) {
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);

    LANGS.forEach(function (lang) {
      var btn = root.document.createElement("button");
      btn.type = "button";
      btn.className = "lang-btn";
      btn.setAttribute("data-lang", lang.code);
      btn.setAttribute("aria-label", lang.name);
      btn.setAttribute("lang", lang.code);
      btn.setAttribute("aria-pressed", String(lang.code === current));
      btn.title = lang.name;

      var flag = root.document.createElement("span");
      flag.className = "flag";
      flag.innerHTML = flagSvg(lang.region);

      var code = root.document.createElement("span");
      code.className = "lang-code";
      code.textContent = lang.code.toUpperCase();

      btn.appendChild(flag);
      btn.appendChild(code);
      btn.addEventListener("click", function () {
        if (lang.code === current) return;
        setLang(lang.code);
        renderLangBar(host, onChange);
        if (onChange) onChange(lang.code);
      });
      host.appendChild(btn);
    });
  }

  root.RaccourcisI18n = {
    LANGS: LANGS,
    add: add,
    t: t,
    setLang: setLang,
    getLang: getLang,
    detect: detect,
    apply: apply,
    renderLangBar: renderLangBar,
    flagSvg: flagSvg,
    has: function (code) { return !!registry[code]; },
    keys: function (code) { return Object.keys(dictFor(code)); }
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
