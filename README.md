# Mes raccourcis — an accessible UI for espanso

> **Unofficial companion app.** Not affiliated with, endorsed by, or supported by the
> [espanso](https://espanso.org) project. It only writes the same YAML files espanso reads.

A small, keyboard-first web interface that lets someone who cannot edit YAML create
espanso shortcuts, save them straight into the espanso folder, and print a pocket-sized
cheat sheet.

![The interface](exemples/apercu-interface.png)

**Live demo:** <https://all-inclusives.github.io/espanso-accessible-ui/> — on the hosted
version, *Save* downloads the file: the launcher that writes into the espanso folder only
runs locally on Windows.

## Why this exists

espanso is an excellent text expander: type `:secu`, get a social security number; type
`:bonjour`, get a full salutation. Everything is configured through YAML files in
`%APPDATA%\espanso\match`. For most users that is fine.

For the people this project targets, it is not. A person with a cognitive disability, a
memory impairment or dysgraphia cannot open a YAML file, find the right indentation and
add a `trigger`/`replace` pair — and neither can the caregiver sitting next to them. The
gap is not the text expander, it is the five minutes of YAML before each new shortcut.

This project fills that gap with three text boxes and two buttons.

## Who it is for

- **People with cognitive disabilities** — memory difficulties, dysgraphia, learning
  disabilities: the ones who benefit most from "one short code writes the long sentence",
  but for whom editing a configuration file is out of reach.
- **People with motor disabilities** — reduced typing, fatigue, one-handed use, switch or
  eye-tracking input: choosing a code they can actually type, with a leading sign that
  needs no Shift key.
- **Low-vision users** — 18 px base text, a "larger text" toggle, high contrast, light and
  dark themes, and an A5 or A4 print size.
- **The people around them** — caregivers, family, teachers, social workers, occupational
  therapists. They are often the ones installing the computer, and they are the ones who
  print and stick the cheat sheet next to the screen.

The interface itself is in seven European languages (FR, EN, DE, ES, IT, NL, PT).

## What it does

1. **Create** a shortcut in a plain form: a name, a code to type, the text it writes, a
   category, and a "protected data" checkbox.
2. **Save** — writes `mes-raccourcis.yml` directly into the espanso `match` folder.
3. **Print** a cheat sheet: A5 by default (pocket size, fits on a desk, two-sided), A4 on
   request. The sheet shows codes and descriptions, **never** the content of shortcuts
   marked as protected.
4. **Open / import** an existing espanso file (`base.yml`) and get a compatibility report
   before anything is modified.
5. **Translate** the whole interface live, from a language bar in the header.

![Import report](exemples/apercu-import.png)

## Accessibility decisions

| Decision | Why |
| --- | --- |
| Base font 18 px, toggle to 22 px | Below that, several users stop reading comfortably |
| 48 px minimum target size | Motor accuracy, touch screens, switch access |
| No drag and drop, no gestures | Everything is a button or a field |
| Explicit labels: “Delete ‘Social security number’” | A screen reader announces the target, not just the verb |
| Errors attached to their field, announced in a live region | No error summary detached from the form |
| Colour never carries meaning alone | Status uses a word (“ready”, “to check”, “ignored”) plus a border |
| Decorative logo (`alt=""`), project name as text | The image is not the only carrier of information |
| A5 by default, A4 option | A5 saves desk space; A4 is for large-print users |
| Flags are `aria-hidden`, the button names the language | A flag is a country, not a language |

## Quick start

**Windows, direct save (recommended):**

```
lancer.cmd
```

Starts a small local server and opens the interface in the browser. The espanso folder is
detected automatically, and *Save* writes into it.

**Anywhere, no launcher:**

Open `app/index.html` in Edge, Chrome or Firefox. Everything works; *Save* downloads the
file and tells you where to drop it.

**From the sources:**

```bash
node tests/core.test.mjs
node tests/yaml.test.mjs
node tests/i18n.test.mjs
node tests/html-syntax.mjs
```

No build step, no dependency, no package manager.

## Why a launcher is needed for direct saving

A page opened as `file://` is not allowed to write into `%APPDATA%` — Edge answers
*"file:/// cannot open this folder because it contains system files"*. That is a browser
protection, not a bug in the app, and no page-level setting bypasses it.

`lancer.cmd` starts `serveur.ps1`, a ~200-line PowerShell server that serves the interface
on `http://127.0.0.1:8731` and writes into the espanso folder. Guard rails: loopback only,
a random token injected into the page and required on every API call, writes limited to
`mes-raccourcis.yml` in the single configured folder.

Without it, the app degrades gracefully to download.

## Privacy

- No network call except to `127.0.0.1` when the launcher is used.
- No telemetry, no analytics, no account.
- Shortcuts live in the browser's `localStorage` and in the YAML file you write.
- Protected shortcuts are never printed on the cheat sheet.

## Relation to espanso

espanso is licensed under **GPL-3.0**. This project is a **separate program**: it does not
link against espanso, it does not modify its source, and it communicates only through the
YAML files espanso already watches. It is therefore not a derivative work and can be
published under its own licence.

It is **not a fork**. Forking the Rust repository would mean maintaining a divergent copy
of a large codebase for the sake of one HTML page. If you are looking for the upstream
project, go to [espanso/espanso](https://github.com/espanso/espanso).

Accessibility is an open topic upstream: see
[espanso#1954 — ensure espanso works with screen readers and other assistive tools](https://github.com/espanso/espanso/issues/1954).

## Project structure

| Path | Role |
| --- | --- |
| `app/index.html` | The interface (HTML/CSS/JS, no build) |
| `app/core.js` | YAML generation, validation, printable document |
| `app/yaml.js` | espanso file reader and compatibility report |
| `app/i18n.js`, `app/lang/*.js` | Translations (7 languages) |
| `app/assets/logo.svg` | All-Inclusive logo (not covered by the MIT licence) |
| `app/fonts/` | Source Sans 3 (SIL OFL 1.1) |
| `serveur.ps1`, `lancer.cmd` | Windows local server for direct saving |
| `scripts/` | Demo and preview generators |
| `tests/` | 63 tests, no dependency |

## Status

Prototype, used with real users in a French non-profit context. The interface, the YAML
reader and the printer are covered by tests; the Windows launcher is tested manually.

## Roadmap

1. A always-on **button palette** with large tiles, so no code has to be typed at all
   (`espanso match exec -t <code>` already allows it).
2. **espanso forms** (`form:`) for variable data: "Dear {{name}}" without twenty shortcuts.
3. **Per-user cheat sheets** from several profiles.
4. A **macOS / Linux** equivalent of the launcher.

## Licence

Code: **MIT** — see [LICENSE](LICENSE).

Third-party assets are **not** covered by that licence:

- **Source Sans 3** by Adobe, under the **SIL Open Font License 1.1** — see
  `app/fonts/OFL.txt`. Free to redistribute, which is why it replaced Marianne (the French
  State typeface, whose DSFR terms do not allow redistribution outside public
  administration).
- The **All-Inclusive logo** belongs to All-Inclusive.
- **espanso** is a trademark of its author; this project only references it.

## Contributing

Issues and pull requests are welcome, especially from people who actually use an assistive
device: what works, what gets in the way, what should be bigger, simpler or removed.
Translations can be added by copying `app/lang/fr.js` and running `node tests/i18n.test.mjs`.
