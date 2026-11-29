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
