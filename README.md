# PulpoGreen

Webapp personnelle pour entretenir mon jardin.

## Fonctionnalités

- **Plan de jardin interactif** : carte OpenStreetMap avec les plantes, les zones et les allées.
- **Géo-localisation des plantes** : placer chaque plante sur la carte (clic ou position GPS).
- **Zones du jardin** : dessiner des zones (potager, massifs...) et y rattacher les plantes.
- **Chemins** : tracer les allées du jardin.
- **Saisons** : renseigner les saisons des plantes (avec filtre par saison) et des entretiens (saison proposée automatiquement d'après la date).
- **Photos** : illustrer chaque plante et chaque intervention (redimensionnées localement).
- **Historique des travaux** : arrosage, taille, traitement, plantation, récolte... avec date, saison, note et photo.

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
