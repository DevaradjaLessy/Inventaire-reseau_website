# Consignes pour Claude — site de présentation de NetCarto

Ce dépôt contient la page d'accueil publique de **NetCarto**. Le logiciel est dans le dépôt `DevaradjaLessy/Inventaire-r-seau` ; le suivi du projet est dans le dépôt privé `DevaradjaLessy/suivie_projet_general`, dossier `NetCarto`.

## Règles permanentes

- Ce dépôt est **public**. Données uniquement inventées : aucun nom, plan, adresse ou relevé d'un équipement réel, aucun nom d'entreprise, aucun secret. Rien du dépôt de suivi ne vient ici.
- La page ne promet que ce que le logiciel fait. Avant d'écrire une phrase sur une fonction, la vérifier dans le code ou les notes de version de NetCarto. Les limites se disent (fichier non signé, ce qui n'a pas été essayé).
- Aucun outil de construction : HTML, CSS et modules JavaScript natifs. Un fichier = un rôle.
- **Aucune adresse extérieure** n'est appelée par la page : polices, Three.js et images sont dans le dépôt. `outils/essai.js` le vérifie.
- Three.js `0.160.0`, copie locale dans `vendor/three/` (ne pas modifier ce fichier). Aucune autre bibliothèque sans l'accord de l'utilisateur.
- Interface et commentaires en français. Palette « Ardoise et vert » de NetCarto, en deux thèmes. Toute couleur passe par une variable de `css/site.css`, y compris celles de la scène 3D (`js/scene.js` les lit).
- La page reste utilisable sur téléphone (390 px) et sans mouvement (`prefers-reduced-motion`). Sans WebGL, une image remplace la scène. Sans JavaScript, le contenu reste lisible.
- Tout texte venu d'un fichier (`donnees/version.json`) passe par `esc()` avant d'entrer dans la page ; des notes de version, seuls le gras et le code sont interprétés. Un lien de téléchargement n'est accepté que s'il commence par `PREFIXE`.
- Les actions GitHub sont épinglées par leur empreinte, comme dans le dépôt du logiciel.

## Avant chaque envoi

1. `node --test outils/` : le lecteur de versions.
2. `node outils/essai.js <dossier>` : la page dans un vrai navigateur, deux thèmes et téléphone. Regarder les captures produites.
3. Après un envoi sur `main`, lire le contrôle `Site` sur GitHub.

## Quand NetCarto change

- Le numéro de version, les fichiers et les nouveautés suivent seuls (contrôle `Site`).
- Les **chiffres** de la section « Vérifié à chaque modification » (scénarios, essais, attaques) sont écrits dans `index.html` : les relever quand ils changent.
- Une fonction nouvelle ou modifiée : mettre à jour le texte, et refaire les captures (`outils/captures.js`) si l'écran a changé.
