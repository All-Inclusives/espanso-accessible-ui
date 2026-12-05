# Publier le projet sur GitHub

## 1. « Un fork » : non, un dépôt compagnon

Un fork GitHub, c'est une copie complète du dépôt `espanso/espanso` — des dizaines de
milliers de lignes de Rust, une CI lourde, trois systèmes. Il sert à **proposer des
modifications au code d'origine**, pas à publier un outil qui s'en sert.

Trois raisons de ne pas forker ici :

| Fork | Dépôt compagnon |
| --- | --- |
| Tu dois synchroniser les commits Rust d'espanso | Tu ne maintiens que ton code |
| Ton HTML vivrait dans un projet GPL-3.0 : tout le dépôt devrait être GPL | Tu choisis ta licence (ici MIT) |
| La page d'accueil du dépôt parle d'espanso, pas de ton travail | Le README parle de ton travail |

Un fork ne t'apporterait d'ailleurs aucune visibilité supplémentaire : ce qui fait
découvrir un projet, c'est le README, les *topics*, une démo en ligne et un message dans
l'issue de suivi d'espanso.

Le disque contient déjà : `README.md` (anglais), `README.fr.md`, `LICENSE`, `NOTICE.md`,
`.gitignore`, et un workflow de déploiement.

## 2. Préparer le dépôt

```powershell
cd "P:\All-Inclusive APPS\Espanso"
git init -b main
git config user.name "All-Inclusive"
git config user.email "contact@all-inclusive.ovh"
git add .
git status                 # vérifier avant de valider
git commit -m "Initial commit: accessible UI for espanso"
```

Dans `git status`, les fichiers `app/fonts/*.woff2` ne doivent **pas** apparaître : ils sont
exclus par `.gitignore` (voir la note de licence plus bas).

## 3. Créer le dépôt sur GitHub

- **Nom** : `espanso-accessible-ui` (recommandé — trouvable, et le mot « espanso » indique
  la compatibilité). Alternatives : `mes-raccourcis`, `espanso-companion-ui`.
- **Description** (anglaise, elle s'affiche dans les recherches) :

  > Accessible web UI for espanso: create shortcuts, save them into the match folder, print
  > a pocket cheat sheet. For people with cognitive or motor disabilities and their
  > caregivers. Unofficial.

- **Public**, et ne pas cocher « Add a README / .gitignore / licence » : ils existent déjà.

## 4. Pousser

```powershell
git remote add origin https://github.com/<compte>/espanso-accessible-ui.git
git push -u origin main
```

## 5. Activer la démo en ligne

Settings → Pages → **Source : GitHub Actions**. Le workflow `.github/workflows/pages.yml`
publie le dossier `app/` à chaque `push`.

Adresse : `https://<compte>.github.io/espanso-accessible-ui/`

À dire dans le README : sur cette démo, l'enregistrement **télécharge** le fichier, puisque
le lanceur local n'existe que sur Windows.

## 6. Soigner la fiche du dépôt

- **About** : la description ci-dessus, l'URL de la démo, et les *topics* :
  `espanso`, `accessibility`, `a11y`, `text-expander`, `assistive-technology`, `rgaa`,
  `wcag`, `disability`, `i18n`.
- **Social preview** : `exemples/apercu-interface.png` fait très bien l'affaire
  (Settings → General → Social preview).
- Épingler le dépôt sur le profil de l'organisation.

## 7. Annoncer en amont, sans spammer

La bonne porte est l'issue de suivi accessibilité :
<https://github.com/espanso/espanso/issues/1954> (« ensure espanso works with screen
readers and other assistive tools », ouverte depuis avril 2024).

Un commentaire court, factuel, en anglais, qui ne demande rien :

> I built an unofficial companion UI for espanso, aimed at people who cannot edit YAML —
> cognitive or motor disabilities, and the caregivers who set up their computer. It only
> writes match files (`trigger`, `label`, `replace`, `force_clipboard`), reads existing
> `base.yml` with a compatibility report, and prints an A5 cheat sheet.
>
> Demo: https://… — Source: https://…
>
> Not asking for anything to be merged; sharing in case it helps with this issue or with
> others in the same situation. Feedback welcome, especially from assistive-technology
> users.

Ne pas ouvrir de *pull request* : le projet n'a pas de composant web, la PR serait refusée
et laisserait une impression négative.

## 8. Avant de publier : la liste de contrôle

- [ ] `git status` ne contient **aucune** donnée personnelle : pas de `base.yml` recopié,
      pas de mot de passe, pas d'adresse électronique réelle, pas de captures d'un vrai
      dossier utilisateur.
- [ ] Les `woff2` de Marianne ne sont pas versionnés (licence DSFR, voir `NOTICE.md`).
- [ ] `LICENSE`, `NOTICE.md`, `README.md` et `README.fr.md` sont présents.
- [ ] `node tests/core.test.mjs`, `node tests/yaml.test.mjs`, `node tests/i18n.test.mjs`
      et `node tests/html-syntax.mjs` passent.
- [ ] Les captures de `exemples/` montrent des données fictives.

## 9. Si tu veux plus tard proposer le code à espanso

Le chemin réaliste n'est pas une PR sur le dépôt Rust, mais :

1. publier ce dépôt et le faire vivre ;
2. documenter précisément les limites rencontrées côté espanso (barre de recherche non
   accessible, `win32_exclude_orphan_events` et claviers logiciels, choix du dossier en
   `file://`) ;
3. ouvrir une *discussion* ou une issue **ciblée** sur un de ces points précis, avec une
   reproduction minimale.

C'est ainsi qu'un projet compagnon finit par influencer l'amont : par des constats
vérifiables, pas par un fork.
