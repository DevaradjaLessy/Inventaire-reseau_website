/* Où en est le défilement dans la scène d'ouverture : un nombre de 0 (accueil) à 4 (topologie), avec ses décimales.
   La scène 3D et les textes posés dessus lisent la même valeur. */
const scene = document.getElementById('scene');
export const ACTES = 5;

export function progression() {
  if (!scene) return 0;
  const haut = -scene.getBoundingClientRect().top, pas = window.innerHeight || 1;
  return Math.max(0, Math.min(ACTES - 1 + 0.6, haut / pas));
}

export function versActe(n) {
  if (!scene) return;
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: scene.offsetTop + n * window.innerHeight, behavior: doux ? 'smooth' : 'auto' });
}

/* Vrai tant que la scène est à l'écran : hors de vue, rien n'a besoin d'être calculé. */
export function sceneVisible() {
  if (!scene) return false;
  const r = scene.getBoundingClientRect();
  return r.bottom > 0 && r.top < window.innerHeight;
}
