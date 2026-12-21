# Médias et passation d'images Claude ↔ ChatGPT

## Objectif

Traduire **uniquement les textes présents dans les visuels** dont la réutilisation est autorisée, en gardant le produit, la composition, la lumière, le cadrage, les couleurs, le logo, le fond, le ratio, les dimensions et l'ordre d'affichage. Préférer les fichiers éditables/calques lorsque disponibles ; une retouche générative peut introduire des différences et requiert une vérification visuelle.

## Routage exhaustif des images

Claude détecte et classe **toutes les images** de la boutique source autorisées à être réutilisées ; il ne transmet à ChatGPT **que celles qui nécessitent une modification** :

1. **Visuel sans texte à traduire et sans logo à remplacer :** Claude récupère et importe directement le fichier dans la boutique Shopify cible sans le passer à ChatGPT, puis vérifie l'emplacement, l'ordre et le rendu.
2. **Visuel avec texte dans une langue différente de la cible :** Claude extrait l'original et le place dans la passation ChatGPT pour traduction fidèle, puis importe la version finale contrôlée.
3. **Visuel contenant un logo d'une autre marque, si la mission prévoit le remplacement par le logo officiel de la marque cible :** même passation pour remplacement, **y compris si aucun texte n'a besoin de traduction**.
4. **Visuel réellement inaccessible ou usage explicitement interdit :** état bloqué avec cause et solutions de repli, sans contournement d'accès ni image inventée. Ne pas classer `bloqué` pour le seul motif de ne pas avoir demandé de prouver les droits : l'autorisation est déclarée par l'utilisateur au lancement de la mission.

La liste complète et la correspondance source → cible sont suivies dans [inventaire.md](inventaire.md). Le manifeste de passation ci-dessous contient seulement les visuels **à retoucher**, pas les fichiers déjà importés tels quels.

## Traitement continu, média par média

À chaque découverte d'un média, créer un identifiant stable reliant URL source, pages/sections/variantes, format, dimensions, ratio, résolution, statut des droits, besoin de retouche et destination Shopify. Dédupliquer les fichiers réellement identiques sans perdre leurs multiples utilisations. Consigner original, destination, nom final et preuve d'intégration.

**Route A — Direct :** image autorisée sans texte/logo à modifier → récupérer la meilleure résolution réellement accessible → garder l'original → importer dans la cible et contrôler sur PC/mobile. Ne dépend pas de ChatGPT.

**Route B — ChatGPT :** image autorisée comportant du texte à localiser ou une modification de branding demandée → préparer original + instruction ciblée « ne changer que… » + texte traduit exact + logo officiel fourni + taille/ratio → lot de passation → récupérer le rendu réellement produit → vérifier orthographe, couleurs, composition, produit, ratio et fichiers → importer. En cas de perte de qualité ou de texte erroné, corriger puis recontrôler.

**Route C — Difficile :** identifier l'obstacle et poursuivre les pistes autorisées ci-dessous, plutôt que renoncer au premier échec. Continuer les autres éléments pendant la recherche ; ne pas fabriquer un original manquant. Les vidéos, GIF, SVG et fonds CSS sont des médias distincts à inventorier et à traiter avec l'outil adéquat.

**Points de contrôle :** nombre d'images uniques et nombre d'utilisations source/cible, ordre de galerie, association des variantes, recadrage, alt, rendu mobile/PC. Un fichier enregistré sur GitHub n'est pas une image importée sur Shopify. Pas de contenu fictif ni d'avis client importé depuis un concurrent.

## Si une image est difficile à récupérer

Ne pas répondre « impossible » après un seul téléchargement échoué. Identifier d'abord si le contenu est une image autonome, une image lazy-load, un fond CSS, un média d'application, une vignette de variante ou une **section HTML composée d'images et de textes distincts**. Puis essayer, selon les accès et autorisations réels :

1. **Source officielle accessible :** exporter/récupérer les médias via les fichiers, le thème ou l'API Shopify de la boutique source lorsque Claude dispose d'un accès autorisé ; privilégier le fichier d'origine.
2. **Page publique accessible :** inspecter les liens d'images effectivement servis au navigateur (balises `img`, `picture`, `srcset`, `data-src` de lazy-loading, styles `background-image`, médias de l'application), et les URL de CDN publiques exposées par la page. Charger les variantes d'écran et le contenu lazy-load avant de conclure à une absence. N'utiliser que les contenus réutilisables avec autorisation.
3. **Section composite :** pour une section d'avis comme des cartes avec photo, étoiles et texte, récupérer séparément **la structure, la photo et les champs textuels** au lieu de chercher une seule image qui contiendrait tout. Recréer la présentation en sections Shopify avec des données clients authentiques et des photos autorisées ; ne pas afficher les avis de tiers comme des avis de la boutique cible.
4. **Original introuvable mais page visible :** conserver une capture comme **référence de mise en page**, ou comme source de retouche uniquement si les droits d'usage de son contenu sont établis. Demander le fichier source ou un accès approprié pour une image publiable de qualité suffisante.
5. **Après les essais :** inscrire dans l'inventaire les méthodes tentées, résultats, URL/source observée, qualité et obstacle restant. Ne déclarer bloqué qu'avec une cause précise. Ne jamais contourner authentification, CAPTCHA, contrôle d'accès, DRM ou absence de droits.

Ces voies de secours réduisent les échecs techniques mais ne garantissent pas que chaque original soit accessible ou légalement réutilisable.

## Logos de marque (optionnel par mission)

Quand la mission prévoit explicitement le remplacement de logos tiers par le logo officiel de la **marque cible désignée**, détecter aussi les logos d'autres **marques commerciales** dans les visuels à traduire et les **remplacer automatiquement**. Conserver autant que possible position, taille, proportions, transparence et intégration graphique. Ne pas toucher à un logo déjà celui de la marque cible. Ne pas fabriquer un logo officiel de mémoire : récupérer l'asset officiel auprès des fichiers autorisés ou demander le fichier s'il manque. Ne pas traiter les marques de certification, de paiement ou de plateforme comme des logos concurrents à effacer ; signaler les ambiguïtés. Cette règle ne s'applique pas automatiquement : elle doit être validée explicitement pour la mission.

Ajouter dans le manifeste, pour chaque image concernée, l'identité du logo détecté et le nom du fichier officiel de remplacement. Vérifier après retouche que tout logo de marque concurrent a disparu, sans modifier les autres éléments du visuel. Appliquer uniquement aux médias dont la réutilisation/modification est autorisée.

## Pendant l'inventaire par Claude

1. Énumérer chaque image, sa page/section, son ordre, ses dimensions et son format ; noter s'il existe du texte intégré.
2. Garder les originaux intacts. Extraire le texte avec relecture visuelle, préciser la langue cible et le texte traduit proposé sans inventer de claim.
3. Préparer seulement les images réellement **à retoucher** (traduction et/ou remplacement de logo validé pour la mission), en consignant l'autorisation déclarée avec la mission (sans demander de justificatif), la taille des fichiers et l'absence de données client ; appliquer les restrictions d'usage explicitement constatées.
4. Pour une mission activée, utiliser par convention :
   - `ressources/shopify-replica/<id-mission>/manifest.md` (état et identifiants) ;
   - `ressources/shopify-replica/<id-mission>/sources/<id-image>.<ext>` (originaux) ;
   - `ressources/shopify-replica/<id-mission>/traduits/<locale>/<id-image>.<ext>` (sorties).
   Créer ces chemins uniquement pendant la mission, avec index de ressources si nécessaire. Ne pas verser de masse d'assets inutiles ; employer un stockage partagé autorisé pour les gros médias et référencer leur emplacement sans secrets.
5. Enregistrer le manifeste et les fichiers autorisés sur `main`, confirmer leur existence, puis indiquer à l'utilisateur : « Images à traduire prêtes ; demande à ChatGPT de traiter la mission <id-mission>. » Continuer les tâches sans dépendance ; ne pas prétendre contacter ChatGPT directement.

## Manifeste de passation (modèle — illustration, non vérifié)

| ID | Page/section | Fichier source | Langue | Texte source exact | Texte cible | Sortie | État | Contrôle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| image-001 | produit/galerie | sources/image-001.png | de | Original | Übersetzung | traduits/de/image-001.png | à traduire | non testé |

États autorisés : `à traduire`, `en cours`, `à corriger`, `prêt pour Claude`, `intégré et vérifié`, `bloqué`. Le modèle ne correspond à aucun vrai fichier.

## Format opératoire d'une passation

Préparer un lot minimal dans le manifeste : `mission_id`, marché et langue, ID média, nom du fichier source, page et section, URL/provenance, dimensions, droits, texte source et traduction définitive, modification de logo applicable, fichier attendu, statut. Ajouter un bref prompt de retouche qui identifie **ce qui doit changer** et **ce qui doit rester strictement identique**.

Avant de demander l'intervention de l'utilisateur, valider que les images sources existent réellement et sont lisibles par l'autre outil. Si ChatGPT ne peut pas recevoir automatiquement ces images, générer une liste compacte des pièces jointes nécessaires ; une seule demande groupée suffit. Pendant la passation, Claude continue code, thèmes et vérifications sans dépendance, puis reprend à partir des IDs prêts. Ne marquer aucune sortie `prête` sans fichier accessible et contrôle.

## Intervention de ChatGPT

- L'utilisateur demande à ChatGPT de traiter l'identifiant ; ChatGPT consulte le manifeste et récupère les **images effectivement accessibles** depuis GitHub ou les pièces jointes.
- Effectuer la retouche des images avec les outils réellement disponibles ; vérifier dimensions, texte complet, accents, lisibilité, composition, présence du produit, transparence et logo. Faire les corrections utiles.
- Renvoyer les fichiers finals via GitHub sur `main` **si l'outil permet effectivement la lecture/écriture binaire** ; autrement fournir les fichiers à l'utilisateur pour dépôt/partage. Mettre le manifeste à jour seulement quand les fichiers sont réellement accessibles. Marquer `prêt pour Claude` après contrôle, pas avant.
- L'utilisateur invite ensuite Claude à reprendre ; Claude télécharge les versions finales, vérifie la correspondance et les intègre dans le thème non publié. Marquer `intégré et vérifié` après capture de la cible. Les images classées en **import direct** ne doivent pas attendre cette passation.

## Limites

Aucun canal de message direct entre deux conversations Claude et ChatGPT n'est supposé ; aucune surveillance automatique du dépôt n'est mise en place. Si GitHub ne transfère pas correctement un binaire, demander une pièce jointe ou un lien autorisé. Les vidéos, animations, très grands fichiers et images difficiles à retoucher peuvent nécessiter une autre méthode ou une validation manuelle. Ne jamais publier une image non relue.
