# NetCarto — le site de présentation

La page d'accueil de **NetCarto**, logiciel de cartographie, d'inventaire et de gestion du matériel réseau physique.
Elle présente le logiciel, montre son interface et donne les fichiers d'installation de la dernière version.

Ce dépôt ne contient que le site. Le logiciel a son propre dépôt.

## Ce que montre la page

| Partie | Contenu |
|---|---|
| Scène d'ouverture | Un étage inventé en 3D. Le défilement mène du plan à la baie, puis à la topologie |
| Fonctions | Les neuf grandes fonctions du logiciel |
| Aperçu | De vraies captures de la démonstration, en thème sombre et clair |
| Principe | Un serveur, un lien pour l'équipe |
| Installer | Les fichiers de la dernière version, leur taille et leur somme de contrôle |
| Nouveautés | Les notes des quatre dernières versions |

Toutes les données visibles sont inventées : la scène 3D est dessinée par le code, et les captures viennent du jeu de démonstration.

## Mettre le site en ligne

À faire une fois, par le propriétaire du dépôt :

1. Ouvrir **Settings**, puis **Pages**.
2. Sous **Build and deployment**, choisir **Source : GitHub Actions**.
3. Ouvrir l'onglet **Actions**, choisir **Site**, puis **Run workflow**.

L'adresse du site s'affiche ensuite dans **Settings**, **Pages**.

## Comment la page reste à jour

Le contrôle `Site` (`.github/workflows/site.yml`) tourne à chaque envoi sur `main`, une fois par jour, et à la demande.
Il relit la dernière version publiée de NetCarto, puis met le site en ligne avec son numéro, ses fichiers, leurs sommes de contrôle et ses nouveautés.

Publier une version de NetCarto suffit donc : la page suit au plus tard le lendemain, ou tout de suite avec **Run workflow**.

Si la lecture échoue, le site est publié avec les dernières données connues, celles de `donnees/version.json`.

### Le jour où le dépôt du logiciel devient privé

La page lit aujourd'hui les versions publiées du dépôt du logiciel, qui est public. S'il devient privé :

- les liens de téléchargement cesseront de marcher pour les visiteurs ;
- le contrôle `Site` ne pourra plus relire les versions.

Il faudra alors publier les fichiers d'installation ailleurs, par exemple dans les versions de ce dépôt-ci, et changer les deux lignes `DEPOT` et `PREFIXE` de `outils/actualiser-version.mjs` (et `PREFIXE` dans `js/site.js`).

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | La page, avec des valeurs de secours pour la version |
| `css/site.css` | Mise en forme, palette en deux thèmes |
| `js/site.js` | Thème, apparitions, vitrine des captures, téléchargements |
| `js/scene.js` | La scène 3D |
| `js/defilement.js` | Où en est le défilement dans la scène |
| `donnees/version.json` | La dernière version publiée, écrite par le script ci-dessous |
| `outils/actualiser-version.mjs` | Relit la dernière version publiée |
| `outils/essai.js` | Essaie la page dans un vrai navigateur |
| `outils/captures.js` | Refait les captures d'écran à partir de la démonstration |
| `vendor/three/` | Three.js 0.160.0, copie locale (licence MIT) |
| `polices/` | Inter et Space Grotesk (licence SIL OFL 1.1) |

La page n'utilise aucun outil de construction et n'appelle aucune adresse extérieure.

## Essayer en local

La page se sert par n'importe quel serveur de fichiers, depuis la racine du dépôt :

```bash
python3 -m http.server 8080
```

Puis ouvrir `http://localhost:8080`.

Les essais demandent Node.js 26 ; l'essai dans un navigateur demande en plus Playwright.

```bash
node --test outils/
```

```bash
node outils/essai.js captures
```

Refaire les captures d'écran, à partir d'une copie du code de NetCarto :

```bash
node outils/captures.js <dossier du code de NetCarto> captures
```

Les images sortent en PNG. Les regarder, puis les convertir en WebP de 1920 px de large dans `images/`.
