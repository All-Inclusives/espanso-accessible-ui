# Mes raccourcis — une interface accessible pour espanso

[English version](README.md)

> **Projet compagnon non officiel.** Sans lien avec l'équipe espanso, non approuvé par
> elle. Il se contente d'écrire les fichiers YAML qu'espanso lit déjà.

Une petite interface web, entièrement au clavier, qui permet à une personne qui ne peut pas
éditer de YAML de créer ses raccourcis espanso, de les enregistrer dans le dossier espanso
et d'imprimer un pense-bête de poche.

![L'interface](exemples/apercu-interface.png)

**Démo en ligne :** <https://all-inclusives.github.io/espanso-accessible-ui/> — sur la
version hébergée, « Enregistrer » télécharge le fichier : le lanceur qui écrit dans le
dossier espanso ne fonctionne qu'en local, sous Windows.

## Pourquoi

espanso est un excellent expanseur : on tape `:secu`, on obtient un numéro de sécurité
sociale. Tout se configure dans des fichiers YAML sous `%APPDATA%\espanso\match`. Pour la
plupart des utilisateurs, cela suffit.

Pour les personnes visées ici, non. Une personne avec un handicap cognitif, des troubles de
la mémoire ou une dysgraphie ne peut pas ouvrir un fichier YAML, trouver l'indentation et
ajouter une paire `trigger`/`replace` — et l'accompagnant non plus. Le problème n'est pas
l'expanseur, c'est le YAML avant chaque nouveau raccourci. Cette interface le remplace par
trois cases et deux boutons.

## Pour qui

- **Handicap cognitif** — mémoire, dysgraphie, troubles des apprentissages : ceux qui
  gagnent le plus à taper un code court, mais pour qui éditer un fichier est hors de portée.
- **Handicap moteur** — frappe réduite, fatigue, une seule main, contacteur ou suivi oculaire :
  un code court, avec un signe qui ne demande pas la touche Maj.
- **Malvoyance** — texte de base à 18 px, bouton « Texte plus grand », contraste élevé,
  thèmes clair et sombre, impression A5 ou A4.
- **Les proches et les professionnels** — famille, enseignants, travailleurs sociaux,
  ergothérapeutes : ce sont eux qui installent le poste et impriment la feuille.

L'interface est disponible en sept langues (FR, EN, DE, ES, IT, NL, PT).

## Ce que fait l'outil

1. **Créer** un raccourci : un nom, un code, le texte inséré, une catégorie, une case
   « donnée protégée ».
2. **Enregistrer** : écrit `mes-raccourcis.yml` directement dans le dossier espanso.
3. **Imprimer** un pense-bête A5 (format de poche, recto-verso), A4 en option. Jamais le
   contenu des raccourcis protégés.
4. **Ouvrir** un fichier espanso existant et afficher un rapport de compatibilité avant
   toute modification.
5. **Changer de langue** à chaud, depuis la barre de l'en-tête.

![Rapport d'import](exemples/apercu-import.png)

## Démarrage

**Windows, écriture directe :** double-cliquer sur `lancer.cmd`. Un petit serveur local
sert l'interface et écrit dans le dossier espanso ; le chemin est détecté automatiquement.

**Sans lanceur :** ouvrir `app/index.html`. Tout fonctionne, mais « Enregistrer » télécharge
le fichier au lieu de l'écrire.

**Tests :**

```
node tests/core.test.mjs
node tests/yaml.test.mjs
node tests/i18n.test.mjs
node tests/html-syntax.test.mjs
```

## Pourquoi un lanceur

Une page ouverte en `file://` n'a pas le droit d'écrire dans `%APPDATA%` : Edge répond
« file:/// ne peut pas ouvrir ce dossier, car il contient des fichiers système ». C'est une
protection du navigateur, pas un défaut de l'outil.

`lancer.cmd` démarre `serveur.ps1`, qui sert l'interface sur `http://127.0.0.1:8731` et
écrit dans le dossier espanso. Garde-fous : boucle locale uniquement, jeton aléatoire exigé
sur chaque appel, écriture limitée à `mes-raccourcis.yml` dans un seul dossier.

## Licence et ressources

Code : **MIT**. Les ressources tierces ne sont pas couvertes :

- **Source Sans 3**, d'Adobe, sous **SIL Open Font License 1.1** — voir
  `app/fonts/OFL.txt`. Libre de redistribution, ce qui explique son remplacement de
  Marianne (police de l'État français, dont les conditions DSFR n'autorisent pas la
  redistribution hors administration).
- Le **logo All-Inclusive** appartient à All-Inclusive.
- **espanso** est la marque de son auteur ; le projet ne fait que le citer.

espanso est sous **GPL-3.0**. Ce projet est un programme séparé : il ne modifie pas
espanso, ne s'y lie pas, et n'échange que par les fichiers YAML. Ce n'est **pas** un fork.
