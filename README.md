# DAILY. — premier MVP

DAILY est un prototype PWA mobile-first, conçu pour être installé sur l'écran d'accueil d'un iPhone.

## Ce qui fonctionne déjà
- Navigation entre Pour toi, Explorer et Favoris
- Filtres par univers
- Recherche locale dans les contenus de démonstration
- Favoris persistants sur l'appareil via `localStorage`
- Mise en page responsive et navigation mobile
- Manifest PWA et service worker pour le cache de l'interface

## Important : état actuel
Les contenus présents sont des exemples éditoriaux de démonstration. Aucun flux RSS n'est encore connecté. Les illustrations sont des compositions CSS, pas des photos d'articles. Les favoris sont stockés localement sur cet appareil et ne sont pas synchronisés entre plusieurs appareils.

## Tester en local
Il faut servir le dossier via HTTP (pas ouvrir `index.html` directement), par exemple :
```bash
python3 -m http.server 8000
```
Puis ouvrir `http://localhost:8000`.

## Mettre en ligne
1. Créer un dépôt Git et y ajouter le contenu de ce dossier.
2. Importer le dépôt dans Vercel ou Netlify comme site statique.
3. Utiliser la racine du projet comme dossier de publication.
4. Activer HTTPS (fourni automatiquement par ces hébergeurs).
5. Ouvrir l'URL publiée dans Safari sur iPhone.
6. Dans Safari : bouton Partager → Sur l'écran d'accueil → Ajouter.

## Prochaine étape de développement
Créer un backend sécurisé pour :
- récupérer les flux RSS autorisés (iPhoneAddict, KultureGeek et autres médias),
- normaliser les articles et leurs images,
- dédupliquer les publications,
- générer des résumés avec une API IA côté serveur,
- stocker les favoris et préférences dans une base de données.

Ne jamais placer une clé secrète d'API dans `app.js` ou dans le navigateur. Les flux RSS ne doivent pas être appelés directement depuis le navigateur si le média ou le navigateur bloque les requêtes cross-origin : passer par un backend.

## Arborescence
- `index.html` : structure de l'application
- `styles.css` : identité visuelle et responsive
- `app.js` : navigation, filtres, recherche et favoris
- `manifest.webmanifest` : configuration installable
- `sw.js` : cache de l'application
- `assets/` : icônes
