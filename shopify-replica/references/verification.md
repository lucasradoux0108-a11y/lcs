# Contrôle de fidélité avant livraison

Comparer **source et cible** sur les mêmes pages, langues, conditions et états d'interface. Contrôle **obligatoire et exhaustif section par section** : ouvrir la source et la cible à largeur équivalente sur desktop puis mobile, faire défiler toute la page, confronter la liste numérotée de l'[inventaire](inventaire.md) aux sections réellement rendues, avec captures côte à côte de chaque section. Tester les états au scroll, éléments différés, carrousels, pop-ups et barres fixes. Une capture seule ne vérifie pas le fonctionnement.

## Gate de preuves techniques source/cible

Lire [controle-rendu.md](controle-rendu.md). Lorsque Playwright est accessible, utiliser [visual-audit.mjs](../scripts/visual-audit.mjs) avec **des sélecteurs observés**, pas inventés. Conserver des captures et un rapport JSON aux mêmes tailles/états de scroll pour chaque section de l'inventaire.

**Écarts bloquants :** mauvaise couleur de fond réelle, logo décentré alors que la source est centrée, typographie ou taille aberrantes, header doublé, mauvaise position/visibilité du sticky, média cassé, section absente ou type de composant remplacé. Si le test ne s'exécute pas ou manque de couverture, marquer `non vérifié`, pas `conforme`.

Contrôler les captures et interactions manuellement même si le rapport technique n'a aucun écart. Une traduction peut modifier la longueur d'une ligne sans justifier un changement non demandé de mise en page.

## Validation progressive section par section — condition avant la suivante

Après la première cartographie globale, traiter les sections dans **l'ordre affiché**. Pour chaque `Sxxx`, exiger :
- Code de la **section Liquid personnalisée** ou association explicite à un composant global légitime, configuration dans le template Shopify et preuve de son rendu réel ;
- Textes liés à leurs champs sources et **images réellement chargées** au bon endroit ;
- Comparaison **source versus cible** au même viewport PC puis mobile, y compris sous-blocs, nombres d'éléments, positions, styles, carrousels et interactions ;
- Correction puis **nouvelle capture/test**, jusqu'à statut `validée PC+mobile` ou `incomplète (dépendance documentée)`.

**Interdit** : faire toute la page d'un coup, remplacer par des composants simplifiés du thème, marquer `fait` après écriture Liquid seule, reporter systématiquement la vérification à la fin. Passer à la section suivante seulement après cette validation ou un blocage réel consigné ; l'audit final global demeure obligatoire.

## Gate de conformité visuelle — impossible de valider une section au mauvais format

**Ordre des tests :**
1. **Présence + ordre :** pour chaque ID de section, retrouver un équivalent à la même position relative au défilement ;
2. **Type de composant :** confirmer `photo_grid`, `case_cards_tabs`, `before_after_slider`, `reviews_with_photos`, `gallery`, `accordion`, etc. **La correspondance du titre ne suffit pas.** Toute substitution de composant = échec.
3. **Structure interne :** mêmes colonnes, nombre de cartes, sous-blocs, emplacements image/texte, boutons, onglets et flèches ;
4. **Médias chargés :** regarder les images réellement rendues : `naturalWidth > 0` quand testable, absence de symbole d'image cassée, ratio et recadrage correspondants ; placeholders et cases noires = échec ;
5. **Texte + style :** traductions littérales exactes autant que la grammaire le permet, mêmes tailles, typographies, couleurs, espaces, fond, bordures ;
6. **Interactivité + responsive :** screenshots PC/mobile au même viewport que la source, slider fonctionnel, liens et états visibles.

**Statuts :** `absent`, `mauvais composant`, `structure à corriger`, `médias manquants`, `copie non conforme`, `non vérifié`, `validé PC+mobile`. **Seul le dernier peut être considéré comme terminé.** Ne pas donner de score 100 % quand une section reste incomplète.

**Exemples typiques d'erreurs :** une section « How it works » 3 photos → cible 3 blocs numérotés sans photos ; un grand visuel comparatif/slider → tableau dans la zone correspondante ; des avis en cartes illustrées → titre/note sans cartes ; galerie principale source illustrée → image cassée/vide sur la cible. Vérifier aussi les grilles avec onglets, visibles sur la source mais parfois absentes au même endroit sur la cible.

## Contrôle anti-reformulation et anti-mauvaise-section — obligatoire

1. **Audit de la structure :** rapprocher chaque `Sxxx` et `Sxxx.Bxx` source du composant cible correspondant. Vérifier le **nombre, le type, l'ordre, le contenu et la place** de chaque bloc (cartes, galerie, colonnes, images, texte, CTA). Un bloc relié à la mauvaise section = **erreur bloquante**, même si le design global se ressemble.
2. **Audit mot à mot des sources :** pour chaque champ `Txxx`, lire le texte exact dans l'inventaire, la traduction associée et le texte effectivement rendu sur la cible. Refuser tout titre, bénéfice, paragraphe ou CTA sans source traçable ; le corriger à partir du **texte source**, non à partir de l'ancienne version libre de Claude. Préserver les variations linguistiques nécessaires, pas les reformulations marketing.
3. **Audit visuel à vues équivalentes :** comparer côte à côte chaque section et sous-bloc sur les mêmes largeurs PC/mobile et mêmes états (scroll, variantes, onglets, interactions) ; relever position, tailles, polices, couleurs, fond, proportions, marges, ratios et images. Corriger, recapturer puis revérifier. Ne pas valider uniquement à partir du code Liquid/CSS ou d'un aperçu global.
4. **Réparation d'une mission déjà avancée :** produire la liste des blocs `absent / mauvais emplacement / mauvais type / réécrit / média erroné / style divergent`, corriger ces blocs, refaire les contrôles PC/mobile, **sans jeter les parties déjà exactes**.
5. **Critère de validation :** `validé` uniquement si la correspondance source-cible est documentée, les champs textuels sont des traductions fidèles et le rendu/interaction ont été contrôlés PC et mobile. Sinon `à corriger`, `non vérifié` ou `exception documentée`. **Ne pas annoncer « boutique 1:1 » sur la base d'une ressemblance ou d'un inventaire non complété.**

## Liste de contrôle

- **Structure :** présence, ordre et nombre de **toutes** les sections inventoriées ; éléments hors corps de page, contenus conditionnels, header, navigation, footer et formulaires. Inclure expressément les **bandeaux défilants/marquee**, barres d'annonce, sections sticky, promos, badges, FAQ, comparatifs, avis et blocs qui apparaissent après scroll. Pour une bannière défilante : vérifier présence, texte traduit, direction, vitesse, continuité de la boucle et rendu mobile.
- **Design :** polices, tailles, épaisseurs, couleurs, marges, espacements, bordures, boutons, alignements, responsive, animations.
- **Textes :** contrôle **champ par champ** sur chaînes sources exactes (ID `Txxx`) et traductions minimales ; titres, promesses, arguments, CTA, FAQ, badges, microtextes, descriptions, métadonnées rattachés à la **bonne section/sous-bloc**, sans reformulation libre ni omission.
- **Médias :** confronter l'inventaire **image par image** à la cible : toutes les images autorisées présentes, ordre/position/association aux variantes respectés, dimensions, recadrage, alt, traductions intégrées, logos de marque remplacés selon la règle validée pour la mission, absence d'altération du produit. Distinguer « import direct », « retouchée puis importée » et « bloquée » ; ne compter comme terminées que celles réellement visibles sur la cible.
- **Tunnel de vente :** tester de bout en bout, sans commande réelle, le point d'entrée, le CTA et chaque variante/bundle : panier plein écran, drawer, modal ou checkout direct exactement comme la source ; vérifier redirections, produits/quantités, retours panier, upsells et paiement express s'ils sont présents. Ne pas ajouter de passage panier qui n'existe pas sur la source, ni le supprimer s'il existe.
- **Pages présentes ou absentes :** homepage (ou absence de homepage), collections, fiche produit, recherche, blog, FAQ, compte, page de suivi/colis, menu et liens footer ; détecter toute page de suivi ou fonctionnalité facultative ajoutée sans correspondance source. Préserver les obligations légales et les pages techniques imposées.
- **Technique :** liens, scripts, applications, formulaires, temps de chargement raisonnables et erreurs visibles. Ne pas présumer de l'égalité d'une application ou d'un checkout à partir du seul code de thème.
- **Sécurité de diffusion :** cible en non publié, aucune modification accidentelle de la source ou de données production partagées.

## Méthode de validation obligatoire

1. **Inventaire source :** attribuer un identifiant à chacune des sections de chaque page, y compris bannières et éléments flottants ; conserver capture et comportement attendu (PC/mobile).
2. **Correspondance cible :** pour chaque identifiant, pointer la section cible et marquer `non réalisée`, `à corriger`, `contrôlée PC`, `contrôlée mobile`, `validée PC+mobile` ou `bloquée et signalée`.
3. **Deuxième passage visuel :** refaire le scroll intégral de haut en bas **et de bas en haut** sur la cible et la source, comparer ordre, nombre et rendu ; déclencher les animations et tester les interactions.
4. **Seuil de livraison :** vérifier aussi le tunnel en PC+mobile, la présence/absence des pages et l'absence d'étape supplémentaire ; ne déclarer la réplication complète que si toutes les sections autorisées ont le statut `validée PC+mobile` et le parcours vérifié. Toute section manquante reste un écart ouvert, même si Shopify n'affiche aucune erreur. Fournir à l'utilisateur une liste précise des exceptions restantes.

## Preuve de fidélité par composant

Pour chaque section identifiée, comparer PC et mobile à largeur et état d'interface similaires : style calculé quand disponible (couleurs, famille et graisse de police, taille, interlignage, largeur, espaces, bordures, ombres), capture, ordre des composants, image utilisée, interactions. Vérifier également l'état tablette lorsqu'un breakpoint change le rendu.

Tracer les différences **source → cible → correction → nouvelle vérification**. Si un font ou asset propriétaire est inaccessible ou non réutilisable, indiquer la substitution légitime et l'écart visuel plutôt que prétendre à une identité. Ne donner ni score de précision inventé ni statut « 100 % » quand des écarts restent ouverts.

## Registre des écarts (modèle — illustration, non vérifié)

| Page/section | Vue | Écart observé | Importance | Cause | Correctif / blocage | État |
| --- | --- | --- | --- | --- | --- | --- |
| produit/galerie | mobile | visuel non traduit | élevée | sortie absente | passation d'image | à corriger |

Importance : `bloquant`, `élevée`, `mineure`. État : `à corriger`, `corrigé et revérifié`, `bloqué et signalé`. Ne pas inventer de score global de fidélité. Remettre à l'utilisateur un lien d'aperçu, la couverture testée, les différences persistantes et les décisions attendues. Publication uniquement sur validation explicite.
