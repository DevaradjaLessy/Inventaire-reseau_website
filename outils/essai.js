/* Essai de la page dans un vrai navigateur (Chromium, par Playwright).
   Usage :  NODE_PATH=<node_modules où Playwright est installé> node outils/essai.js [dossier des captures]
   Vérifie : aucune erreur de script, aucune adresse extérieure appelée, la scène 3D démarre, les cinq actes s'atteignent,
   la version publiée s'affiche, les deux thèmes, et la largeur d'un téléphone (390 px). Sort avec le code 1 au premier écart.
   Avec un dossier en argument, il y range des captures à regarder. */
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const RACINE = path.resolve(__dirname, '..'), SORTIE = process.argv[2] ? path.resolve(process.argv[2]) : null;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const ecarts = [], noter = m => { ecarts.push(m); console.error('  ✖ ' + m); };

(async () => {
  if (SORTIE) fs.mkdirSync(SORTIE, { recursive: true });
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'), f = path.join(RACINE, rel);
    if (!f.startsWith(RACINE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const adresse = `http://127.0.0.1:${srv.address().port}/`;
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const version = JSON.parse(fs.readFileSync(path.join(RACINE, 'donnees', 'version.json'), 'utf8')).version;

  async function passage(nom, { largeur, hauteur, theme, echelle = 1 }) {
    const ctx = await nav.newContext({ viewport: { width: largeur, height: hauteur }, deviceScaleFactor: echelle, colorScheme: theme });
    const page = await ctx.newPage();
    page.on('pageerror', e => noter(`${nom} — erreur de script : ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') noter(`${nom} — console : ${m.text()}`); });
    page.on('request', r => { if (!r.url().startsWith(adresse) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) noter(`${nom} — adresse extérieure appelée : ${r.url()}`); });
    page.on('response', r => { if (r.status() >= 400) noter(`${nom} — ${r.status()} pour ${r.url()}`); });
    await page.goto(adresse, { waitUntil: 'load' });
    await page.waitForSelector('#scene.prete, #scene.sans-3d', { timeout: 30000 }).catch(() => noter(`${nom} — la scène 3D n'a pas démarré`));
    if (await page.locator('#scene.sans-3d').count()) noter(`${nom} — WebGL indisponible : la scène est remplacée par une image`);
    const vue = async n => { if (SORTIE) await page.screenshot({ path: path.join(SORTIE, `${nom}-${n}.png`) }); };
    if ((await page.locator('html').getAttribute('data-theme')) !== (theme === 'light' ? 'light' : 'dark')) noter(`${nom} — le thème ne suit pas le réglage du système`);
    await page.waitForFunction(v => [...document.querySelectorAll('[data-version]')].every(e => e.textContent === v), version, { timeout: 5000 }).catch(() => noter(`${nom} — la version ${version} n'est pas affichée partout`));
    await page.waitForTimeout(1500); await vue('0-accueil');
    for (const [k, n] of [[1, 'plan'], [2, 'cablage'], [3, 'baie'], [4, 'topologie']]) {
      await page.evaluate(i => window.scrollTo(0, i * innerHeight), k); await page.waitForTimeout(1900);
      const visible = await page.evaluate(i => +getComputedStyle(document.querySelector(`.acte[data-acte="${i}"]`)).opacity, k);
      if (visible < 0.9) noter(`${nom} — le texte de l'acte ${k} n'est pas visible (opacité ${visible})`);
      await vue(`${k}-${n}`);
    }
    for (const id of ['fonctions', 'apercu', 'principe', 'ia', 'confiance', 'installer', 'nouveautes']) {
      await page.evaluate(i => document.getElementById(i).scrollIntoView({ block: 'start' }), id); await page.waitForTimeout(1300);
      await vue('s-' + id);
    }
    const debord = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (debord > 1) noter(`${nom} — la page déborde en largeur de ${debord} px`);
    const liens = await page.evaluate(() => [...document.querySelectorAll('[data-lien]')].map(a => a.href));
    if (!liens.length || liens.some(u => !u.includes(version))) noter(`${nom} — un lien de téléchargement ne porte pas la version ${version}`);
    if (!(await page.locator('#versions .version').count())) noter(`${nom} — aucune nouveauté affichée`);
    await ctx.close();
  }
  await passage('ordinateur-sombre', { largeur: 1440, hauteur: 860, theme: 'dark' });
  await passage('ordinateur-clair', { largeur: 1440, hauteur: 860, theme: 'light' });
  await passage('telephone', { largeur: 390, hauteur: 780, theme: 'dark', echelle: 2 });
  await nav.close(); srv.close();
  console.log(ecarts.length ? `${ecarts.length} écart(s).` : 'Page vérifiée : aucun écart.');
  process.exit(ecarts.length ? 1 : 0);
})().catch(e => { console.error('ÉCHEC', e.message.split('\n').slice(0, 5).join('\n')); process.exit(1); });
