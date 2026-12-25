# Kasa · Tests navigateur

[Retour au projet](../README.md)

Installez les dépendances du projet comme indiqué dans le README principal. Lancez les commandes suivantes à la racine du dépôt avec Node.js 24. Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
npm run build
node qa/browser.cjs
```

Le parcours réduit les animations par défaut. Pour tester avec les animations habituelles, lancez `node qa/browser.cjs chromium --motion`. Dans les deux modes, le test change aussi la préférence en cours de navigation et vérifie la transition de la carte de logement.

Pour contrôler aussi l’accessibilité de dix écrans, dont la liste compacte et le comparatif en grand, à chacune des deux largeurs, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

La grille affiche une, deux et trois colonnes à 320, 768 et 1366 px. Le parcours vérifie que la photo principale peut commencer à charger juste avant l’entrée de la carte dans la fenêtre. Les vues secondaires attendent que la carte apparaisse. Le test de la liste compacte contrôle les 40 liens et boutons du catalogue initial, l’absence d’images dans la liste, la hauteur du contenu, la conservation de la photo au retour et le remplacement d’un choix au clavier.

Le parcours simule un presse-papiers disponible puis un refus d’accès. Il vérifie que le lien reste sélectionnable à la main sans toucher au presse-papiers de la machine.

Avec `navigator.connection.saveData` activé avant le chargement, le test ouvre directement la troisième photo. Il vérifie que seule cette image est demandée, puis que la flèche droite déclenche le chargement de la quatrième. Il contrôle aussi l’absence de miniatures et de portraits dans le catalogue.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le comparatif de trois logements et pour une fiche individuelle avec les panneaux repliés. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test double aussi la taille de police racine et vérifie que le tableau des différences entre trois logements ne provoque pas de défilement horizontal.

Chaque moteur vérifie aussi un parcours tactile à 360 px. Pour exécuter ce parcours seul, lancez `node qa/browser.cjs webkit --touch` ou remplacez `webkit` par `chromium` ou `firefox`. Firefox simule les gestes sur une fenêtre de bureau. Chromium et WebKit utilisent la fenêtre mobile émulée. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels.
