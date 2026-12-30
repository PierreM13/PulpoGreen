# PulpoGreen

Webapp personnelle pour entretenir mon jardin.

## Fonctionnalités

- **Vue liste par défaut** : zones avec nombre de plantes, plantes groupées par zone (repliables), groupe « Sans zone »
- **Gestion des plantes** : ajout, modification, suppression, photos, saisons (avec filtre), position facultative (GPS ou choix sur la carte)
- **Fiche plante** : informations, historique des travaux (type, date, saison, note, photo) et ajout d'entretien
- **Carte du jardin** accessible via le menu ☰ : plantes géolocalisées, zones en polygones, allées
- **Zones** : dessinées sur la carte, rattachement des plantes
- **Chemins / allées** : traçables sur la carte

## Stack technique

- Application web **statique**, sans framework ni backend : HTML, CSS, JavaScript.
- Cartes : [Leaflet](https://leafletjs.com/) + tuiles OpenStreetMap (CDN).
- Stockage des données : **IndexedDB** dans le navigateur (100 % local, aucune donnée envoyée à un serveur).

## Utilisation

Ouvrir `index.html` dans un navigateur, ou héberger le dossier sur un serveur statique.

Pour héberger gratuitement sur **GitHub Pages** : après fusion sur `main`, aller dans
`Settings > Pages > Build and deployment > Deploy from a branch`, choisir la branche `main`
et le dossier `/ (root)`.

> Les données (plantes, zones, chemins, photos, historique) sont stockées dans le navigateur :
> elles ne sont pas synchronisées entre appareils et sont perdues si les données de
> navigation sont effacées.
