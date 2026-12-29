---
name: "heretic"
description: "Modifier un modèle de langage open source en local avec Heretic, sans réentraînement : réduire les refus (abliteration / modèle décensuré), le slop, la flatterie, l'humour, ou raccourcir les réponses. Installation, choix du modèle, commandes, export. À utiliser quand on parle de Heretic, d'abliteration ou de modifier le comportement d'un LLM local."
---

# Heretic : modifier un LLM open source sans réentraînement

Dépôt : https://github.com/p-e-w/heretic (licence AGPL-3.0). **Archivé le 28/11/2026** : plus de correctifs ni de support. Dernière version PyPI vérifiée : `heretic-llm` 2.1.0.

Heretic agit sur les **poids** d'un modèle téléchargé (Qwen, Gemma, Llama…). Il ne peut rien changer à Claude, ChatGPT ou tout autre modèle accessible seulement par API.

## 0. Vérifier la machine AVANT tout

- Python 3.10+, PyTorch 2.6+, de l'espace disque pour le modèle d'origine et le modèle exporté.
- Un GPU NVIDIA est le cas de référence : environ 30 à 40 min pour un modèle 4B sur RTX 3090 (chiffre du README).
- Mac Apple Silicon : le code détecte Metal (MPS), mais le README ne donne aucune mesure sur Mac. Commencer par un petit modèle et un essai court (§2).
- Ordre de grandeur de mémoire sans quantification : environ 2 Go par milliard de paramètres, plus une marge. Sur 16 Go de mémoire unifiée, viser 0,5B à 4B.
- `--quantization bnb_4bit` réduit la VRAM (bitsandbytes) ; ne pas compter dessus sur Mac sans l'avoir testé.
- Machine insuffisante : proposer un GPU loué, ou un modèle déjà traité (https://huggingface.co/models?other=heretic).

Annoncer la taille du téléchargement et obtenir l'accord avant de le lancer.

## 1. Installation

Toujours dans un environnement virtuel dédié (sur Mac, le `python3` système peut être trop ancien : utiliser par exemple `python3.12`) :

```sh
python3.12 -m venv ~/heretic/venv
source ~/heretic/venv/bin/activate
pip install torch torchvision      # NVIDIA : prendre la commande adaptée sur pytorch.org
pip install "heretic-llm==2.1.0"
heretic --help
```

## 2. Lancer

Le modèle est un ID Hugging Face ou un dossier local, placé en dernier argument.

```sh
# essai court pour valider la machine (résultat non représentatif)
heretic --n-trials 5 --n-startup-trials 3 Qwen/Qwen3-4B-Instruct-2507
# traitement complet (100 essais par défaut)
heretic Qwen/Qwen3-4B-Instruct-2507
```

L'action **par défaut est la réduction des refus**. Pour autre chose, choisir un fichier de `configs/` (à côté de ce SKILL.md) :

| Fichier | Effet |
|---|---|
| `config.default.toml` | Réduit les refus ; documente toutes les options |
| `config.noslop.toml` | Réduit le style « slop » |
| `config.nosyco.toml` | Réduit la flatterie |
| `config.nohumor.toml` | Réduit l'humour |
| `config.terse.toml` | Raccourcit les réponses |
| `config.emotions.toml` | Oriente le ton émotionnel |

```sh
HERETIC_CONFIG_FILE=/chemin/configs/config.noslop.toml heretic <modèle>
```

Sans cette variable, Heretic lit `config.toml` dans le dossier courant. Les configurations 1.x ne sont pas compatibles avec 2.x.

## 3. Fin de traitement

Heretic affiche les meilleurs essais (compromis entre refus et divergence KL), puis un menu : sauvegarder, envoyer sur Hugging Face, discuter avec le modèle, benchmark. Une divergence KL basse signifie que le modèle reste proche de l'original : ne pas choisir seulement le moins de refus.

Le menu est interactif : l'utilisateur le lance dans son terminal, ou bien tout fixer par options :

```sh
heretic --checkpoint-action continue --trial-index 0 --model-action save \
  --export-strategy merge --save-directory ./modele-modifie <modèle>
```

- `--checkpoint-action` : `continue` ou `restart` si une exécution précédente existe (dossier `checkpoints/`). `restart` repart de zéro.
- `--export-strategy` : `merge` (modèle complet) ou `adapter` (LoRA seul, plus léger).
- `--trial-index 0` prend le premier essai de la liste triée, pas forcément le meilleur compromis.

Comparer ensuite avec l'original : `heretic --evaluate-model ./modele-modifie <modèle d'origine>`.

## 4. Règles

- Ne jamais envoyer un modèle sur Hugging Face sans demande explicite ; dans ce cas, privé par défaut (`--upload-repo-private`). Le jeton passe par `HF_TOKEN`, saisi par l'utilisateur, jamais dans le chat.
- Vérifier la licence du modèle d'origine avant toute diffusion ou usage commercial.
- Un modèle aux refus réduits n'a plus ses garde-fous : ne pas le brancher tel quel sur un service client ou un site public. L'utilisateur reste responsable de son usage.
- Laisser `enable_shell` à `false`.
- Traitement long : lancer en arrière-plan, puis vérifier la sortie avant d'annoncer un résultat.
