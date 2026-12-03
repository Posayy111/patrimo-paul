# Changelog

Versions de l’app « Mon patrimoine ». Le numéro change au plus une fois par mois. À ne pas confondre avec `plan.version` et `version` dans la sauvegarde, qui décrivent le format des données.

## v2.0 (décembre 2026)

- Le bitcoin sort des plans d’épargne : il s’achète et se vend à la main dans « Mes actions », comme une action. Rien n’est vendu automatiquement en fin d’année.
- Mise à jour unique du plan au chargement (repère `bitcoin-2026-12` dans `plan.majs`) : à partir de décembre 2026, la part crypto de l’épargne mensuelle passe aux actions, les mois passés ne changent pas. Rééquilibrage de décembre désactivé, plafond crypto à 15 %.
- Plafond crypto en simple alerte d’information, sans conseil de vendre. Les textes lisent le plafond des réglages.
- Formulaire Bourse : le champ Bitcoin ne reste que pour les mois déjà saisis, toujours reliés à la ligne Bitcoin de « Mes actions ».
- À propos : texte adapté au mode (Firebase, claude.ai, navigateur) et liste des nouveautés.
- Numéro de version affiché dans les Réglages, sur l’écran de connexion et dans À propos, dans l’onglet Paramètres de l’export Excel et dans la sauvegarde JSON (`appVersion`).
- Technique : le code est découpé en fichiers (`css/app.css`, `js/`, un fichier par écran) au lieu d’un seul `index.html`, et des tests sont ajoutés dans `tests/` (`bun tests/moteur.js`, `python tests/navigateur.py`). Aucun changement de calcul ni de données.
