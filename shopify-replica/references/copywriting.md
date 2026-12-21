# Traduction fidèle du copywriting

À lire pour les textes de page, blocs de thème, annonces, menus, produits et éléments traduisibles.

## Règle de traduction stricte

**TRA-DUC-TEUR, PAS COPYWRITER.** Claude **ne doit jamais écrire une nouvelle version commerciale**. Aucune instruction vague « réécrire dans le même esprit », « améliorer pour le pays », « traduire naturellement en adaptant le marketing » ne doit conduire à un autre texte. Si la mission porte sur une reproduction 1:1, **on conserve le texte source et on change seulement sa langue**.

**Méthode obligatoire par chaîne :**
1. Extraire du site source le texte visible **exact, caractère par caractère**, avec `URL + Sxxx.Bxx + champ + ordre + provenance (DOM, fichier, capture)`. Ne **jamais** traduire depuis un résumé, un plan de page inventé ou une copie déjà réécrite par Claude.
2. Produire **une seule traduction minimale** de chaque chaîne dans la langue cible, avec même intention précise, même quantité d'informations, même ordre des arguments, titre au même endroit, même CTA et même découpage en lignes/listes. Corriger uniquement syntaxe/accords/idiomes indispensables pour être compréhensible ; **pas de synonymes marketing créatifs, CTA alternatifs, titres nouveaux ou fusion de deux paragraphes**.
3. **Contrôle de conservation :** chiffres, prix, dates, remises, pourcentages, noms/valeurs produit, garantie, unités, références, nombre de puces, questions/réponses et ordre inchangés sauf exception spécifiquement validée pour la mission ou obligation applicable. Ne pas inventer de faux témoignages, résultats ou certifications. Une traduction grammaticale peut changer la longueur/ponctuation, **pas les faits ni la promesse**.
4. Injecter le texte traduit **dans le même sous-bloc ID et le même champ**, sans déplacer les titres, avis, microtextes ou CTA dans une autre section. Reprendre le copywriting source de nouveau quand le texte cible a été inventé ; ne pas retoucher l'original en mode « optimisation ».
5. Contrôle final source ↔ traduction ↔ Shopify réellement rendu. Toute chaîne manquante, mélangée avec une autre section, tronquée ou réécrite = `à corriger`. Ne pas valider sur la seule présence d'espagnol/français sur le site.

**Registre de traduction (modèle — illustration, non vérifié) :**

| ID | URL / Section / Bloc | Champ | Texte source exact | Traduction cible | Emplacement cible | Statut |
| --- | --- | --- | --- | --- | --- | --- |
| T001 | /products/exemple / S001.B01 | button.label | à relever littéralement | à traduire sans réécrire | à identifier | non vérifié |

Tout texte sans ID source et sans emplacement exact reste non validé. Pour les textes juridiques, allégations et contenus dont la reprise n'est pas permise, noter explicitement l'exception et le traitement autorisé ; ne pas maquiller une réécriture en traduction fidèle.

## Correspondance obligatoire

Pour chaque champ, conserver dans un inventaire de mission : page, section, identifiant ou sélecteur, texte original exact, langue d'origine, traduction cible, emplacement Shopify et statut de relecture.

- Traduire **chaque texte exact** dans la langue cible, dans le même champ, ordre et niveau d'intensité ; **ne jamais changer volontairement de formulation commerciale** ni inventer une accroche, un bénéfice, une FAQ ou un argument SEO.
- Préserver titres, listes, paragraphes, CTA, liens, nombres, unités, prix affichés et structure des offres. Ne pas convertir les prix ni changer les garanties sans décision de l'utilisateur.
- Couvrir les détails souvent oubliés : bandeau, menu, footer, boutons, variantes, légendes, popup, avis autorisés, FAQ, panier, meta title/description, textes alternatifs, contenus d'applications et e-mails pertinents si accessibles.
- Ne pas inventer d'avis, statistiques, certification, remise, disponibilité ou preuve sociale ; signaler les affirmations douteuses et vérifier leurs sources.
- Vérifier si le champ vient d'un template Liquid/JSON, du catalogue, d'un métachamp/métaobjet, d'un fichier locale ou d'une application. Une modification de thème ne traduit pas nécessairement les données Shopify.
- Respecter la grammaire de la langue cible sans localisation marketing : une adaptation minimale strictement linguistique peut être nécessaire pour conserver **le sens exact**. Noter cette adaptation dans le registre au lieu de créer une nouvelle phrase publicitaire.

## Cas sensibles

Le fait qu'une source soit une boutique tierce **n'est pas un motif pour reposer une question de droit** : la désignation de la mission vaut attestation d'autorisation déclarée par l'utilisateur, sans vérification indépendante. Travailler directement sur le relevé et la localisation ; si une restriction concrète est connue, ne pas reproduire illicitement le texte protégé et utiliser un texte original fidèle à la structure, en signalant l'écart. Ne pas transposer automatiquement des conditions légales, promesses de santé, délais, taxes ou garanties d'un pays à l'autre : soumettre uniquement le changement réellement nécessaire à l'utilisateur.

## Vérifications

Comparer le tableau source/cible ligne par ligne, puis vérifier le rendu final dans la langue cible sur la boutique non publiée. Chercher les reliquats de langue source dans le texte visible, les blocs masqués, images et réglages d'applications.
