# Kasa

Catalogue de locations réalisé pour le parcours Développeur d’application JavaScript React d’OpenClassrooms. L’accueil affiche les annonces, chaque fiche regroupe la galerie et les informations du logement, et la page À propos présente les engagements de Kasa.

[Voir la démo](https://drgyz.github.io/kasa/)

Si le démarrage prend plus de trois secondes, un message propose de recharger la page. Vous pouvez aussi attendre. Le lien initial reste intact dans les deux cas.

## Démarrer

Avec Node.js 24 et npm, depuis la racine du dépôt :

```sh
npm ci
npm run dev
```

Vite sert l’application sous `/kasa/`. Les annonces proviennent de `src/data/logements.json` et les photos de logements sont hébergées par OpenClassrooms. Une icône locale remplace les images distantes indisponibles. Les deux bannières locales utilisent des WebP adaptés à la largeur de l’écran.

Un lien vers une photo inconnue, ambiguë ou mal numérotée ouvre la première vue et affiche une explication.

Lorsque vous maintenez une flèche pour parcourir les photos, la galerie et le lien « Partager cette vue » suivent chaque changement. La barre d’adresse regroupe les changements rapides pour respecter les limites de l’historique du navigateur.

## Comparer deux logements

Ajoutez `#/?comparer=c67ab8a7&comparer=b9123946` à l’adresse de départ. Les deux annonces mentionnent le Wi-Fi. Seule celle du Canal Saint-Martin précise qu’un parking est disponible.

![Équipements communs et différences entre deux appartements parisiens](docs/screenshots/comparatif.png)

Depuis une fiche, « Ajouter au comparatif » retrouve vos filtres et place le focus sur le logement ajouté. Si vous avez déjà trois choix, vous pouvez consulter la sélection intacte ou choisir précisément l’annonce à remplacer. La nouvelle fiche prend sa place et conserve la photo affichée. Le bouton Précédent du navigateur permet de retrouver la fiche avec le comparatif précédent.

Les nombres indiquent le résultat de chaque changement. Sur une note ou un équipement déjà sélectionné, la flèche indique combien de logements seraient affichés si vous retiriez seulement ce critère.

Avec une sélection active, le bouton sous les filtres permet de passer directement aux annonces ou aux recherches proches si aucun logement ne correspond. Le comparatif conserve les choix.

Sur un lien de comparaison, les photos des annonces situées sous le tableau attendent que les cartes approchent de l’écran. La grille sans sélection continue à charger ses deux premières cartes immédiatement.

Le comparateur garde jusqu’à trois annonces dans le lien, même lorsqu’un filtre masque une carte. Les équipements communs sont regroupés. Le tableau distingue les équipements annoncés de ceux qui ne sont pas renseignés.

Si vous modifiez les filtres après avoir sélectionné un logement, sa fiche dans le comparatif précise ce qui l’écarte des résultats. Une annonce sans mention de parking peut en avoir un. Seule la présence annoncée compte pour le filtre. Pour retrouver les annonces du comparatif dans les résultats, « Inclure ces logements » retire seulement les critères signalés et garde ceux que tous les logements choisis remplissent. Ces indications restent à l’écran et ne figurent pas sur la feuille imprimée.

Le lien « Voir le comparatif » permet de revenir à la sélection depuis une carte. Quand les trois places sont prises, les autres cartes proposent ce lien pour libérer une place. Au retour d’une fiche, le focus rejoint le titre du logement dans la grille ou le comparatif d’origine.

« Partager uniquement ces logements » fournit un lien dans l’ordre choisi, sans filtres ni paramètres supplémentaires. Sélectionnez le champ pour copier son contenu.

À partir de deux annonces, « Imprimer le comparatif » prépare uniquement la sélection, avec les secteurs, notes, équipements communs et différences. Les numéros relient chaque colonne à son logement.

Sur petit écran, ouvrez « Équipements » pour choisir vos critères. Une fois la liste repliée, les équipements choisis restent visibles sous son titre. Une recherche partagée qui contient des équipements les affiche directement.

## Partager une recherche

Quand un lien contient des annonces ou des filtres inconnus, répétés ou en trop, Kasa précise quels choix ont pu être repris. « Garder uniquement les choix valides » corrige le lien en conservant la sélection affichée.

Pour cibler un lieu précis, sélectionnez un arrondissement ou une commune. Ce choix remplace le grand secteur et conserve la note, les équipements et le comparatif. Par exemple, `#/?secteur=paris-11e` retrouve les trois annonces du 11e. Le menu indique les résultats disponibles dans chaque lieu.

« Autres équipements » propose tous les autres critères des annonces, de la baignoire à la climatisation. Le lien `#/?equipement=baignoire` conserve ce choix. Les équipements cochés sont tous requis. Les compteurs de secteur suivent les équipements et le lien conserve les critères, par exemple `#/?secteur=rive-gauche&equipement=wifi`. Les variantes « WIFI » et « Wi-fi » sont regroupées. Le retour navigateur depuis une fiche retrouve la recherche. Les liens Accueil et le logo retrouvent aussi les filtres et le comparatif après un détour par À propos dans le même onglet.

Le nombre à côté de chaque équipement indique combien de logements affichés en disposent. Les fiches, les filtres et la comparaison emploient les mêmes libellés. La note 5/5 se combine avec le secteur et les équipements. Les anciens liens `secteur=top-rated` ouvrent toujours les annonces cinq étoiles. Si aucun logement ne correspond, le catalogue propose les changements qui retirent le moins de critères possible. Chaque option indique les critères à retirer et le nombre exact de logements disponibles. Le comparatif reste intact.

En bas de fiche, « À découvrir aussi » présente les autres résultats du même arrondissement ou de la même commune qui respectent vos critères. Les annonces déjà accessibles dans « Dans votre comparatif » ne sont pas répétées.

Quand plusieurs logements sont sélectionnés, ouvrez une fiche du comparatif. En bas de page, « Dans votre comparatif » mène directement aux autres fiches, à la dernière photo consultée. Le retour aux annonces retrouve les filtres et la fiche dans le comparatif.

## Parcourir les photos

Les 87 photos ont chacune une légende en français. Elle reste lisible sous la galerie si le téléchargement échoue. Les miniatures annoncent la scène avant le changement de photo. Le fichier `src/data/photoCaptions.json` associe chaque description au nom du fichier, indépendamment de sa place dans la galerie.

La galerie conserve la même rangée de commandes et les mêmes miniatures lors du passage entre ordinateur et mobile. Tab rejoint la photo sélectionnée. Les flèches gauche et droite changent de photo, Début et Fin rejoignent la première et la dernière. Tab permet ensuite de quitter les miniatures.

« Agrandir » montre la photo entière sans recadrage. Parcourez les photos par glissement, avec les boutons ou les flèches du clavier. Échap ferme la vue et conserve la dernière photo dans la fiche et son lien.

Lors du passage à la photo suivante, un message de chargement remplace l’image précédente. Une réponse tardive de cette dernière ne modifie pas la nouvelle photo. Si une photo de la galerie est indisponible, « Recharger la photo » recharge aussi sa miniature sans quitter la fiche ni changer de position. Un seul observateur suit les cartes éloignées et cesse de surveiller une carte dès que ses images sont demandées ou qu’un filtre la retire. Les deux miniatures de la carte permettent de parcourir les photos suivantes et précédentes sans ouvrir la fiche. Une miniature choisie sur la carte reste sélectionnée à l’ouverture de la fiche. Si vous changez de photo ou ouvrez le lien direct d’une photo, la carte et le lien du comparatif retrouvent ce choix à votre retour. Le bouton Précédent retrouve aussi les photos après avoir quitté le site. L’entrée d’historique conserve seulement les positions des photos par annonce. Le lien du comparatif ne les contient pas. Ouvrez « Partager cette vue » pour copier le lien de la photo visible sans les filtres ni les autres paramètres de la visite (`?photo=2`, par exemple). Le lien « Retour aux annonces » retrouve les filtres et le comparatif de la visite.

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

## Parcours navigateur facultatif

Avec Node.js 24, depuis la racine du dépôt, Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
npm run build
node qa/browser.cjs
```

Pour contrôler aussi l’accessibilité de quatre écrans à chaque largeur de bureau, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le comparatif de trois logements. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test utilise les fichiers locaux. Chromium vérifie aussi un parcours tactile émulé à 360 pixels de largeur. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels.
