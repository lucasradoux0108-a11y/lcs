# Inventaire de la boutique source

À lire pendant l'analyse initiale, avant toute reconstruction. **Après cet inventaire global, implémenter et contrôler strictement une section à la fois, dans l'ordre source (voir SKILL.md).**

## Périmètre

- Vérifier boutique source, cible et langue désignées par l'utilisateur ; établir un identifiant de mission descriptif et unique.
- Examiner les modèles réellement utilisés : accueil, collections, fiche produit, pages de contenu, recherche, panier, header/footer, menus et pages complémentaires accessibles. Noter les variations produit, marché, appareil et applications.
- Pour chaque page : conserver URL source, titre exact, capture PC/mobile, ordre numéroté **de toutes les sections**, texte visible, images/vidéos, liens, interactions et provenance technique (thème / Shopify / application / inconnue). Faire un premier passage de haut en bas, puis un second de bas en haut ; ouvrir les blocs masqués, changer de variante quand utile, déclencher le scroll et les éléments différés. Ne pas compter uniquement les balises `section` du code : une barre d'annonce ou un widget peut se trouver dans le header, l'app ou un composant flottant.
- Pour chaque section : renseigner **identifiant unique, position et ordre exact**, type, configuration, couleurs, polices, espacements, visuels, animation, affichage mobile, boutons et destination. Ne pas fusionner des sections distinctes. Rechercher explicitement : **announcement bar, bannière défilante/marquee, barre sticky, promotions, carrousel, compte à rebours, tableaux comparatifs, avis, accordéons, pop-up, footer et éléments apparaissant au scroll**. Pour une marquee, relever texte, direction, vitesse, boucle, couleur, espacement, comportement mobile et pause éventuelle.
- **Inventorier chaque image individuellement**, même dans une galerie, une variante, un bandeau, une collection ou une section répétée. Conserver l'URL/fichier source, les utilisations (pages/sections), l'ordre, les dimensions/format, les textes intégrés et les logos visibles. Distinguer les réemplois d'un même fichier sans les compter comme des omissions.
- Relever séparément les contenus dynamiques : variantes, bundles, promotion, stock, avis, upsells, formulaire, panier, notifications, métachamps et paramètres d'applications. Aucune donnée non vérifiée ne doit être inventée.

## Plan d'implémentation Liquid — obligatoire pour chaque mission

À partir du manifeste source, affecter **une section Liquid personnalisée par section visuelle de page, par défaut**, avec un nom cohérent et distinct, ses blocs Shopify si utiles et son emplacement exact dans le template JSON. Associer aux médias, champs de traduction, contrôles PC/mobile et éventuels snippets/styles/scripts partagés. Ne pas enfermer toute une page dans une seule section monolithique si cela empêche l'audit et les corrections indépendantes.

**Workflow :** observer S001 → coder S001 → importer ses médias/texte → contrôler et corriger S001 sur PC et mobile → marquer validé → observer/coder S002, etc. Si une section reste bloquée par un média, noter le blocage, poursuivre les tâches sans dépendance et **revenir la finaliser** ; ne pas l'omettre. Chaque section cible doit être identifiable dans le code, le template et les captures.

**Exceptions techniques :** éléments globaux réutilisables (header, footer, barres fixes, snippets communs), CSS et JS peuvent être mutualisés ; privilégier la fidélité et la maintenabilité, sans création forcée de doublons.

## Garde anti-substitution de composants

Sur chaque section, inventorier le **type de rendu effectivement observé**, sans se fier à son titre ou au nom du module Shopify. Champs obligatoires : `section_id`, `source_url`, `source_capture`, `component_type`, `child_count`, `media_count`, `images_present`, `layout_desktop`, `layout_mobile`, `interaction`, `target_file`, `target_component_type`, `status`.

**Interdictions de mapping :**
- 3 cartes photos d'instructions ≠ 3 cartes texte numérotées ;
- galerie/carrousel photos ≠ tableau comparatif ou paragraphe ;
- 4 cartes de cas avec onglets ≠ accordéons sur le contenu du pack ;
- 5 avis clients en cartes illustrées ≠ un heading + une note ;
- slider avant/après ≠ image fixe ou tableau ;
- image principale manquante ≠ galerie intégrée.

Si le type, le nombre ou l'ordre diffère : marquer `erreur structurelle` et corriger la structure cible avant les petits détails CSS. Conserver les captures sources pour preuve et ne déclarer `présent` que si le composant apparaît réellement dans le DOM/rendu cible. Les médias ne doivent jamais être comptabilisés comme « intégrés » sur la seule présence d'une URL ou d'une balise `img` ; vérifier leur chargement réel.

## Identification obligatoire des sections et sous-blocs — éviter les mauvaises sections

**Aucun codage sur un résumé de la boutique.** Avant de toucher au thème, construire un manifeste de mission (fichier ou tableau réutilisable) contenant, pour chaque élément rendu :
- **ID stable** `S001` (section) et `S001.B01` (bloc), page et URL exactes, position dans l'ordre DOM/rendu, type réel (hero, carousel, cards, avis, FAQ, marquee, etc.), sélecteur ou chemin thème si disponible, capture **propre à cet élément** PC/mobile, texte source exact et médias associés ;
- **Structure vérifiée :** nombre de cartes, colonnes, lignes, images, icônes, boutons et listes, distribution gauche/droite, hiérarchie titre/sous-titre, arrière-plan, bordures, espaces, règles mobile et interactions ; les composants répétés ont un bloc par occurrence ;
- **Correspondance cible :** identifiant section/bloc cible, template/section/snippet ou chemin Liquid/JSON, texte/traduction rattaché, fichiers média rattachés et statut `non commencé / implanté / comparé PC / comparé mobile / validé`.

**Contraintes :** ne jamais confondre deux sections avec le même titre ; conserver l'ordre de toutes les sections, y compris celles du header/footer, modules sticky et applications. Une image d'avis ne devient pas une image de galerie. Une section de 4 cartes reste 4 cartes dans le même ordre. Si la source est inaccessible : état `inconnu`, pas de reconstruction libre déclarée exacte.

Pour toute copie déjà commencée, **faire l'inventaire différentiel immédiatement** : identifier les sections absentes, fusionnées, déplacées, ou les blocs associés à la mauvaise section avant d'ajouter du nouveau code.

## Preuve mesurable du rendu (obligatoire pour chaque mission)

Avant le premier hero, relever le **fond réellement visible**, le header, l'alignement/centre du logo, tailles de textes, polices, boutons et éléments fixes/flottants. Pour chaque composant `Sxxx`, inventorier `selecteur_source`, `selecteur_cible`, `viewport`, `scrollY`, `x/y/width/height`, `font-family/size/weight/line-height`, `color/background`, `position/z-index/top/bottom`, `visible` et preuves de chargement d'images.

**Centrage :** comparer le centre X du logo au centre du viewport, pas simplement `text-align:center`. **Sticky/scroll :** consigner la visibilité et les coordonnées au chargement, après défilement et au retour en haut. **CSS :** distinguer une variable CSS déclarée d'un style réellement calculé ; une variable `--bg` noire n'empêche pas un conteneur Dawn blanc d'être visible.

Voir [controle-rendu.md](controle-rendu.md) et le script d'audit. Une comparaison dépourvue de sélecteurs couvrant les sections réelles ne peut jamais être considérée exhaustive.

## Relevé précis du design — à compléter pour chaque page et composant

- **Palette :** couleurs du fond, texte, liens, titres, badges, CTA, bordures et survols ; relever valeurs HEX/RGB, opacités et variables CSS d'origine lorsqu'accessibles.
- **Typographie :** famille réelle, source du fichier de police si accessible légalement, alternatives de repli, graisses, taille par viewport, line-height, letter-spacing, casse et styles des liens/boutons. Ne pas deviner la police à partir du logo.
- **Géométrie :** largeur max de conteneur, grilles, colonnes, gaps, marges, paddings, hauteurs de header, recadrages médias, ratios, rayon des coins, ombres, séparateurs et espaces entre sections.
- **Responsive :** au minimum desktop et mobile ; relever tablette si la composition change, les points de rupture, les sections masquées/alternées, tailles de texte, ordre des blocs et comportement sticky. Consigner largeur viewport, zoom et date.
- **Comportements :** transitions, carrousels, lazy-load, menus, pop-ups, CTA, variantes, défilement automatique, temporisations et états interactifs.
- **Sources et niveau de certitude :** privilégier les paramètres de thème autorisés, `getComputedStyle`/variables CSS de la page publique et DevTools si disponibles. Sinon noter `estimé depuis capture`, jamais `exact`. Associer chaque valeur à la page/section/état et à la propriété correspondante de la cible.

Pour chaque section, garder un statut indépendant **structure / style / média / copy / interactions / PC / mobile**, plus la provenance du relevé ; la section n'est validée que lorsque les éléments observables concordent.

## Cartographie obligatoire des pages et du tunnel de vente

Avant de développer, naviguer depuis l'URL racine de la source et consigner **les URL et transitions réellement observées** en PC et mobile.

- **Entrée :** contenu de `/`, redirections éventuelles, homepage présente ou non, landing sur le modèle `index`, PDP dans `/products/…`, collection, liens depuis logo/menus.
- **Flux CTA :** pour chaque CTA principal et chaque variante/bundle, consigner : page de départ → action → sélection/ajout → drawer, page panier ou redirection checkout → écran d'arrivée. Tester les états avec panier vide et avec variante choisie, **sans effectuer de commande ni transmettre de données personnelles**.
- **Type de conversion à qualifier :** `cart_page`, `cart_drawer`, `cart_popup`, `checkout_direct`, `express_checkout`, `external_checkout` ou `inconnu/non vérifiable`. Ne pas déduire le type du libellé du bouton : cliquer pour observer. Distinguer étape panier visible et traitement panier technique Shopify en arrière-plan.
- **Pages présentes / absentes :** accueil autonome, collection, fiche produit, menu, FAQ, blog, recherche, contact, avis, compte client, suivi de commande/colis, politiques et liens footer. Indiquer explicitement `absent de la source` quand vérifié : **ne pas créer une page de suivi, une homepage, un menu ou une étape panier visibles par défaut**.
- **Dépendances :** domaine, routes, thème, boutons Liquid/JS, liens `/cart/<variant>:1`, variantes, app, Shopify checkout, activation de paiement accéléré. Vérifier la capacité réelle de reproduction sur la boutique cible ; signaler une limite de checkout natif.
- **Registre de parcours :** chaque état vérifié a son chemin source, son équivalent cible, une capture ou un test, son statut PC/mobile et un écart éventuel. Ne jamais décrire un tunnel comme `checkout direct` sans l'avoir vérifié.

**Exemple de registre — illustration, non vérifié :**

| Entrée | Action | Destination source constatée | Équivalent cible | Statut |
| --- | --- | --- | --- | --- |
| `/` | CTA principal | à constater : panier ou checkout | à implémenter après constat | non testé |

La source décide de la présence ou de l'absence des étapes et pages non obligatoires ; aucune fonctionnalité ne doit être créée par commodité. Les mentions légales nécessaires restent traitées selon le marché cible.

## Tableau de correspondance par mission (modèle — illustration, non vérifié)

| URL | ID / ordre | Section + sous-bloc source | Capture / sélecteur source | Champs texte IDs | Médias IDs | Code/section cible | Contrôle PC+mobile |
| --- | --- | --- | --- | --- | --- | --- | --- |
| /products/exemple | S001.B01 | Galerie, carte 1 | capture à relever / sélecteur à relever | T001 | IMG001 | à établir | non vérifié |

Le tableau est un modèle, **pas une observation réelle**. Remplacer les lignes d'exemple par des données constatées pendant la mission.

## Contrôle d'exhaustivité

Comparer le nombre et l'ordre des sections par page **avant et après construction**. Chaque identifiant source doit correspondre à une section cible, avec état `à créer`, `créée`, `contrôlée PC+mobile` ou `bloquée`. Une section absente (notamment une bannière défilante) doit être ajoutée ou signalée explicitement : ne jamais la retirer de la liste pour faire correspondre les nombres. Marquer comme « inaccessible » chaque élément non consultable au lieu de le reconstituer au hasard. Préciser la date de capture, la langue et le viewport ; les contenus dynamiques peuvent varier.

Pour **chaque image inventoriée**, établir une correspondance source → fichier/URL cible et l'un des trois parcours :

- **Import direct :** image visuelle sans texte à traduire ni logo à remplacer ; récupérer l'original autorisé et l'importer dans Shopify cible sans retouche.
- **À modifier :** texte intégré à localiser ou, si la mission le prévoit, logo d'une autre marque commerciale à remplacer par le logo officiel de la marque cible ; transmettre uniquement cette image pour retouche, puis importer la sortie validée.
- **Récupération difficile :** tester au moins une autre voie accessible et permise (fichier source, HTML/`srcset`, fond CSS, média d'application) avant de conclure à un blocage ; noter chaque essai, son résultat et la raison finale. Ne pas demander de justificatif général de droit : la mission inclut l'attestation d'autorisation de l'utilisateur, non vérifiée indépendamment. Pour les avis illustrés, séparer images, étoiles et textes plutôt que traiter la carte entière comme un seul fichier. Les avis et photos de tiers ne deviennent pas des avis clients de la cible.

En fin de mission, vérifier que **toutes** les images autorisées de chaque page/section/variante sont soit importées (directement ou après retouche), soit clairement signalées comme bloquées après exploration des alternatives permises. Garder leur ordre, placement et ratio.
