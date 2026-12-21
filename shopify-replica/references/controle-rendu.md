# Contrôle de rendu Shopify Replica — source ↔ cible

**Statut :** procédure prévue ; le script associé n'a pas encore été exécuté sur une vraie boutique. **Ce n'est pas une preuve de conformité tant que les contrôles ne sont pas réalisés.**

## Pourquoi

Claude peut produire du Liquid valide tout en laissant un fond blanc, des textes minuscules, un header doublé ou une barre fixe au mauvais endroit. Ce protocole vérifie le **rendu du navigateur**, et non l'intention de l'implémentation.

## Préparation par mission

1. Disposer d'un navigateur autorisé ouvrant **réellement** la page source publique et la prévisualisation du thème cible sans publication. Si authentification requise, utiliser une session légitimement autorisée ; ne jamais contourner un contrôle d'accès.
2. Faire un inventaire exhaustif des pages et sections source `S001...`. Pour chaque élément global et chaque section/sous-bloc à contrôler, relever un **sélecteur CSS réel côté source ET cible**. Aucun sélecteur supposé, pas de simples noms de section. Les références `sourceUrl` et `targetUrl` concernent la **même page et le même état fonctionnel**.
3. Relever l'état **à l'ouverture, après descente et lors du retour en haut** : position du logo, header, annonces, sticky CTA/cart et overlays. Déterminer le **scrollY de déclenchement** sur la source ; le comparer à la cible. Inclure au moins desktop et mobile et vérifier la tablette si son breakpoint change les composants.
4. Pour chaque élément mesurer `rect` (x/y/width/height/centre X), `font-family`, `font-size`, `line-height`, `font-weight`, `background-color`, `background-image`, `color`, `position`, `top/bottom`, `visibility` et images réellement chargées. Une variable `:root` ne prouve pas la couleur effective d'un composant Dawn.
5. Exécuter l'outil puis lire les **captures côte à côte** et tester interactivement les carrousels, variantes, menus et tunnel d'achat. Le script ne valide ni la qualité d'une traduction ni la composition artistique à lui seul.

## Audit Playwright disponible

Pré-requis : Node.js, `playwright` installé dans l'environnement de Claude et Chromium disponible. Exemple : `npm install --no-save playwright` puis `npx playwright install chromium` dans un répertoire de travail adapté (éviter de modifier les dépendances du dépôt par inadvertance).

Exécuter : `node .claude/skills/shopify-replica/scripts/visual-audit.mjs /chemin/mission-audit.json /chemin/sortie-audit`.

**Configuration JSON — illustration, non vérifié :**

```json
{
  "sourceUrl": "https://source.example/",
  "targetUrl": "https://target.example/?preview_theme_id=123",
  "requiredSectionIds": ["S001", "S002"],
  "viewports": [
    {"name": "desktop", "width": 1440, "height": 900},
    {"name": "mobile", "width": 390, "height": 844}
  ],
  "scrollPositions": [0, 650],
  "tolerancePx": 5,
  "elements": [
    {
      "id": "header",
      "source": ".source-header",
      "target": ".target-header",
      "compare": ["visible", "backgroundColor", "height", "position"]
    },
    {
      "id": "logo",
      "source": ".source-logo",
      "target": ".target-logo",
      "compare": ["visible", "centerX", "height", "width"]
    },
    {
      "id": "sticky-cart",
      "source": ".source-buybar",
      "target": ".target-buybar",
      "compare": ["visible", "position", "top", "bottom"]
    },
    {
      "id": "S001",
      "source": "#source-first",
      "target": "#target-first",
      "compare": ["visible", "width", "backgroundColor", "fontSize"]
    },
    {
      "id": "S002",
      "source": "#source-second",
      "target": "#target-second",
      "compare": ["visible", "width", "backgroundColor"]
    }
  ]
}
```

**Important :** les URL, identifiants, seuils et sélecteurs ci-dessus sont **fictifs**. Il faut impérativement les remplacer par les données observées avant exécution. Les sections du manifeste et leurs sous-blocs doivent **tous** être représentés pour prétendre à une couverture complète. Le nombre d'éléments testés n'est pas un score de fidélité.

Le script :
- ouvre les deux pages à chaque viewport ;
- prend des captures aux mêmes `scrollY` ;
- relève le DOM et les styles effectifs des éléments configurés ;
- signale les sélecteurs absents, images cassées et divergences mesurables ;
- génère un `report.json` et retourne un code de sortie non nul si le test échoue.

**Limites :** les traductions changent parfois la longueur des chaînes ; la comparaison de hauteur/position peut signaler des faux positifs, à examiner. Les éléments dynamiques, animations, cookies, géolocalisation, promotions et versions de marché demandent un état stabilisé. Les images sans chargement à cause du lazy-load doivent être vérifiées après scroll. Le script n'est **pas** un comparateur pixel parfait, et une sortie sans erreur ne signifie **pas** que toute la boutique est 1:1.

## Validation bloquante

Pour chaque section `Sxxx`, conserver `source / cible / captures desktop-mobile / états initial-scroll / différences / correctifs / retest`. Ne marquer `validée PC+mobile` qu'après correction des différences significatives et vérification du **type de composant**, du rendu réel et des interactions. Si la prévisualisation n'est pas accessible, si l'outil n'est pas installé, si le navigateur retourne une page d'erreur ou si les éléments sont manquants : `non vérifié`, jamais `terminé`.

**Ordre :** inspecter globals (body/header/logo/sticky) **avant** hero → chaque section dans l'ordre avec preuve → audit global de cohérence et parcours. Ne jamais toucher au thème publié sans accord explicite.
