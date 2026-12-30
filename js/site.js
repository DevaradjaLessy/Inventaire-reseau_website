/* Comportements de la page : thème, apparitions au défilement, vitrine des captures, compteurs, copies,
   et affichage de la dernière version publiée (donnees/version.json).
   Aucune adresse extérieure n'est appelée : tout vient du site lui-même. */
import { progression, versActe, sceneVisible, ACTES } from './defilement.js';

const $ = (s, racine = document) => racine.querySelector(s);
const $$ = (s, racine = document) => [...racine.querySelectorAll(s)];
const racine = document.documentElement;
const calme = matchMedia('(prefers-reduced-motion: reduce)');

/* Tout texte venu d'un fichier passe par ici avant d'entrer dans la page */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Des notes de version, la page n'interprète que le gras et le code — après échappement */
const riche = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

/* --- Thème --- */
$('#theme')?.addEventListener('click', () => {
  const t = racine.dataset.theme === 'light' ? 'dark' : 'light';
  racine.dataset.theme = t;
  try { localStorage.setItem('netcarto-site-theme', t); } catch { /* stockage refusé : le choix vaut pour cette visite */ }
  $('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f3f6f4' : '#0b1110');
  window.dispatchEvent(new CustomEvent('netcarto-theme', { detail: t }));
});

/* --- Bulle de confirmation --- */
let minuterieBulle;
function bulle(texte) {
  const b = $('#bulle'); if (!b) return;
  b.textContent = texte; b.classList.add('visible');
  clearTimeout(minuterieBulle); minuterieBulle = setTimeout(() => b.classList.remove('visible'), 2200);
}

/* --- Scène d'ouverture : textes posés sur la 3D, rail, barre --- */
const actes = $$('.acte'), rail = $$('.rail [data-aller]'), barre = $('#barre'), scene = $('#scene'), voile = $('.voile');
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function regler() {
  barre?.classList.toggle('pleine', window.scrollY > 24);
  if (!scene || !sceneVisible()) return;
  const p = progression();
  for (const el of actes) {
    const k = +el.dataset.acte, ecart = (k === ACTES - 1 && p > k) ? 0 : Math.abs(p - k);
    const o = 1 - lisse(0.2, 0.5, ecart);
    el.style.setProperty('--o', o.toFixed(3));
    el.style.setProperty('--d', ((k - p) * 70 * (k === ACTES - 1 && p > k ? 0 : 1)).toFixed(1));
    el.classList.toggle('actif', o > 0.6);
  }
  const ici = Math.max(0, Math.min(ACTES - 1, Math.round(p)));
  rail.forEach(b => b.classList.toggle('ici', +b.dataset.aller === ici));
  // Le voile de gauche s'élargit sous le titre d'accueil, plus long que les cartes du récit
  voile?.style.setProperty('--etale', (1 - lisse(0.2, 0.7, p)).toFixed(3));
  racine.style.setProperty('--o-defiler', p < 0.15 ? '1' : '0');
}
let enAttente = false;
const demander = () => { if (!enAttente) { enAttente = true; requestAnimationFrame(() => { enAttente = false; regler(); }); } };
addEventListener('scroll', demander, { passive: true });
addEventListener('resize', demander);
regler();
for (const el of $$('[data-aller]')) el.addEventListener('click', e => { e.preventDefault(); versActe(+el.dataset.aller); });

/* --- Section en cours, dans la barre --- */
const liens = $$('.liens a');
if (liens.length && 'IntersectionObserver' in window) {
  const vues = new IntersectionObserver(entrees => {
    for (const e of entrees) if (e.isIntersecting) liens.forEach(a => a.classList.toggle('ici', a.getAttribute('href') === '#' + e.target.id));
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const a of liens) { const cible = $(a.getAttribute('href')); if (cible) vues.observe(cible); }
}

/* --- Apparition au défilement --- */
const aMontrer = $$('.montre');
for (const parent of new Set(aMontrer.map(e => e.parentElement))) {
  [...parent.children].filter(e => e.classList.contains('montre')).forEach((e, i) => e.style.setProperty('--rang', Math.min(i, 8)));
}
if ('IntersectionObserver' in window) {
  const obs = new IntersectionObserver(entrees => {
    for (const e of entrees) if (e.isIntersecting) { e.target.classList.add('vu'); obs.unobserve(e.target); if (e.target.querySelector('[data-compte]')) compter(e.target.querySelector('[data-compte]')); }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  aMontrer.forEach(e => obs.observe(e));
} else aMontrer.forEach(e => e.classList.add('vu'));

/* --- Compteurs --- */
function compter(el) {
  const but = +el.dataset.compte;
  if (!Number.isFinite(but) || calme.matches) { el.textContent = el.dataset.compte; return; }
  const debut = performance.now(), duree = 1300;
  const pas = t => {
    const x = Math.min(1, (t - debut) / duree), doux = 1 - Math.pow(1 - x, 3);
    el.textContent = Math.round(but * doux);
    if (x < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

/* --- Halo qui suit le pointeur sur les cartes --- */
for (const c of $$('.carte')) c.addEventListener('pointermove', e => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
});

/* --- Vitrine : onglets, image selon le thème, défilement automatique, inclinaison --- */
const VUES = {
  plan: ['NetCarto : plan d\'un étage, avec ses pièces et ses prises murales', 'Le plan d\'un étage : les pièces, les prises murales colorées selon leur état, les bornes Wi-Fi et la baie du local technique.'],
  trace: ['NetCarto : une prise murale tracée jusqu\'à son switch', 'Un clic sur « Tracer » : le chemin de la prise s\'allume, du bureau jusqu\'au port du switch.'],
  baie: ['NetCarto : une baie en trois dimensions', 'La baie en 3D : chaque équipement à son unité, avec ses cordons, ses ports et ce qu\'une panne toucherait.'],
  piece: ['NetCarto : une pièce en trois dimensions avec son mobilier', 'La pièce en 3D : les cloisons, le mobilier d\'un fichier 3D, et les prises à leur vraie place.'],
  topologie: ['NetCarto : la topologie du réseau', 'La topologie se déduit des liaisons saisies : rien n\'est à redessiner.'],
  inventaire: ['NetCarto : la liste des équipements', 'L\'inventaire : chaque équipement avec son modèle, son emplacement, son adresse et son état. Filtres et export.'],
  tableau: ['NetCarto : le tableau de bord', 'Le tableau de bord : ce qui demande une action, des ports aux firmwares, sans chercher.'],
};
const onglets = $$('.onglets [data-vue]'), capture = $('#capture'), legende = $('#legende'), cadre = $('#cadre');
let vue = 'plan', depart = performance.now(), survol = false, aLEcran = false;
const DUREE = 6500;
const fichier = v => `images/${v}-${racine.dataset.theme === 'light' ? 'clair' : 'sombre'}.webp`;
function montrer(v, fondu = true) {
  if (!capture || !VUES[v]) return;
  vue = v; depart = performance.now();
  onglets.forEach(b => { const ici = b.dataset.vue === v; b.setAttribute('aria-selected', ici); b.style.setProperty('--avance', 0); });
  const poser = () => { capture.src = fichier(v); capture.alt = VUES[v][0]; if (legende) legende.textContent = VUES[v][1]; };
  if (!fondu || calme.matches) { poser(); return; }
  capture.classList.add('change');
  const suivante = new Image();
  suivante.onload = suivante.onerror = () => { poser(); requestAnimationFrame(() => capture.classList.remove('change')); };
  suivante.src = fichier(v);
}
onglets.forEach(b => b.addEventListener('click', () => { montrer(b.dataset.vue); survol = true; setTimeout(() => { survol = false; depart = performance.now(); }, 12000); }));
addEventListener('netcarto-theme', () => montrer(vue, false));
if (capture) montrer('plan', false);
if (cadre) {
  cadre.addEventListener('pointerenter', () => { survol = true; });
  cadre.addEventListener('pointerleave', () => { survol = false; depart = performance.now() - DUREE * 0.3; cadre.style.setProperty('--rx', 0); cadre.style.setProperty('--ry', 0); });
  cadre.addEventListener('pointermove', e => {
    if (calme.matches || e.pointerType === 'touch') return;
    const r = cadre.getBoundingClientRect();
    cadre.style.setProperty('--rx', (((e.clientX - r.left) / r.width - 0.5) * 5).toFixed(2));
    cadre.style.setProperty('--ry', ((0.5 - (e.clientY - r.top) / r.height) * 4).toFixed(2));
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { aLEcran = e.isIntersecting; depart = performance.now(); }, { threshold: 0.35 }).observe(cadre);
  // Chaque vue passe à la suivante quand sa barre est pleine ; le survol ou un clic met en pause
  const tourner = t => {
    if (aLEcran && !survol && !calme.matches && !document.hidden) {
      const x = (t - depart) / DUREE, actif = onglets.find(b => b.dataset.vue === vue);
      actif?.style.setProperty('--avance', Math.min(1, x).toFixed(3));
      if (x >= 1) { const noms = Object.keys(VUES); montrer(noms[(noms.indexOf(vue) + 1) % noms.length]); }
    } else depart = t - 0;
    requestAnimationFrame(tourner);
  };
  requestAnimationFrame(tourner);
}

/* --- Copier une somme de contrôle ou une commande --- */
async function copier(texte, quoi) {
  try { await navigator.clipboard.writeText(texte); bulle(quoi + ' copiée'); }
  catch { bulle('Copie impossible : sélectionnez le texte à la main'); }
}
for (const b of $$('.copier')) b.addEventListener('click', () => {
  if (b.dataset.texte) return copier(b.dataset.texte, 'Commande');
  const code = $(`[data-somme="${b.dataset.copier}"]`); if (code) copier(code.textContent.trim(), 'Somme de contrôle');
});

/* --- Dernière version publiée : numéro, fichiers, sommes, nouveautés ---
   Le fichier est écrit par outils/actualiser-version.mjs. S'il manque ou s'il est abîmé, la page garde ce qu'elle porte déjà. */
const PREFIXE = 'https://github.com/DevaradjaLessy/Inventaire-r-seau/';
const adresseSure = u => typeof u === 'string' && u.startsWith(PREFIXE);
function afficherVersion(d) {
  if (!d || !/^\d+\.\d+\.\d+$/.test(d.version || '')) return;
  $$('[data-version]').forEach(e => { e.textContent = d.version; });
  if (d.date) $$('[data-date]').forEach(e => { e.textContent = ' — ' + d.date; });
  for (const cle of ['exe', 'zip']) {
    const f = d.fichiers?.[cle]; if (!f || !adresseSure(f.url)) continue;
    $$(`[data-lien="${cle}"]`).forEach(a => { a.href = f.url; });
    $$(`[data-nom="${cle}"]`).forEach(e => { e.textContent = f.nom; });
    $$(`[data-taille="${cle}"]`).forEach(e => { e.textContent = f.taille || ''; });
    if (/^[0-9a-f]{64}$/.test(f.sha256 || '')) $$(`[data-somme="${cle}"]`).forEach(e => { e.textContent = f.sha256; });
  }
  if (adresseSure(d.source)) $$('[data-lien="source"]').forEach(a => { a.href = d.source; });
  const liste = $('#versions');
  if (liste && Array.isArray(d.versions) && d.versions.length) {
    liste.innerHTML = d.versions.map((v, i) => `
      <article class="version montre vu">
        <header><b>${esc(v.version)}</b><time>${esc(v.date)}</time>${i === 0 ? '<em>Dernière version</em>' : ''}</header>
        <p>${riche(v.intro)}</p>
        ${(v.groupes || []).length ? `<details${i === 0 ? ' open' : ''}><summary>Le détail</summary>${v.groupes.map(g => `
          <h4>${esc(g.titre)}</h4><ul>${(g.points || []).map(p => `<li>${riche(p)}</li>`).join('')}</ul>`).join('')}</details>` : ''}
      </article>`).join('');
  }
}
fetch('donnees/version.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(afficherVersion).catch(() => { /* la page garde ses valeurs */ });
