# Kasa

Catalogue de locations réalisé pour le parcours Développeur d’application JavaScript React d’OpenClassrooms. L’accueil affiche les annonces, chaque fiche regroupe la galerie et les informations du logement, et la page À propos présente les engagements de Kasa.

[Voir la démo](https://drgyz.github.io/kasa/) · [Guide détaillé](docs/guide.md) · [Tests navigateur](qa/README.md)

![Filtres et galeries de trois logements parisiens côte à côte](docs/screenshots/accueil.jpg)

## Démarrer

Depuis la racine du dépôt, utilisez Node.js 24 et npm.

```sh
npm ci
npm run dev
```

Vite sert l’application sous `/kasa/`. Les annonces proviennent de `src/data/logements.json` et les photos de logements sont hébergées par OpenClassrooms. Si le téléchargement échoue, la carte affiche la description de la photo principale. Une icône locale remplace les miniatures indisponibles. L’accueil utilise une illustration SVG de Paris. La photo de la page À propos est servie en WebP adapté à la largeur de l’écran.

## Comparer deux logements

Ajoutez `#/?comparer=c67ab8a7&comparer=b9123946` à l’adresse de départ. Les deux annonces mentionnent le Wi-Fi. Seule celle du Canal Saint-Martin précise qu’un parking est disponible.

![Équipements communs et différences entre deux appartements parisiens](docs/screenshots/comparatif.png)

Choisissez une autre photo sur la carte, puis ouvrez la fiche. La galerie reprend sur cette vue. Vous pouvez partager la photo seule ou les logements retenus, sans les autres filtres.

Ouvrez « Comparer les photos par pièce » pour voir les cuisines, les coins repas, les couchages, les séjours ou les sanitaires. Chaque photo mène à sa place dans la galerie de l’annonce. « Partager cette vue » ouvre directement les photos de la pièce choisie, sans transmettre vos filtres. Le lien du comparatif général garde les photos repliées. Ouvrez une pièce avant d’imprimer pour ajouter sa photo sous chaque logement. Repliez les photos pour imprimer uniquement les caractéristiques.

![Trois cuisines dans le comparatif](docs/screenshots/pieces.jpg)

## Structure du projet

- `src/pages/` et `src/router/` définissent les vues et la navigation.
- `src/components/` contient les cartes, la galerie et les sections repliables.
- `src/styles/` regroupe les styles Sass.

Les polices variables Plus Jakarta Sans, JetBrains Mono proviennent de Fontsource 5.3.1 (sous-ensemble latin). Les fichiers WOFF2 et leurs licences SIL OFL 1.1 sont dans `public/fonts/`. Le navigateur charge les polices depuis le site.

## Vérifier en local

```sh
npm run verify
npm run preview
```

`verify` exécute ESLint, les tests Vitest et le build Vite. Les tests ouvrent les fiches via le routeur et couvrent la boucle de la galerie, le cas d’une seule photo et la redirection d’un identifiant inconnu.

Le workflow GitHub Actions exécute la même vérification sur `main` puis publie l’artefact `dist/` sur GitHub Pages. Les routes utilisent un hash pour permettre l’ouverture directe des fiches sur l’hébergement statique.
