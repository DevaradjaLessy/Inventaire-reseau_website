/* La scène d'ouverture : un étage inventé, en trois dimensions, que le défilement de la page fait vivre.
   Cinq actes : accueil (vue d'ensemble), plan (vu du dessus, murs couchés), câblage (une prise tracée jusqu'à la baie),
   baie (vue de près), topologie (le schéma logique, relié au sol).
   Tout est dessiné par le code : aucun modèle, aucune image, aucune donnée réelle.
   Three.js 0.160.0, copie locale dans vendor/three/ (ne pas modifier ce fichier-là). */
import * as THREE from '../vendor/three/three.module.min.js';
import { progression, sceneVisible, ACTES } from './defilement.js';

const zone = document.getElementById('scene'), toile = document.getElementById('toile');
const calme = matchMedia('(prefers-reduced-motion: reduce)');

/* --- L'étage : dimensions en mètres, origine au coin haut gauche du plan --- */
const L = 40, P = 22, H = 2.7, U = 0.0445;
const monde = (x, y, z) => new THREE.Vector3(x - L / 2, y, z - P / 2);
const PIECES = [
  { x: 0, z: 0, w: 16, d: 9, type: 'open', nom: 'Open space Commercial', genre: 'Open space' },
  { x: 16, z: 0, w: 8, d: 9, type: 'meeting', nom: 'Salle Horizon', genre: 'Salle de réunion' },
  { x: 24, z: 0, w: 16, d: 9, type: 'office', nom: 'Bureaux Marketing', genre: 'Bureau' },
  { x: 0, z: 9, w: 40, d: 3, type: 'hall', nom: 'Circulation', genre: '' },
  { x: 0, z: 12, w: 17, d: 10, type: 'open', nom: 'Open space Études', genre: 'Open space' },
  { x: 17, z: 12, w: 5, d: 10, type: 'tech', nom: 'Local technique', genre: 'Baie' },
  { x: 22, z: 12, w: 18, d: 10, type: 'office', nom: 'Bureaux Achats', genre: 'Bureau' },
];
/* Les murs, avec leurs portes (les trous) */
const MURS = [
  [0, 0, 40, 0], [40, 0, 40, 22], [40, 22, 0, 22], [0, 22, 0, 0],
  [0, 9, 6, 9], [7.2, 9, 19, 9], [20.2, 9, 30, 9], [31.2, 9, 40, 9],
  [0, 12, 8, 12], [9.2, 12, 18.4, 12], [19.6, 12, 30, 12], [31.2, 12, 40, 12],
  [16, 0, 16, 9], [24, 0, 24, 9], [17, 12, 17, 22], [22, 12, 22, 22],
];
const BORNES = [[12, 6.3], [28, 6.3], [12.6, 15.2], [27, 15.2]];
const TRACE = 23;                                       // la prise que l'acte « câblage » trace jusqu'à la baie
const BAIE = { x: 19.5, z: 15.2 };
const GOULOTTE = 10.5;                                  // les câbles suivent le plafond du couloir

/* Hasard reproductible : la scène est la même à chaque visite */
let graine = 20261230;
const hasard = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };

function prises() {
  const liste = [], poser = (x, z) => liste.push({ x, z, etat: (h => h < 0.78 ? 'actif' : h < 0.9 ? 'inactif' : h < 0.96 ? 'libre' : 'erreur')(hasard()) });
  for (const x of [1.5, 4.5, 7.5, 10.5, 13.5, 17.5, 20, 22.5, 25.5, 28.5, 31.5, 34.5, 37.5]) poser(x, 0.22);
  for (const x of [2.5, 12.5, 26.5, 36]) poser(x, 8.78);
  for (const x of [2, 5, 8, 11, 14, 24, 27, 30, 33, 36, 38.5]) poser(x, 21.78);
  for (const x of [3.5, 13.5, 25, 35.5]) poser(x, 12.22);
  for (const z of [3, 6, 15, 18.5]) { poser(0.22, z); poser(39.78, z); }
  liste[TRACE].etat = 'actif';
  return liste;
}

/* --- Couleurs : toutes viennent des variables de css/site.css, dans le thème en cours --- */
function palette() {
  const s = getComputedStyle(document.documentElement), c = n => new THREE.Color(s.getPropertyValue(n).trim() || '#808080');
  return {
    clair: document.documentElement.dataset.theme === 'light', fond: c('--bg'), dalle: c('--sc-dalle'), mur: c('--sc-mur'), metal: c('--sc-metal'), face: c('--sc-face'),
    ligne: c('--line3'), accent: c('--accent'), hl: c('--hl'), alerte: c('--warn'), crit: c('--crit'), inactif: c('--sc-inactif'),
    texte: c('--txt'), texte2: c('--txt2'), panneau: c('--panel'), panneau2: c('--panel2'),
    pieces: { office: c('--rt-office'), open: c('--rt-open'), meeting: c('--rt-meeting'), hall: c('--rt-hall'), tech: c('--rt-tech') },
  };
}
const css = c => '#' + c.getHexString();
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, f) => a + (b - a) * f;

/* --- Dessins sur toile 2D, servis comme textures --- */
function texture(larg, haut, dessin) {
  const t = document.createElement('canvas'); t.width = larg; t.height = haut;
  dessin(t.getContext('2d'), larg, haut);
  const tex = new THREE.CanvasTexture(t); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
function rond(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
const POLICE = '"Space Grotesk", "Inter", system-ui, sans-serif';

function texLueur() {
  return texture(64, 64, (g) => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.35, 'rgba(255,255,255,.45)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); });
}
/* Nom d'une pièce : sur deux lignes quand la pièce est étroite. Renvoie aussi la forme de la toile, pour la plaque posée au sol. */
const lignesNom = piece => piece.w < 9 && piece.nom.includes(' ') ? [piece.nom.slice(0, piece.nom.indexOf(' ')), piece.nom.slice(piece.nom.indexOf(' ') + 1)] : [piece.nom];
const formeEtiquette = piece => ({ w: piece.w < 9 ? 512 : 768, h: lignesNom(piece).length * 84 + (piece.genre ? 60 : 0) + 28 });
function texEtiquette(piece, pal) {
  const f = formeEtiquette(piece), lignes = lignesNom(piece);
  return texture(f.w, f.h, (g, w) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = css(pal.texte); g.font = `600 70px ${POLICE}`; lignes.forEach((l, i) => g.fillText(l, w / 2, 56 + i * 84, w - 16));
    if (piece.genre) { g.fillStyle = css(pal.texte2); g.font = `500 42px ${POLICE}`; g.fillText(piece.genre, w / 2, lignes.length * 84 + 44, w - 16); }
  });
}
/* Façade d'un équipement de baie : 1024 px de large, 64 px par unité */
function texFacade(type, n, pal) {
  return texture(1024, 64 * n, (g, w, h) => {
    g.fillStyle = css(pal.face); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, 3);
    g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, 0, 44, h); g.fillRect(w - 44, 0, 44, h);
    g.fillStyle = 'rgba(0,0,0,.6)'; for (const x of [22, w - 22]) for (const y of [14, h - 14]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
    const prise = (x, y, lw = 36, lh = 18, couleur = 'rgba(255,255,255,.16)') => { g.fillStyle = '#000'; g.fillRect(x, y, lw, lh); g.strokeStyle = couleur; g.lineWidth = 2; g.strokeRect(x, y, lw, lh); };
    if (type === 'switch') {
      for (let i = 0; i < 12; i++) { prise(110 + i * 52, 8); prise(110 + i * 52, 36); }
      for (let i = 0; i < 4; i++) prise(770 + i * 46, 22, 34, 20, css(pal.hl));
      g.fillStyle = css(pal.accent); g.fillRect(64, 26, 24, 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(64, 36, 24, 3);
    } else if (type === 'panneau') {
      g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(100, 6, 824, 12);
      for (let i = 0; i < 24; i++) prise(104 + i * 34.2, 26, 26, 24);
    } else if (type === 'passe') {
      g.fillStyle = 'rgba(0,0,0,.55)'; for (let i = 0; i < 22; i++) { rond(g, 86 + i * 39, 14, 26, 36, 8); g.fill(); }
    } else if (type === 'fibre') {
      for (let i = 0; i < 12; i++) { prise(120 + i * 66, 16, 22, 30, css(pal.hl)); prise(144 + i * 66, 16, 22, 30, css(pal.hl)); }
    } else if (type === 'routeur') {
      for (let i = 0; i < 6; i++) prise(120 + i * 52, 22);
      g.fillStyle = css(pal.accent); for (let i = 0; i < 4; i++) g.fillRect(640 + i * 30, 28, 14, 6);
      g.fillStyle = 'rgba(255,255,255,.12)'; rond(g, 800, 14, 120, 36, 6); g.fill();
    } else if (type === 'serveur') {
      g.fillStyle = 'rgba(0,0,0,.5)'; for (let y = 12; y < h - 10; y += 10) for (let x = 70 + (y % 20 ? 0 : 7); x < 620; x += 14) g.fillRect(x, y, 7, 4);
      for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,.09)'; rond(g, 650 + (i % 2) * 150, 14 + Math.floor(i / 2) * 52, 136, 44, 5); g.fill(); g.fillStyle = css(pal.accent); g.fillRect(660 + (i % 2) * 150, 30 + Math.floor(i / 2) * 52, 8, 8); }
    } else if (type === 'onduleur') {
      g.fillStyle = 'rgba(0,0,0,.55)'; for (let y = 18; y < h - 14; y += 12) g.fillRect(70, y, 560, 5);
      g.fillStyle = '#04110d'; rond(g, 690, 40, 230, h - 80, 10); g.fill(); g.strokeStyle = css(pal.accent); g.lineWidth = 3; g.stroke();
      g.fillStyle = css(pal.accent); for (let i = 0; i < 5; i++) g.fillRect(715 + i * 38, h - 70 - i * 9, 26, 22 + i * 9);
    }
  });
}
/* Plaque d'un nœud de la topologie */
function texNoeud(n, pal) {
  const couleur = n.etat === 'alerte' ? pal.alerte : n.grand ? pal.accent : pal.ligne;
  return texture(512, 160, (g, w, h) => {
    const fond = pal.panneau; g.fillStyle = `rgba(${Math.round(fond.r * 255)},${Math.round(fond.g * 255)},${Math.round(fond.b * 255)},.94)`;
    rond(g, 6, 6, w - 12, h - 12, 34); g.fill(); g.lineWidth = 6; g.strokeStyle = css(couleur); g.stroke();
    g.fillStyle = css(couleur); g.globalAlpha = 0.18; rond(g, 28, 30, 100, 100, 22); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = css(n.etat === 'alerte' ? pal.alerte : pal.accent); g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    if (n.type === 'borne') { g.arc(78, 100, 44, -2.35, -0.8); g.moveTo(58, 82); g.arc(78, 100, 26, -2.35, -0.8); g.moveTo(78, 100); g.lineTo(78.01, 100); }
    else if (n.type === 'poste') { g.roundRect(50, 54, 56, 38, 5); g.moveTo(64, 108); g.lineTo(92, 108); }
    else if (n.type === 'tel') { g.roundRect(60, 48, 36, 64, 8); g.moveTo(74, 98); g.lineTo(82, 98); }
    else if (n.type === 'pare-feu') { g.moveTo(78, 46); g.lineTo(104, 58); g.lineTo(104, 82); g.quadraticCurveTo(100, 104, 78, 114); g.quadraticCurveTo(56, 104, 52, 82); g.lineTo(52, 58); g.closePath(); }
    else { g.roundRect(46, 62, 64, 36, 6); g.moveTo(60, 80); g.lineTo(60.01, 80); g.moveTo(74, 80); g.lineTo(74.01, 80); g.moveTo(88, 80); g.lineTo(96, 80); }
    g.stroke();
    g.textBaseline = 'middle'; g.fillStyle = css(pal.texte); g.font = `600 ${n.grand ? 46 : 50}px ${POLICE}`; g.fillText(n.nom, 150, n.sous ? 62 : 80, w - 175);
    if (n.sous) { g.fillStyle = css(n.etat === 'alerte' ? pal.alerte : pal.texte2); g.font = `500 32px ${POLICE}`; g.fillText(n.sous, 150, 110, w - 175); }
  });
}

function lancer() {
  let rendu;
  try { rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch { zone.classList.add('sans-3d'); return; }
  rendu.setClearColor(0x000000, 0);
  let pal = palette();
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(pal.fond, 70, 190);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  const ciel = new THREE.HemisphereLight(0xffffff, 0x223330, 1.5), soleil = new THREE.DirectionalLight(0xffffff, 1.6);
  soleil.position.set(18, 40, 12); scene.add(ciel, soleil);

  const fondus = [];                                    // [matière, opacité de base, clé d'état] : l'opacité suit l'acte en cours
  const fondre = (mat, base, cle) => { mat.transparent = true; fondus.push([mat, base, cle]); return mat; };
  const repeints = [];                                  // fonctions rappelées quand le thème change
  const lueur = texLueur();
  const P0 = prises();

  /* Sol : grille lointaine, dalle, fond des pièces */
  const grille = new THREE.GridHelper(260, 130); grille.position.y = -0.42; grille.material.transparent = true; grille.material.opacity = 0.5; scene.add(grille);
  const dalle = new THREE.Mesh(new THREE.BoxGeometry(L + 1.2, 0.4, P + 1.2), new THREE.MeshStandardMaterial({ roughness: 1 })); dalle.position.y = -0.2; scene.add(dalle);
  const bord = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-0.6, -0.6], [L + 0.6, -0.6], [L + 0.6, P + 0.6], [-0.6, P + 0.6]].map(([x, z]) => monde(x, 0.01, z))), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 })); scene.add(bord);
  const sols = PIECES.map(p => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w - 0.14, p.d - 0.14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1 }));
    m.position.copy(monde(p.x + p.w / 2, 0.012, p.z + p.d / 2)); scene.add(m); return m;
  });

  /* Murs : ils se couchent dans l'acte « plan », puis se relèvent */
  const murs = new THREE.Group(); scene.add(murs);
  const geoMur = new THREE.BoxGeometry(1, H, 0.14).translate(0, H / 2, 0), matMur = fondre(new THREE.MeshStandardMaterial({ roughness: 0.95, depthWrite: false }), 0.6, 'murs');
  const hauts = [], bas = [];
  for (const [x1, z1, x2, z2] of MURS) {
    const m = new THREE.Mesh(geoMur, matMur), a = monde(x1, 0, z1), b = monde(x2, 0, z2);
    m.position.copy(a).lerp(b, 0.5); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); m.scale.x = a.distanceTo(b) + 0.14; murs.add(m);
    hauts.push(monde(x1, H + 0.005, z1), monde(x2, H + 0.005, z2)); bas.push(monde(x1, 0.03, z1), monde(x2, 0.03, z2));
  }
  const matHaut = fondre(new THREE.LineBasicMaterial(), 0.95, 'murs'); murs.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hauts), matHaut));
  const matBas = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6 }); scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(bas), matBas));

  /* Noms des pièces, posés au sol : lisibles dans l'acte « plan » */
  const etiquettes = PIECES.map(p => {
    const f = formeEtiquette(p), larg = Math.min(p.w * 0.8, 9.5), mat = fondre(new THREE.MeshBasicMaterial({ depthWrite: false }), 1, 'noms');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * f.h / f.w).rotateX(-Math.PI / 2), mat); m.position.copy(monde(p.x + p.w / 2, 0.05, p.z + p.d * (p.type === 'tech' ? 0.72 : 0.5))); m.renderOrder = 2; scene.add(m); return { p, mat };
  });

  /* Prises murales : un petit cube et son halo, colorés selon l'état */
  const geoPrise = new THREE.BoxGeometry(0.34, 0.34, 0.34), matPrise = new THREE.MeshBasicMaterial({ toneMapped: false });
  const cubes = new THREE.InstancedMesh(geoPrise, matPrise, P0.length); scene.add(cubes);
  const posHalos = new Float32Array(P0.length * 3), coulHalos = new Float32Array(P0.length * 3);
  P0.forEach((o, i) => { const v = monde(o.x, 0.42, o.z); posHalos.set([v.x, v.y, v.z], i * 3); });
  const geoHalos = new THREE.BufferGeometry(); geoHalos.setAttribute('position', new THREE.BufferAttribute(posHalos, 3)); geoHalos.setAttribute('color', new THREE.BufferAttribute(coulHalos, 3));
  const matHalos = fondre(new THREE.PointsMaterial({ size: 1.5, map: lueur, vertexColors: true, depthWrite: false, sizeAttenuation: true }), 0.9, 'halos'); scene.add(new THREE.Points(geoHalos, matHalos));
  const posePrise = new THREE.Object3D();
  const placerPrises = echelle => { P0.forEach((o, i) => { posePrise.position.copy(monde(o.x, 0.42, o.z)); posePrise.scale.setScalar(echelle); posePrise.updateMatrix(); cubes.setMatrixAt(i, posePrise.matrix); }); cubes.instanceMatrix.needsUpdate = true; };

  /* Bornes Wi-Fi : un disque au plafond, des ondes au sol */
  const matBorne = new THREE.MeshStandardMaterial({ roughness: 0.6 }), ondes = [];
  for (const [x, z] of BORNES) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24), matBorne); b.position.copy(monde(x, H - 0.1, z)); scene.add(b);
    for (let k = 0; k < 2; k++) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const o = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 72).rotateX(-Math.PI / 2), mat); o.position.copy(monde(x, 0.06, z)); o.renderOrder = 1; scene.add(o); ondes.push({ o, mat, phase: k / 2 + hasard() * 0.3 });
    }
  }

  /* Câbles : de chaque prise au plafond, le long du couloir, jusqu'au haut de la baie */
  const chemins = P0.map((o, i) => {
    const j = ((i % 7) - 3) * 0.1, y = 2.42 + (i % 3) * 0.05, bx = BAIE.x + j * 0.5;
    return [monde(o.x, 0.42, o.z), monde(o.x, y, o.z), monde(o.x, y, GOULOTTE + j), monde(bx, y, GOULOTTE + j), monde(bx, y, BAIE.z), monde(bx, 2.06, BAIE.z)];
  });
  const segments = []; for (const c of chemins) for (let i = 0; i < c.length - 1; i++) segments.push(c[i], c[i + 1]);
  const matCables = fondre(new THREE.LineBasicMaterial({ depthWrite: false }), 1, 'cables'); scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segments), matCables));
  const longueurs = chemins.map(c => { const cumul = [0]; for (let i = 1; i < c.length; i++) cumul.push(cumul[i - 1] + c[i].distanceTo(c[i - 1])); return cumul; });
  const sur = (i, t, cible) => {                       // point à la fraction t du chemin i
    const c = chemins[i], cumul = longueurs[i], d = t * cumul[cumul.length - 1]; let k = 1; while (k < cumul.length - 1 && cumul[k] < d) k++;
    return cible.copy(c[k - 1]).lerp(c[k], (d - cumul[k - 1]) / (cumul[k] - cumul[k - 1] || 1));
  };
  const posImpulsions = new Float32Array(chemins.length * 3), geoImpulsions = new THREE.BufferGeometry(); geoImpulsions.setAttribute('position', new THREE.BufferAttribute(posImpulsions, 3));
  const matImpulsions = fondre(new THREE.PointsMaterial({ size: 0.95, map: lueur, depthWrite: false }), 1, 'impulsions'); scene.add(new THREE.Points(geoImpulsions, matImpulsions));
  const decalages = chemins.map(() => hasard()), vitesses = chemins.map(() => 0.06 + hasard() * 0.05);

  /* Le tracé d'une prise : un tube qui se dessine de la prise à la baie */
  const courbe = new THREE.CurvePath(); for (let i = 0; i < chemins[TRACE].length - 1; i++) courbe.add(new THREE.LineCurve3(chemins[TRACE][i], chemins[TRACE][i + 1]));
  const geoTrace = new THREE.TubeGeometry(courbe, 240, 0.085, 8, false), matTrace = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true });
  const trace = new THREE.Mesh(geoTrace, matTrace); scene.add(trace);
  const totalTrace = geoTrace.index.count;
  const repere = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueur, transparent: true, depthWrite: false, depthTest: false })); repere.position.copy(chemins[TRACE][0]); scene.add(repere);
  const tete = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueur, transparent: true, depthWrite: false, depthTest: false })); scene.add(tete);

  /* Étages voisins, en filigrane, et la colonne montante qui les relie à la baie */
  const filigranes = [1, 2].map(k => {
    const g = new THREE.Group(); g.position.y = k * 3.7; scene.add(g);
    const trait = fondre(new THREE.LineBasicMaterial({ depthWrite: false }), 0.34 / k, 'voisins');
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(bas), trait));
    const voile = fondre(new THREE.MeshBasicMaterial({ depthWrite: false, side: THREE.DoubleSide }), 0.05, 'voisins');
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(L, P).rotateX(-Math.PI / 2), voile); g.add(plan); return { trait, voile };
  });
  const matColonne = fondre(new THREE.LineBasicMaterial({ depthWrite: false }), 0.9, 'voisins');
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([monde(BAIE.x, 2.06, BAIE.z), monde(BAIE.x, 9.4, BAIE.z)]), matColonne));
  const montee = new THREE.Sprite(fondre(new THREE.SpriteMaterial({ map: lueur, depthWrite: false }), 1, 'voisins')); montee.scale.setScalar(1.3); scene.add(montee);

  /* La baie : 42 unités, des équipements dessinés en façade, des voyants, des cordons */
  const baie = new THREE.Group(); baie.position.copy(monde(BAIE.x, 0, BAIE.z)); scene.add(baie);
  const matCaisse = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.3 }), matFlanc = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.4 });
  const caisse = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.02, 0.94), matCaisse); caisse.position.set(0, 1.01, -0.03); baie.add(caisse);
  const matArete = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.8 }); const aretes = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.82, 2.04, 1.0)), matArete); aretes.position.set(0, 1.02, 0); baie.add(aretes);
  const matRail = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.6 });
  for (const x of [-0.372, 0.372]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.9, 0.02), matRail); r.position.set(x, 1.03, 0.47); baie.add(r); }
  const CONTENU = [[42, 1, 'fibre'], [40, 1, 'panneau'], [39, 1, 'passe'], [38, 1, 'switch'], [37, 1, 'passe'], [36, 1, 'panneau'], [34, 1, 'panneau'], [33, 1, 'passe'], [32, 1, 'switch'], [30, 1, 'switch'], [27, 1, 'routeur'], [23, 2, 'serveur'], [20, 2, 'serveur'], [1, 3, 'onduleur']];
  const yU = u => 0.085 + (u - 1) * U, facades = [], voyants = [];
  for (const [u, n, type] of CONTENU) {
    const h = n * U - 0.004, face = new THREE.MeshBasicMaterial({ toneMapped: false });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, h, 0.78), [matFlanc, matFlanc, matFlanc, matFlanc, face, matFlanc]); m.position.set(0, yU(u) + h / 2, 0.09); baie.add(m); facades.push({ face, type, n });
    if (type === 'switch') for (let i = 0; i < 12; i++) for (const rang of [0, 1]) voyants.push({ x: ((110 + i * 52 + 18) / 1024 - 0.5) * 0.7, y: yU(u) + h / 2 + (rang ? -0.0185 : 0.0185), allume: hasard() < 0.72 });
  }
  const geoVoyant = new THREE.PlaneGeometry(0.011, 0.0035), leds = new THREE.InstancedMesh(geoVoyant, new THREE.MeshBasicMaterial({ toneMapped: false }), voyants.length);
  voyants.forEach((v, i) => { posePrise.position.set(v.x, v.y, 0.4815); posePrise.scale.setScalar(1); posePrise.updateMatrix(); leds.setMatrixAt(i, posePrise.matrix); }); baie.add(leds);
  /* Cordons de brassage, du panneau au switch voisin */
  const cordons = [];
  for (const [uPanneau, uSwitch, combien] of [[40, 38, 7], [36, 38, 5], [34, 32, 7]]) for (let i = 0; i < combien; i++) {
    const colonne = Math.floor(hasard() * 22), xa = ((104 + colonne * 34.2 + 13) / 1024 - 0.5) * 0.7, xb = ((110 + Math.floor(hasard() * 12) * 52 + 18) / 1024 - 0.5) * 0.7;
    const ya = yU(uPanneau) + U * 0.38, yb = yU(uSwitch) + U * 0.5 + (hasard() < 0.5 ? 0.012 : -0.012), ventre = 0.05 + hasard() * 0.05;
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(xa, ya, 0.482), new THREE.Vector3(xa, mel(ya, yb, 0.3), 0.482 + ventre), new THREE.Vector3(xb, mel(ya, yb, 0.7), 0.482 + ventre), new THREE.Vector3(xb, yb, 0.482)]);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5 }), m = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.0042, 6), mat); baie.add(m); cordons.push({ mat, teinte: hasard() });
  }
  const socle = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), fondre(new THREE.MeshBasicMaterial({ depthWrite: false, side: THREE.DoubleSide }), 1, 'socle')); socle.position.copy(monde(BAIE.x, 0.07, BAIE.z)); scene.add(socle);

  /* La topologie : des plaques reliées, suspendues au-dessus de l'étage, chacune rattachée à sa prise au sol */
  const graphe = new THREE.Group(); graphe.position.set(0, 10.2, 0); scene.add(graphe);
  const NOEUDS = [
    { id: 'fw', x: 0, y: 5.4, nom: 'FW-SITE-01', sous: 'Pare-feu', type: 'pare-feu', grand: true },
    { id: 'coeur', x: 0, y: 3.1, nom: 'SW-CŒUR-01', sous: 'Cœur de réseau', type: 'switch', grand: true },
    { id: 'a1', x: -7.8, y: 0.6, nom: 'SW-A1-ACC-01', sous: '31 ports utilisés', type: 'switch', grand: true },
    { id: 'a2', x: 0, y: 0.6, nom: 'SW-A1-ACC-02', sous: '18 ports utilisés', type: 'switch', grand: true },
    { id: 'a3', x: 7.8, y: 0.6, nom: 'SW-B0-ACC-01', sous: 'Port en erreur', type: 'switch', grand: true, etat: 'alerte' },
  ];
  const FEUILLES = [['a1', 'AP-A1-01', 'borne', 3], ['a1', 'TEL-A1-02', 'tel', 6], ['a1', 'PC-A1-014', 'poste', 0], ['a2', 'AP-A1-02', 'borne', 22], ['a2', 'TEL-A1-07', 'tel', 18], ['a2', 'PC-A1-031', 'poste', 26], ['a3', 'AP-B0-01', 'borne', 11], ['a3', 'TEL-B0-03', 'tel', 30], ['a3', 'PC-B0-009', 'poste', 33]];
  FEUILLES.forEach(([parent, nom, type, prise], i) => { const pere = NOEUDS.find(n => n.id === parent); NOEUDS.push({ id: 'f' + i, parent, x: pere.x + ((i % 3) - 1) * 2.0, y: i % 3 === 1 ? -3.45 : -2.05, nom, type, prise }); });
  const LIENS = [['fw', 'coeur'], ['coeur', 'a1'], ['coeur', 'a2'], ['coeur', 'a3'], ...NOEUDS.filter(n => n.parent).map(n => [n.parent, n.id])];
  const plaques = NOEUDS.map(n => { const mat = fondre(new THREE.SpriteMaterial({ depthWrite: false, fog: false }), 1, 'graphe'), s = new THREE.Sprite(mat); s.position.set(n.x, n.y, 0); const e = n.grand ? 5.2 : 3.3; s.scale.set(e, e * 160 / 512, 1); s.renderOrder = 6; graphe.add(s); return { n, mat }; });
  const posNoeud = id => { const n = NOEUDS.find(x => x.id === id); return new THREE.Vector3(n.x, n.y, -0.05); };
  const ptsLiens = []; for (const [a, b] of LIENS) { const A = posNoeud(a), B = posNoeud(b), my = (A.y + B.y) / 2; ptsLiens.push(A, new THREE.Vector3(A.x, my, -0.05), new THREE.Vector3(A.x, my, -0.05), new THREE.Vector3(B.x, my, -0.05), new THREE.Vector3(B.x, my, -0.05), B); }
  const matLiens = fondre(new THREE.LineBasicMaterial({ depthWrite: false, fog: false }), 0.9, 'graphe'); const liens = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ptsLiens), matLiens); liens.renderOrder = 5; graphe.add(liens);
  /* Du schéma au sol : chaque poste rejoint sa prise */
  const attaches = []; for (const n of NOEUDS.filter(x => x.parent)) { const o = P0[n.prise]; attaches.push(new THREE.Vector3(n.x, n.y - 0.52, 0).add(graphe.position), monde(o.x, 0.42, o.z)); }
  const geoAttaches = new THREE.BufferGeometry().setFromPoints(attaches), matAttaches = fondre(new THREE.LineDashedMaterial({ dashSize: 0.5, gapSize: 0.45, depthWrite: false, fog: false }), 0.5, 'graphe');
  const lignesAttaches = new THREE.LineSegments(geoAttaches, matAttaches); lignesAttaches.computeLineDistances(); scene.add(lignesAttaches);
  const alerte = new THREE.Sprite(fondre(new THREE.SpriteMaterial({ map: lueur, depthWrite: false, fog: false }), 1, 'graphe')); alerte.position.set(7.8, 0.6, -0.2); alerte.renderOrder = 4; graphe.add(alerte);
  const posFlux = new Float32Array(LIENS.length * 3), geoFlux = new THREE.BufferGeometry(); geoFlux.setAttribute('position', new THREE.BufferAttribute(posFlux, 3));
  const matFlux = fondre(new THREE.PointsMaterial({ size: 0.7, map: lueur, depthWrite: false, fog: false }), 1, 'graphe'); const flux = new THREE.Points(geoFlux, matFlux); flux.renderOrder = 5; graphe.add(flux);

  /* --- Peinture : tout ce qui dépend du thème --- */
  const COUL = { actif: 'accent', inactif: 'inactif', libre: 'ligne', erreur: 'crit' }, c3 = new THREE.Color();
  function peindre() {
    pal = palette(); const additif = pal.clair ? THREE.NormalBlending : THREE.AdditiveBlending;
    scene.fog.color.copy(pal.fond);
    ciel.intensity = pal.clair ? 2.3 : 1.5; ciel.groundColor.copy(pal.clair ? pal.panneau2 : pal.dalle); soleil.intensity = pal.clair ? 1.1 : 1.6;
    grille.material.color.copy(pal.ligne); grille.material.opacity = pal.clair ? 0.4 : 0.28; grille.material.vertexColors = false; grille.material.needsUpdate = true;
    dalle.material.color.copy(pal.dalle); bord.material.color.copy(pal.accent);
    sols.forEach((m, i) => m.material.color.copy(pal.pieces[PIECES[i].type]));
    matMur.color.copy(pal.mur); matHaut.color.copy(pal.accent); matBas.color.copy(pal.clair ? pal.ligne : pal.accent);
    for (const e of etiquettes) { e.mat.map?.dispose(); e.mat.map = texEtiquette(e.p, pal); e.mat.needsUpdate = true; }
    P0.forEach((o, i) => { c3.copy(pal[COUL[o.etat]]); cubes.setColorAt(i, c3); coulHalos.set([c3.r, c3.g, c3.b], i * 3); });
    cubes.instanceColor.needsUpdate = true; geoHalos.attributes.color.needsUpdate = true; matHalos.blending = additif;
    matBorne.color.copy(pal.clair ? pal.panneau : pal.metal); ondes.forEach(w => w.mat.color.copy(pal.accent));
    matCables.color.copy(pal.accent); matImpulsions.color.copy(pal.clair ? pal.accent : new THREE.Color(0xffffff).lerp(pal.accent, 0.55)); matImpulsions.blending = additif;
    matTrace.color.copy(pal.hl); repere.material.color.copy(pal.hl); tete.material.color.copy(pal.clair ? pal.hl : new THREE.Color(0xffffff)); repere.material.blending = tete.material.blending = additif;
    filigranes.forEach(f => { f.trait.color.copy(pal.accent); f.voile.color.copy(pal.accent); }); matColonne.color.copy(pal.hl); montee.material.color.copy(pal.hl); montee.material.blending = additif;
    matCaisse.color.copy(pal.metal); matFlanc.color.copy(pal.face); matRail.color.copy(pal.clair ? pal.ligne : pal.texte2); matArete.color.copy(pal.accent);
    for (const f of facades) { f.face.map?.dispose(); f.face.map = texFacade(f.type, f.n, pal); f.face.needsUpdate = true; }
    cordons.forEach(k => k.mat.color.copy(k.teinte < 0.45 ? pal.accent : k.teinte < 0.8 ? pal.hl : pal.texte2));
    socle.material.color.copy(pal.accent);
    for (const k of plaques) { k.mat.map?.dispose(); k.mat.map = texNoeud(k.n, pal); k.mat.needsUpdate = true; }
    matLiens.color.copy(pal.clair ? pal.texte2 : pal.ligne); matAttaches.color.copy(pal.hl); alerte.material.color.copy(pal.alerte); alerte.material.blending = additif;
    matFlux.color.copy(pal.accent); matFlux.blending = additif;
    voyants.forEach((v, i) => { leds.setColorAt(i, v.allume ? pal.accent : c3.set(0x1c2422)); }); leds.instanceColor.needsUpdate = true;
  }
  peindre();
  addEventListener('netcarto-theme', peindre);

  /* --- Les cinq actes : où est la caméra, ce qui se voit --- */
  const VUE = [
    { cible: [0, 1.4, 0], dx: 0.16, souris: 1.6, brume: [80, 200] },
    { pos: [0, 66, 4.5], cible: [0, 0, 0], dx: 0.185, souris: 0.5, brume: [80, 200] },
    { pos: [-27, 25, 33], cible: [0, 1, 0.5], dx: 0.17, souris: 1.3, brume: [80, 200] },
    { pos: [1.95, 1.5, 8.1], cible: [-0.5, 1.12, 4.2], dx: 0.17, souris: 0.1, brume: [60, 160], pres: true },
    { pos: [0, 11.6, 43], cible: [0, 9.8, 0], dx: 0.168, souris: 1.0, brume: [35, 70] },
  ];
  //            accueil  plan  câblage  baie  topologie
  const ETAT = {
    murs: [1, 0.03, 1, 1, 1], opMurs: [1, 1, 1, 0.22, 0.7], noms: [0, 1, 0, 0, 0], cables: [0.26, 0, 0.3, 0.1, 0.05], impulsions: [1, 0, 1, 0.35, 0.15],
    halos: [0.9, 0.55, 0.9, 0, 0.5], prises: [1, 1.9, 1, 0.3, 1], ondes: [0.55, 1, 0.5, 0, 0.1], trace: [0, 0, 1, 0, 0], voisins: [1, 0, 0.75, 0, 0], socle: [1, 0.9, 1, 0, 0.2], graphe: [0, 0, 0, 0, 1],
  };
  const etat = {}, pos = new THREE.Vector3(), cible = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), droite = new THREE.Vector3(), haut = new THREE.Vector3(), tmp = new THREE.Vector3();
  let p = progression(), temps = 0, dernier = performance.now(), sx = 0, sy = 0, vx = 0, vy = 0, largeur = 0, hauteur = 0, pret = false;
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { vx = e.clientX / innerWidth * 2 - 1; vy = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

  const poseActe = (k, vers) => {
    if (k === 0) { const angle = 0.92 + Math.sin(temps * 0.11) * 0.28 + temps * 0.012; return vers.set(Math.sin(angle) * 50, 27 + Math.sin(temps * 0.17) * 1.5, Math.cos(angle) * 50); }
    if (k === 2) return vers.set(VUE[2].pos[0] + Math.sin(temps * 0.13) * 2.5, VUE[2].pos[1], VUE[2].pos[2] + Math.cos(temps * 0.13) * 2);
    return vers.fromArray(VUE[k].pos);
  };

  function taille() {
    const r = toile.parentElement.getBoundingClientRect(); largeur = Math.max(1, Math.round(r.width)); hauteur = Math.max(1, Math.round(r.height));
    rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rendu.setSize(largeur, hauteur, false);
    camera.aspect = largeur / hauteur;
  }
  new ResizeObserver(taille).observe(toile.parentElement); taille();

  function image(t) {
    requestAnimationFrame(image);
    const dt = Math.min(0.05, (t - dernier) / 1000); dernier = t;
    if (!sceneVisible() || document.hidden) return;
    if (!calme.matches) temps += dt;
    p += (progression() - p) * (pret ? 1 - Math.exp(-dt * 6.5) : 1);
    const q = Math.min(p, ACTES - 1), k = Math.min(ACTES - 2, Math.floor(q)), f = lisse(0.1, 0.9, q - k);
    for (const cle in ETAT) etat[cle] = mel(ETAT[cle][k], ETAT[cle][k + 1], f);

    /* Caméra : d'un acte au suivant, avec un léger suivi du pointeur */
    const etroit = largeur < 900, recul = Math.max(1, Math.min(2.3, 1.45 / camera.aspect));
    const placer = (i, vers, but) => { but.fromArray(VUE[i].cible); poseActe(i, vers); const r = VUE[i].pres ? 1 + (recul - 1) * 0.35 : recul; return vers.sub(but).multiplyScalar(r).add(but); };
    placer(k, a, cible); placer(k + 1, b, tmp); pos.copy(a).lerp(b, f); cible.lerp(tmp, f);
    sx += (vx - sx) * 0.05; sy += (vy - sy) * 0.05;
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(cible);
    const force = calme.matches ? 0 : mel(VUE[k].souris, VUE[k + 1].souris, f);
    droite.setFromMatrixColumn(camera.matrixWorld, 0); haut.setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(droite, sx * force).addScaledVector(haut, -sy * force * 0.6); camera.lookAt(cible);
    const dx = etroit ? 0 : mel(VUE[k].dx, VUE[k + 1].dx, f), dy = etroit ? 0.15 : 0;
    camera.setViewOffset(largeur, hauteur, -dx * largeur, dy * hauteur, largeur, hauteur);
    scene.fog.near = mel(VUE[k].brume[0], VUE[k + 1].brume[0], f) * recul; scene.fog.far = mel(VUE[k].brume[1], VUE[k + 1].brume[1], f) * recul;

    /* Ce qui se voit */
    murs.scale.y = Math.max(0.02, etat.murs);
    const facteurs = { murs: etat.opMurs, noms: etat.noms, cables: etat.cables, impulsions: etat.impulsions, halos: etat.halos, voisins: etat.voisins, socle: etat.socle * (0.45 + 0.35 * Math.sin(temps * 2.2)), graphe: etat.graphe };
    for (const [mat, base, cle] of fondus) { mat.opacity = base * facteurs[cle]; mat.visible = mat.opacity > 0.004; }
    placerPrises(etat.prises);
    for (const w of ondes) { const ph = (temps * 0.22 + w.phase) % 1; w.o.scale.setScalar(0.6 + ph * 6.4); w.mat.opacity = (1 - ph) * 0.5 * etat.ondes; w.o.visible = w.mat.opacity > 0.004; }
    for (let i = 0; i < chemins.length; i++) { sur(i, (temps * vitesses[i] + decalages[i]) % 1, tmp); posImpulsions.set([tmp.x, tmp.y, tmp.z], i * 3); }
    geoImpulsions.attributes.position.needsUpdate = true;
    /* Le tracé se dessine pendant que l'acte « câblage » arrive */
    const dessine = lisse(0.25, 0.95, etat.trace); trace.visible = dessine > 0.002; geoTrace.setDrawRange(0, Math.floor(totalTrace * dessine / 48) * 48); matTrace.opacity = Math.min(1, etat.trace * 1.6);
    repere.visible = tete.visible = trace.visible; repere.material.opacity = etat.trace; repere.scale.setScalar(2.2 + Math.sin(temps * 3) * 0.5);
    sur(TRACE, Math.min(0.999, dessine < 1 ? dessine : (temps * 0.16) % 1), tete.position); tete.material.opacity = etat.trace; tete.scale.setScalar(1.7);
    montee.position.copy(monde(BAIE.x, 2.06 + ((temps * 0.35) % 1) * 7.3, BAIE.z));
    socle.scale.setScalar(1.1 + 0.25 * Math.sin(temps * 2.2));
    /* Voyants : quelques ports clignotent */
    if (!calme.matches && etat.opMurs < 0.9) { for (let n = 0; n < 2; n++) { const i = Math.floor(Math.random() * voyants.length); if (voyants[i].allume) leds.setColorAt(i, Math.random() < 0.5 ? pal.accent : c3.set(0x1c2422)); } leds.instanceColor.needsUpdate = true; }
    /* Topologie : elle monte en place, et les données circulent */
    graphe.visible = lignesAttaches.visible = etat.graphe > 0.004; graphe.position.y = 10.2 - (1 - etat.graphe) * 3; graphe.scale.setScalar(0.86 + 0.14 * etat.graphe);
    if (graphe.visible) {
      LIENS.forEach(([x, y], i) => { const A = NOEUDS.find(n => n.id === x), B = NOEUDS.find(n => n.id === y), my = (A.y + B.y) / 2, u = (temps * 0.4 + i * 0.37) % 1;
        const l1 = Math.abs(my - A.y), l2 = Math.abs(B.x - A.x), l3 = Math.abs(B.y - my), d = u * (l1 + l2 + l3);
        if (d < l1) posFlux.set([A.x, A.y + (my - A.y) * (d / (l1 || 1)), 0], i * 3); else if (d < l1 + l2) posFlux.set([A.x + (B.x - A.x) * ((d - l1) / (l2 || 1)), my, 0], i * 3); else posFlux.set([B.x, my + (B.y - my) * ((d - l1 - l2) / (l3 || 1)), 0], i * 3); });
      geoFlux.attributes.position.needsUpdate = true; alerte.scale.setScalar(5 + Math.sin(temps * 3.2) * 1.4);
    }
    camera.updateProjectionMatrix();
    rendu.render(scene, camera);
    if (!pret) { pret = true; zone.classList.add('prete'); }
  }
  requestAnimationFrame(image);
}

if (zone && toile) {
  // Les polices d'abord, pour que les textes dessinés dans la scène aient la bonne forme ; sans attendre plus d'une seconde
  const attente = document.fonts?.ready ?? Promise.resolve();
  Promise.race([attente, new Promise(ok => setTimeout(ok, 1000))]).then(() => { try { lancer(); } catch (e) { zone.classList.add('sans-3d'); console.error(e); } });
}
