# DAILY — version iPhone avec flux RSS

DAILY est une PWA personnelle mobile-first. Cette version ajoute un endpoint Vercel (`/api/feed`) qui récupère les flux RSS d'iPhoneAddict et KultureGeek côté serveur, puis affiche les articles dans la rubrique Tech & IA.

## Déploiement
- Projet statique à la racine : `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, `assets/`.
- Fonction serverless Vercel : `api/feed.js`.
- Importer le dépôt GitHub dans Vercel, Framework Preset `Other`, sans commande de build ni dossier de sortie, puis déployer.
- À chaque mise à jour du dépôt, Vercel redéploie automatiquement.

## Sources
- iPhoneAddict : https://feeds.feedburner.com/Iphoneaddictfr
- KultureGeek : https://feeds.feedburner.com/Kulturegeek?format=xml

DAILY affiche des titres, extraits, dates éventuelles, images disponibles et liens vers les articles originaux. Les contenus restent la propriété de leurs éditeurs. Aucun article complet n'est recopié.

Les autres rubriques contiennent encore des cartes éditoriales de démonstration. Les favoris restent enregistrés localement dans le navigateur de l'appareil.

## Food et François-Régis Gaudry

`/api/food` conserve les vidéos de Whoogy's, Mr Nouilles et LoulouKitchen. Le flux YouTube France Inter ne contient que les 15 dernières vidéos de toute la chaîne : rechercher « gaudry » dans les titres et descriptions ne permet pas de retrouver les archives sorties de cette fenêtre.

La rubrique Gaudry reçoit également les flux officiels Radio France de « Le marché de François-Régis Gaudry » et « On va déguster ». Seuls les épisodes dont l'auteur indique Gaudry sont retenus, avec un lien vers la page officielle et le bouton « Écouter le podcast ». Ce sont des contenus audio, pas des vidéos ni des articles inventés. Chaque flux est limité à 15 éléments ; aucune limite globale ne masque les créateurs moins fréquents. La réponse expose les comptes et erreurs par source dans `sources`.

Le cache de l'API peut durer 15 minutes, suivi de 30 minutes de revalidation en arrière-plan. Le service worker passe en version 3 pour renouveler les libellés de l'interface et corriger les chemins des icônes du cache.
