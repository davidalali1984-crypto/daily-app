# DAILY — version iPhone avec flux RSS

DAILY est une PWA personnelle mobile-first. Les rubriques Food, Paris, Tech & IA, Design, Business, Voyage et Culture sont alimentées par des flux côté serveur lorsque leurs sources sont disponibles.

## Déploiement
- Projet statique à la racine : `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `assets/`.
- Fonctions Vercel : `api/feed.js`, `api/food.js`, `api/paris.js`, `api/travel.js` et `api/discover.js`.
- Importer le dépôt GitHub dans Vercel, Framework Preset `Other`, sans commande de build ni dossier de sortie, puis déployer.
- Chaque mise à jour du dépôt déclenche un déploiement, sous réserve des limites Vercel.

## Sources
- iPhoneAddict : https://feeds.feedburner.com/Iphoneaddictfr
- KultureGeek : https://feeds.feedburner.com/Kulturegeek?format=xml

DAILY affiche des titres, extraits, dates éventuelles, images disponibles et liens vers les articles originaux. Les contenus restent la propriété de leurs éditeurs. Aucun article complet n'est recopié.

Des cartes éditoriales de démonstration restent disponibles lorsque certains flux ne répondent pas. Les favoris restent enregistrés localement dans le navigateur de l'appareil.

## Food et François-Régis Gaudry

`/api/food` conserve les vidéos de Whoogy's, Mr Nouilles et LoulouKitchen. Le flux YouTube France Inter ne contient que les 15 dernières vidéos de toute la chaîne : rechercher « gaudry » dans les titres et descriptions ne permet pas de retrouver les archives sorties de cette fenêtre.

La rubrique Gaudry reçoit également les flux officiels Radio France de « Le marché de François-Régis Gaudry » et « On va déguster ». Seuls les épisodes dont l'auteur indique Gaudry sont retenus, avec un lien vers la page officielle et le bouton « Écouter le podcast ». Ce sont des contenus audio, pas des vidéos ni des articles inventés. Chaque flux est limité à 15 éléments ; aucune limite globale ne masque les créateurs moins fréquents. La réponse expose les comptes et erreurs par source dans `sources`.

Le cache de l'API peut durer 15 minutes, suivi de 30 minutes de revalidation en arrière-plan.
