/* Essais de la lecture des versions publiées.  Usage :  node --test outils/ */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNotes, fiche, PREFIXE } from './actualiser-version.mjs';

const NOTES = `# NetCarto — notes de version

Texte d'introduction du fichier, qui n'appartient à aucune version.

## 1.2.0 — 3 mars 2027

Première phrase. Seconde phrase,
sur deux lignes.

**Ajouté**

- **Un titre** : du texte avec \`du code\`.
- Un point simple
  qui continue à la ligne.

**Corrigé**

- Une correction.

## 1.1.0 — 1 février 2027

Version précédente.

**À savoir**

- Une remarque.

## 1.0.0 — 1 janvier 2027

Plus ancienne.
`;

test('Notes de version : versions, introduction, groupes et points, dans l\'ordre du fichier', () => {
  const v = lireNotes(NOTES, 2);
  assert.equal(v.length, 2, 'seules les versions demandées sont lues');
  assert.deepEqual(v.map(x => [x.version, x.date]), [['1.2.0', '3 mars 2027'], ['1.1.0', '1 février 2027']]);
  assert.equal(v[0].intro, 'Première phrase. Seconde phrase, sur deux lignes.');
  assert.deepEqual(v[0].groupes.map(g => g.titre), ['Ajouté', 'Corrigé']);
  assert.deepEqual(v[0].groupes[0].points, ['**Un titre** : du texte avec `du code`.', 'Un point simple qui continue à la ligne.']);
  assert.deepEqual(v[1].groupes, [{ titre: 'À savoir', points: ['Une remarque.'] }]);
  assert.deepEqual(lireNotes('rien ici'), [], 'un fichier sans version ne donne rien');
});

const publication = (extra = {}) => ({
  tag_name: 'v1.2.0', published_at: '2027-03-03T08:00:00Z',
  assets: [
    { name: 'NetCarto-windows-1.2.0.exe', size: 40804352, digest: 'sha256:' + 'ab'.repeat(32), browser_download_url: PREFIXE + 'releases/download/v1.2.0/NetCarto-windows-1.2.0.exe' },
    { name: 'NetCarto-windows-1.2.0.exe.sha256', size: 94, browser_download_url: PREFIXE + 'releases/download/v1.2.0/NetCarto-windows-1.2.0.exe.sha256' },
    { name: 'NetCarto-windows-1.2.0.zip', size: 41073997, digest: 'sha256:' + 'cd'.repeat(32), browser_download_url: PREFIXE + 'releases/download/v1.2.0/NetCarto-windows-1.2.0.zip' },
  ], ...extra,
});

test('Version publiée : seuls les fichiers attendus, avec leur taille et leur somme', () => {
  const d = fiche(publication());
  assert.equal(d.version, '1.2.0');
  assert.deepEqual(Object.keys(d.fichiers), ['exe', 'zip']);
  assert.equal(d.fichiers.exe.taille, '38,9 Mo');
  assert.equal(d.fichiers.exe.sha256, 'ab'.repeat(32));
  assert.equal(d.source, PREFIXE + 'archive/refs/tags/v1.2.0.zip');
  assert.equal(fiche(publication({ assets: publication().assets.slice(2) })).fichiers.exe, undefined, 'un fichier absent est simplement omis');
});

test('Version publiée : une étiquette, une adresse ou une somme inattendue ne passe pas', () => {
  assert.throws(() => fiche(publication({ tag_name: 'v1.2' })), /étiquette inattendue/);
  assert.throws(() => fiche(publication({ tag_name: 'v1.2.0"><script>' })), /étiquette inattendue/);
  assert.throws(() => fiche(publication({ assets: [] })), /aucun fichier d'installation/);
  const ailleurs = publication(); ailleurs.assets[0].browser_download_url = 'https://exemple.invalid/NetCarto-windows-1.2.0.exe';
  assert.throws(() => fiche(ailleurs), /adresse inattendue/);
  const sansSomme = publication(); sansSomme.assets[0].digest = 'sha256:pas-une-somme';
  assert.equal(fiche(sansSomme).fichiers.exe.sha256, null, 'une somme mal formée n\'est pas affichée');
});
