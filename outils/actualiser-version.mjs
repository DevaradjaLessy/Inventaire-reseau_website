/* Met à jour « donnees/version.json » d'après la dernière version publiée de NetCarto.
   La page lit ce fichier pour afficher le numéro de version, les liens de téléchargement, les sommes de contrôle et les nouveautés.

   Usage :  node outils/actualiser-version.mjs
   Options :
     --notes <fichier>   lit les notes de version dans ce fichier VERSIONS.md au lieu de les télécharger
     --sortie <fichier>  écrit ailleurs que dans donnees/version.json

   Le script ne lit que des adresses publiques de GitHub. Il n'a besoin d'aucun secret : si la variable GITHUB_TOKEN existe
   (c'est le cas dans GitHub Actions), elle sert seulement à ne pas être limité en nombre de requêtes.
   En cas d'échec, il sort avec le code 1 et ne touche pas au fichier existant : la page garde ses dernières données connues. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/* Le dépôt du logiciel. Le jour où il devient privé, les fichiers à télécharger devront être publiés ailleurs
   (par exemple dans les versions de ce dépôt-ci) : il suffira de changer ces deux lignes. Voir LISEZ-MOI. */
export const DEPOT = 'DevaradjaLessy/Inventaire-r-seau';
export const PREFIXE = `https://github.com/${DEPOT}/`;
const NB_VERSIONS = 4;

const ICI = dirname(fileURLToPath(import.meta.url));
const arg = nom => { const i = process.argv.indexOf(nom); return i > 0 ? process.argv[i + 1] : null; };

async function lire(url, type) {
  const entetes = { 'User-Agent': 'netcarto-site', Accept: type === 'json' ? 'application/vnd.github+json' : 'text/plain' };
  if (process.env.GITHUB_TOKEN && url.startsWith('https://api.github.com/')) entetes.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(url, { headers: entetes, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${url} : réponse ${r.status}`);
  return type === 'json' ? r.json() : r.text();
}

/* Notes de version : « ## 0.25.0 — 30 décembre 2026 », un paragraphe d'introduction, puis des groupes
   (« **Ajouté** », « **Corrigé** »…) de points. Le texte est gardé tel quel : la page n'en interprète que le gras et le code. */
export function lireNotes(texte, combien = NB_VERSIONS) {
  const versions = [];
  let v = null, groupe = null;
  for (const brute of String(texte).split(/\r?\n/)) {
    const ligne = brute.trimEnd();
    const t = /^## (\d+\.\d+\.\d+) — (.+)$/.exec(ligne);
    if (t) { if (versions.length === combien) break; v = { version: t[1], date: t[2].trim(), intro: '', groupes: [] }; groupe = null; versions.push(v); continue; }
    if (!v || !ligne.trim()) continue;
    const g = /^\*\*([^*]+)\*\*$/.exec(ligne.trim());
    if (g) { groupe = { titre: g[1].trim(), points: [] }; v.groupes.push(groupe); continue; }
    const p = /^- (.+)$/.exec(ligne);
    if (p && groupe) { groupe.points.push(p[1].trim()); continue; }
    if (/^\s+\S/.test(brute) && groupe && groupe.points.length) { groupe.points[groupe.points.length - 1] += ' ' + ligne.trim(); continue; }
    if (!groupe && !ligne.startsWith('#')) v.intro += (v.intro ? ' ' : '') + ligne.trim();
  }
  return versions;
}

const taille = octets => (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo';

/* Ne garde d'une version publiée que ce que la page affiche, et refuse ce qui n'a pas la forme attendue. */
export function fiche(publication) {
  const etiquette = String(publication.tag_name || '');
  if (!/^v\d+\.\d+\.\d+$/.test(etiquette)) throw new Error(`étiquette inattendue : « ${etiquette} »`);
  const version = etiquette.slice(1), fichiers = {};
  for (const [cle, extension] of [['exe', '.exe'], ['zip', '.zip']]) {
    const nom = `NetCarto-windows-${version}${extension}`, f = (publication.assets || []).find(a => a.name === nom);
    if (!f) continue;
    const somme = /^sha256:([0-9a-f]{64})$/.exec(f.digest || '');
    if (!String(f.browser_download_url).startsWith(PREFIXE + 'releases/download/')) throw new Error(`adresse inattendue pour ${nom}`);
    fichiers[cle] = { nom, url: f.browser_download_url, octets: f.size, taille: taille(f.size), sha256: somme ? somme[1] : null };
  }
  if (!fichiers.exe && !fichiers.zip) throw new Error(`la version ${version} n'a aucun fichier d'installation`);
  return { version, etiquette, publie: publication.published_at, fichiers,
    source: `${PREFIXE}archive/refs/tags/${etiquette}.zip`, page: `${PREFIXE}releases/tag/${etiquette}` };
}

async function principal() {
  const sortie = resolve(arg('--sortie') || resolve(ICI, '..', 'donnees', 'version.json'));
  const publication = await lire(`https://api.github.com/repos/${DEPOT}/releases/latest`, 'json');
  const donnees = fiche(publication);
  const notes = arg('--notes') ? await readFile(arg('--notes'), 'utf8')
    : await lire(`https://raw.githubusercontent.com/${DEPOT}/${donnees.etiquette}/VERSIONS.md`, 'texte');
  donnees.versions = lireNotes(notes);
  if (!donnees.versions.length) throw new Error('aucune version lue dans les notes de version');
  donnees.date = (donnees.versions.find(v => v.version === donnees.version) || {}).date || null;
  let avant = null;
  try { avant = JSON.parse(await readFile(sortie, 'utf8')); } catch { /* premier passage */ }
  // La date de fabrication ne compte pas comme un changement : sans cela, chaque passage modifierait le fichier
  const sans = d => JSON.stringify({ ...d, genere: undefined });
  if (avant && sans(avant) === sans(donnees)) { console.log(`Rien de nouveau : NetCarto ${donnees.version}.`); return; }
  donnees.genere = new Date().toISOString();
  await mkdir(dirname(sortie), { recursive: true });
  await writeFile(sortie, JSON.stringify(donnees, null, 2) + '\n');
  console.log(`Données écrites : NetCarto ${donnees.version}, ${Object.keys(donnees.fichiers).join(' et ')}, ${donnees.versions.length} versions dans les nouveautés.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal().catch(e => { console.error('Échec : ' + e.message); process.exit(1); });
}
