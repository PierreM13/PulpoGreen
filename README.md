# PulpoGreen

Webapp personnelle pour entretenir mon jardin.

## Fonctionnalités

- **Journal des opérations** (page principale) : opérations liées aux plantes, **filtrables par zone, saison, mois et millésime (année)**, groupées par **mois ou saison** ; **case Fait/À faire** par opération et **duplication annuelle** en un clic pour l année suivante (statut « À faire », sans doublon) ; **export Excel (.xlsx) de toutes les données** (textes UTF-8 natifs, accents préservés dans Excel et Google Sheets)
- **Sauvegarde / restauration** (menu ☰) : export ZIP complet (classeur Excel de toutes les tables + photos et pictos) et import pour restaurer un backup
- **Types d'opérations enrichissables** : liste déroulante (arrosage, taille, binage, bouillie bordelaise...) ; nouveaux types ajoutables dans **Référentiels**
- **Référentiel d'espèces enrichissable** : pré-rempli avec **20 espèces méditerranéennes** (lavande, romarin, olivier, figuier...) chacune avec son **picto PNG** utilisé pour dessiner les plantes sur la carte ; nouvelles espèces ajoutables
- **Plantes** : fiche avec nom, espèce (référentiel), zone (facultative), position GPS ou carte (facultative), commentaire (facultatif), photo via deux boutons sur mobile : 📷 prise directe à la caméra ou 📁 choix dans la galerie ; liste filtrable par zone
- **Zones & chemins** : zones dessinées sur la carte avec rattachement des plantes, **photo de zone** (📷 prise directe à la caméra ou 📁 galerie, incluse dans les sauvegardes), allées traçables, **édition des nœuds des zones et des chemins** (déplacement, ajout, enregistrer/annuler) avec barre d'édition compacte en bas d'écran
- **Carte du jardin** via le menu ☰ : zoom automatique sur la dernière zone travaillée à la réouverture, **fond plan ou photo aérienne** (Esri, commutation par bouton, choix mémorisé)
- **Fiches harmonisées** : en-tête avec picto sur chaque dialogue (picto PNG de l espece ou emoji de secours 🌿 / 📐 / 🛤️ / 🗺️, affiché uniquement si la plante n a pas de photo pour éviter le doublon), fermeture par croix ✕ en haut à droite de la fiche, barre d actions unique et compacte en bas (＋ Opération / Modifier / Supprimer), icône de type sur chaque opération, pictos dans toutes les listes
- **Plans topographiques géoréférencés** : importez un plan (relevé topo) et calez-le sur la carte en **2 points de recalage** pour le superposer aligné avec la réalité ; image agrandissable avec zoom, points recalables individuellement, marqueur déplaçable sur la carte ; affichage/masquage/suppression, inclus dans les sauvegardes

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

## Version desktop (Electron)

La version web reste hébergée sur GitHub Pages. Une version desktop est aussi disponible pour
**Windows, macOS et Linux**, **sans serveur** :

```bash
npm install
npm run desktop   # lance l'application de bureau
npm run dist      # génère les installateurs (electron-builder)
```

- Les données sont stockées **localement dans SQLite** (fichier `pulpogreen.db` dans le profil
  utilisateur), via sql.js (SQLite en WebAssembly, aucune compilation native requise)
- Pour construire les installateurs Windows (.nsis) et macOS (.dmg), lancez `npm run dist` sur les
  machines correspondantes
- **Migration depuis la version web** : page **Sauvegarde** → exportez la sauvegarde (ZIP) sur le
  web, puis importez-la sur le desktop (les données et photos sont restaurées dans SQLite)
- La carte a besoin d'Internet pour les tuiles OpenStreetMap ; le reste fonctionne hors ligne
