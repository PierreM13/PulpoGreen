# PulpoGreen

Webapp personnelle pour entretenir mon jardin.

## Fonctionnalités

- **Journal des opérations** (page principale) : opérations liées aux plantes, **filtrables par zone, saison et mois**, groupées par **mois ou saison** (choix dans la page), avec type, date et commentaire ; **export Excel (.xlsx) de toutes les données** (textes UTF-8 natifs, accents préservés dans Excel et Google Sheets)
- **Sauvegarde / restauration** (menu ☰) : export ZIP complet (classeur Excel de toutes les tables + photos et pictos) et import pour restaurer un backup
- **Types d'opérations enrichissables** : liste déroulante (arrosage, taille, binage, bouillie bordelaise...) ; nouveaux types ajoutables dans **Référentiels**
- **Référentiel d'espèces enrichissable** : pré-rempli avec **20 espèces méditerranéennes** (lavande, romarin, olivier, figuier...) chacune avec son **picto PNG** utilisé pour dessiner les plantes sur la carte ; nouvelles espèces ajoutables
- **Plantes** : fiche avec nom, espèce (référentiel), zone (facultative), position GPS ou carte (facultative), commentaire (facultatif), photo ; liste filtrable par zone
- **Zones & chemins** : zones dessinées sur la carte avec rattachement des plantes, allées traçables
- **Carte du jardin** via le menu ☰ : zoom automatique sur la dernière zone travaillée à la réouverture

## Stack technique

- Application web **statique**, sans framework ni backend : HTML, CSS, JavaScript.
- Cartes : [Leaflet](https://leafletjs.com/) + tuiles OpenStreetMap (CDN).
- Stockage des données : **IndexedDB** dans le navigateur (100 % local, aucune donnée envoyée à un serveur).

## Utilisation

Ouvrir `index.html` dans un navigateur, ou héberger le dossier sur un serveur statique.

Pour héberger gratuitement sur **GitHub Pages** : après fusion sur `main`, aller dans
`Settings > Pages > Build and deployment > Deploy from a branch`, choisir la branche `main`
et le dossier `/ (root)`.

> Les données (plantes, opérations, zones, chemins, référentiels, photos) sont stockées dans le
> navigateur : elles ne sont pas synchronisées entre appareils et sont perdues si les données de
> navigation sont effacées.
