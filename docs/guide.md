# Kasa · Guide

[Retour au projet](../README.md) · [Tests navigateur](../qa/README.md)

## Parcourir les annonces au clavier

Sur une carte, placez le focus sur la grande photo. Les flèches gauche et droite changent de vue, Début et Fin rejoignent la première et la dernière photo. Entrée ouvre la fiche sur cette vue. Sur écran tactile, balayez la photo horizontalement, puis touchez-la pour l’ouvrir.

Activez « Liste compacte » près du nombre de résultats. Chaque ligne affiche le titre, le secteur, la note et les commandes de comparaison. Le titre ouvre la fiche à la photo déjà choisie. Revenez aux annonces puis désactivez la liste pour retrouver vos aperçus. Ce choix reste actif pendant la navigation sur le site et disparaît au rechargement. Les liens partagés ne le transmettent pas.

## Économiser les données

Quand le navigateur signale l’économie de données à l’ouverture du site, chaque carte charge uniquement sa photo principale. Sur la carte, ouvrez « Choisir la vue » pour lire les sujets sans charger les images. Choisissez une photo pour la prévisualiser directement et ouvrir la fiche sur cette vue. Sur les fiches, chaque numéro indique aussi le sujet de la photo. Par exemple, choisissez « Cuisine » pour voir la cuisine sans télécharger les autres pièces. Sur grand écran, les légendes complètes restent visibles. Les initiales remplacent les portraits des hôtes.

## Comparer deux logements

Ajoutez `#/?comparer=c67ab8a7&comparer=b9123946` à l’adresse de départ. Les deux annonces mentionnent le Wi-Fi. Seule celle du Canal Saint-Martin précise qu’un parking est disponible.

Pour comparer trois cuisines, ouvrez `#/?comparer=c67ab8a7&comparer=46d188c5&comparer=bc6f7112`, puis « Comparer les photos par pièce » et « Cuisine ». Suivez une photo et revenez au comparatif avec Précédent ou « Retour aux annonces ». Le comparatif retrouve la pièce que vous consultiez. Depuis une photo du comparatif, les liens sous la galerie ouvrent la même pièce dans les autres annonces. Si la vue manque, « Voir la fiche » ouvre le logement sans présumer de la présence de cette pièce.

Si au moins deux annonces montrent la pièce, « Comparer en grand » permet de passer d’une photo à l’autre sans quitter le comparatif. Utilisez les flèches ou balayez l’image. Le compteur indique votre position parmi les photos disponibles. Chaque légende conserve le numéro du logement dans la sélection. Son titre ouvre la fiche sur cette photo. Le retour au catalogue vous ramène à la vignette de la pièce. Échap revient au bouton sans modifier l’adresse ni la photo choisie sur chaque fiche.

Dans le volet des photos, ouvrez « Partager cette vue · Cuisine » puis « Copier le lien ». L’adresse contient les identifiants des logements et `piece=cuisine`. Le destinataire arrive directement sur les cuisines, sans vos filtres. Pour envoyer les mêmes logements avec les photos repliées, choisissez « Partager uniquement ces logements ». Si le navigateur refuse la copie, sélectionnez le lien dans le champ et copiez-le manuellement.

Le panneau ne charge ses images qu’à l’ouverture et reste hors de l’impression. Les nombres indiquent les annonces ayant une photo de la pièce. Une vue manquante ne permet pas de conclure que la pièce n’existe pas. Les vues sont choisies par nom de fichier dans `src/utils/roomViews.js`, indépendamment de l’ordre des photos.

Si vous lancez l’impression depuis la visionneuse, le document contient la fiche ou le comparatif, sans les commandes ni les messages de chargement des photos. La visionneuse reste ouverte à votre retour.

Sur petit écran, appuyez sur un numéro du tableau pour retrouver le titre du logement et suivre sa colonne. Appuyez à nouveau pour retirer le repère. Ce choix reste hors du lien partagé et du document imprimé.

Si les trois places sont prises, ouvrez « Remplacer un choix » sur la carte qui vous intéresse. Sélectionnez le logement à retirer ou appuyez sur Échap pour annuler. La nouvelle annonce prend le même numéro avec la photo affichée. Les filtres restent actifs et le focus revient au bouton « Comparer » de la carte.

Sur le catalogue, « Annuler le retrait » ou « Annuler le remplacement » remet le logement à sa place et conserve les filtres actuels. Si vous avez depuis choisi une autre pièce ou fermé les photos, ce choix est conservé. Vous pouvez revenir sur le dernier changement avant de modifier à nouveau la sélection ou de quitter la page.

Depuis une fiche, « Ajouter au comparatif » retrouve vos filtres et place le focus sur le logement ajouté. Si vous avez déjà trois choix, vous pouvez consulter la sélection intacte ou choisir précisément l’annonce à remplacer. La nouvelle fiche prend sa place et conserve la photo affichée. Le bouton Précédent du navigateur permet de retrouver la fiche avec le comparatif précédent.

Pour retrouver les annonces du comparatif dans les résultats, « Inclure ces logements » élargit la recherche juste assez pour les afficher. Par exemple, avec le 17ᵉ comme point de départ, une sélection dans le 17ᵉ et le 10ᵉ conserve la rive droite. Si les logements sont sur les deux rives, la recherche couvre tous les secteurs. La note et les équipements satisfaits par chaque annonce restent actifs.

Si un arrondissement ou une commune ne donne aucun résultat, le catalogue propose la même rive de Paris ou les communes hors Paris quand cela suffit. Par exemple, à Écouen avec le Wi-Fi, « Hors Paris » retrouve quatre logements. La note et les équipements restent sélectionnés. Après avoir élargi ou réinitialisé la recherche, « Rétablir mes filtres » retrouve les critères précédents et conserve les logements ajoutés ou retirés entre-temps. Ce retour reste disponible jusqu’au prochain changement de filtres et ne figure pas dans le lien partagé.

Les nombres indiquent le résultat de chaque changement. Sur une note ou un équipement déjà sélectionné, la flèche indique combien de logements seraient affichés si vous retiriez seulement ce critère.

Avec une sélection active, le bouton sous les filtres permet de passer directement aux annonces ou aux recherches proches si aucun logement ne correspond. Le comparatif conserve les choix. Si la recherche est vide ou si tous les résultats sont déjà sélectionnés et qu’il reste une place, les suggestions proposent les plus petits changements de filtres permettant d’ajouter un autre logement. Les compteurs précédés de + excluent les annonces du comparatif, y compris celles hors résultats.

Sur un lien de comparaison, les photos des annonces situées sous le tableau attendent que les cartes approchent de l’écran. La grille sans sélection continue à charger ses deux premières cartes immédiatement.

Un lien de recherche ouvert dans le même onglet replace le catalogue en haut de page pour rendre visibles les critères et les éventuels avertissements. Le comparateur garde jusqu’à trois annonces dans le lien, même lorsqu’un filtre masque une carte. Les équipements communs sont regroupés. Les différences qui correspondent à vos filtres apparaissent en premier avec la mention « Votre filtre ». Le lien du comparatif seul et la fiche imprimée omettent cette mention. Le tableau distingue les équipements annoncés de ceux qui ne sont pas renseignés.

Si vous modifiez les filtres après avoir sélectionné un logement, sa fiche dans le comparatif précise ce qui l’écarte des résultats. Une annonce sans mention de parking peut en avoir un. Seule la présence annoncée compte pour le filtre. Pour retrouver les annonces du comparatif dans les résultats, « Inclure ces logements » retire seulement les critères signalés et garde ceux que tous les logements choisis remplissent. Ces indications restent à l’écran et ne figurent pas sur la feuille imprimée.

Le lien « Voir le comparatif » permet de revenir à la sélection depuis une carte. Quand les trois places sont prises, les autres cartes proposent ce lien pour libérer une place. Quand vous passez directement d’une fiche à une autre, Précédent vous ramène au lien utilisé dans les suggestions ou le comparatif. Au retour d’une fiche, le focus rejoint le titre du logement dans la grille ou le comparatif d’origine.

« Placer en tête » déplace le logement choisi au premier rang du comparatif. Les autres gardent leur ordre. Le tableau, les photos par pièce, les liens partagés et la fiche imprimée suivent ce classement. La grille des résultats reste dans son ordre initial.

« Partager uniquement ces logements » fournit un lien dans l’ordre choisi, sans filtres ni paramètres supplémentaires. Sélectionnez le champ pour copier son contenu.

À partir de deux annonces, « Imprimer le comparatif » prépare uniquement la sélection, avec les secteurs, notes, équipements communs et différences. Les numéros relient chaque colonne à son logement.

Sur petit écran, ouvrez « Équipements » pour choisir vos critères. Une fois la liste repliée, les équipements choisis restent visibles sous son titre. Une recherche partagée qui contient des équipements les affiche directement.

## Partager une recherche

Après avoir choisi un secteur, une note ou un équipement, ouvrez « Partager uniquement mes filtres ». Le lien contient uniquement vos critères valides. Les logements du comparatif, la pièce ouverte et les paramètres supplémentaires du lien d’arrivée restent de votre côté.

Quand un lien contient des annonces ou des filtres inconnus, répétés ou en trop, Kasa précise quels choix ont pu être repris. « Garder uniquement les choix valides » corrige le lien en conservant la sélection affichée.

Pour cibler un lieu précis, sélectionnez un arrondissement ou une commune. Ce choix remplace le grand secteur et conserve la note, les équipements et le comparatif. Par exemple, `#/?secteur=paris-11e` retrouve les trois annonces du 11e. Le menu indique les résultats disponibles dans chaque lieu.

Dans « Choisir un lieu », la rubrique « Lieux cités par les hôtes » recherche les mots-clés des annonces. Par exemple, `#/?secteur=lieu-marais` retrouve trois logements dans le 3e et le 11e. La mention d’un lieu ne garantit ni une adresse dans ce quartier ni une distance précise.

« Autres équipements » propose tous les autres critères des annonces, de la baignoire à la climatisation. Le lien `#/?equipement=baignoire` conserve ce choix. Les équipements cochés sont tous requis. Les compteurs de secteur suivent les équipements et le lien conserve les critères, par exemple `#/?secteur=rive-gauche&equipement=wifi`. Les variantes « WIFI » et « Wi-fi » sont regroupées. Le retour navigateur depuis une fiche retrouve la recherche. Les liens Accueil et le logo retrouvent aussi les filtres et le comparatif après un détour par À propos dans le même onglet.

« Frigo » inclut aussi les frigos américains, et « Lit » inclut les lits king size. Les filtres plus précis exigent une mention explicite du modèle. La fiche du logement ne compte chaque équipement qu’une fois.

Le nombre à côté de chaque équipement indique combien de logements affichés en disposent. Les fiches, les filtres et la comparaison emploient les mêmes libellés. La note 5/5 se combine avec le secteur et les équipements. Les anciens liens `secteur=top-rated` ouvrent toujours les annonces cinq étoiles. Si aucun logement ne correspond, le catalogue propose les changements qui retirent le moins de critères possible. Chaque option indique les critères à retirer et le nombre exact de logements disponibles. Le comparatif reste intact.

En bas de fiche, « À découvrir aussi » présente les autres résultats du même arrondissement ou de la même commune qui respectent vos critères. Si aucun autre résultat ne se situe dans ce lieu, la fiche propose jusqu’à trois annonces ayant des mots-clés en commun. Le lieu de chaque annonce et les mots-clés partagés sont indiqués. Les annonces déjà accessibles dans « Dans votre comparatif » ne sont pas répétées.

Quand plusieurs logements sont sélectionnés, ouvrez une fiche du comparatif. En bas de page, « Dans votre comparatif » mène directement aux autres fiches, à la dernière photo consultée. Le retour aux annonces retrouve les filtres et la fiche dans le comparatif.

## Données de démonstration

Les filtres et les suggestions de voisinage suivent le champ `location`. Les titres et descriptions ont été relus et raccourcis. Le texte d’origine de la maison de cinq pièces mentionnait Le Vésinet pour une annonce classée à Arnouville. Celui de l’appartement pour deux mentionnait la rue de Rivoli pour une annonce classée dans le 13e. Ces indications contradictoires ont été retirées des textes et des mots-clés. Les mots-clés désignent aussi des points d’intérêt et ne déterminent pas le secteur. Les secteurs, identifiants, notes, équipements et photos sont inchangés.

## Imprimer une fiche

« Imprimer la fiche » reprend la description et les équipements même si vous les avez repliés. L’index numéroté décrit chaque photo avec un lien vers sa vue et indique celle que vous consultiez. Les liens ne reprennent ni filtres ni comparatif. La fiche reste lisible hors connexion, mais les liens nécessitent l’accès au site.

## Parcourir les photos

Un lien vers une photo inconnue, ambiguë ou mal numérotée ouvre la première vue et affiche une explication.

Lorsque vous maintenez une flèche pour parcourir les photos, la galerie et le lien « Partager cette vue » suivent chaque changement. La barre d’adresse regroupe les changements rapides pour respecter les limites de l’historique du navigateur.

Les 87 photos ont chacune une légende en français. Elle reste lisible sous la galerie et en vue agrandie si le téléchargement échoue. Les miniatures annoncent la scène avant le changement de photo. Le fichier `src/data/photoCaptions.json` associe chaque description au nom du fichier, indépendamment de sa place dans la galerie.

Tab rejoint la photo sélectionnée. Si les vignettes occupent plusieurs lignes, ↑ et ↓ passent à la ligne voisine dans la même colonne, ou à la dernière vue si la ligne est incomplète. Les flèches gauche et droite changent de photo, Début et Fin rejoignent la première et la dernière. Tab permet ensuite de quitter les miniatures.

« Agrandir » montre la photo entière sans recadrage. Parcourez les photos par glissement, avec les boutons ou les flèches du clavier. Échap ferme la vue et conserve la dernière photo dans la fiche et son lien.

Lors du passage à la photo suivante, un message de chargement remplace l’image précédente. Une réponse tardive de cette dernière ne modifie pas la nouvelle photo. Si une photo de la galerie est indisponible, « Recharger la photo » recharge aussi sa miniature sans quitter la fiche ni changer de position. Un seul observateur suit les cartes éloignées et cesse de surveiller une carte dès que ses images sont demandées ou qu’un filtre la retire. Les deux miniatures de la carte permettent de parcourir les photos suivantes et précédentes sans ouvrir la fiche. Une miniature choisie sur la carte reste sélectionnée à l’ouverture de la fiche. Si vous changez de photo ou ouvrez le lien direct d’une photo, la carte et le lien du comparatif retrouvent ce choix à votre retour. Le bouton Précédent retrouve aussi les photos après avoir quitté le site. L’entrée d’historique conserve seulement les positions des photos par annonce. Le lien du comparatif ne les contient pas. Ouvrez « Partager cette vue » pour copier le lien de la photo visible sans les filtres ni les autres paramètres de la visite (`?photo=2`, par exemple). Le lien « Retour aux annonces » retrouve les filtres et le comparatif de la visite.

## Démarrage

Si le démarrage prend plus de trois secondes, un message propose de recharger la page. Vous pouvez aussi attendre. Le lien initial reste intact dans les deux cas.
