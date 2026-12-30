/* Refait les captures d'écran de la page, à partir de la démonstration de NetCarto (données fictives uniquement).
   Usage :  NODE_PATH=<node_modules où Playwright est installé> node outils/captures.js <dossier du code de NetCarto> <dossier de sortie>
   Chaque vue est prise deux fois : thème sombre (« -sombre ») et thème clair (« -clair »). Les images sortent en PNG ;
   les convertir ensuite en WebP (voir LISEZ-MOI). Regarder chaque image avant de la ranger dans « images/ ». */
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const DEPOT = path.resolve(process.argv[2] || ''), SORTIE = path.resolve(process.argv[3] || 'captures');
if (!fs.existsSync(path.join(DEPOT, 'index.html'))) { console.error('Dossier du code de NetCarto introuvable.'); process.exit(2); }
fs.mkdirSync(SORTIE, { recursive: true });
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const pause = (page, ms = 600) => page.waitForTimeout(ms);
const pret3d = (page, nom = 'main') => page.waitForFunction(n => NetCarto.Views3D[n]?.ok && !NetCarto.Views3D[n].anim, nom, { timeout: 30000 });
const onglet = async (page, texte) => { await page.click(`#tabs button:has-text("${texte}")`); await pause(page, 700); };

(async () => {
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'), f = path.join(DEPOT, rel);
    if (!f.startsWith(DEPOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const adresse = `http://127.0.0.1:${srv.address().port}/`, notes = [];
  const nav = await chromium.launch({ args: ARGS });
  for (const theme of ['sombre', 'clair']) {
    const ctx = await nav.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage(); page.on('pageerror', e => notes.push(theme + ' — erreur de page : ' + e.message));
    await page.goto(adresse); await page.waitForFunction(() => window.NetCarto?.Store.db);
    if (theme === 'clair') { await page.click('[data-act=theme]'); await pause(page); }
    const vue = async n => { await page.screenshot({ path: path.join(SORTIE, `${n}-${theme}.png`) }); };
    const etape = async (nom, f) => { try { await f(); } catch (e) { notes.push(`${theme} — ${nom} : ${e.message.split('\n')[0]}`); } };
    const ids = await page.evaluate(() => { const d = NetCarto.Store.db, bat = d.buildings.find(b => b.code === 'A'), dev = d.devices.find(x => x.hostname === 'SW-A1-ACC-01');
      return { etage: d.floors.find(f => f.buildingId === bat.id && f.level === 1).id, prise: d.outlets.find(o => o.label === 'A1-010').id, dev: dev.id }; });
    await etape('plan', async () => { await page.evaluate(i => NetCarto.select(i, { view: 'plan' }), ids.etage); await pause(page, 900); await vue('plan'); });
    await etape('trace', async () => { await page.evaluate(i => NetCarto.select(i, { view: 'plan' }), ids.prise); await pause(page);
      await page.click('#detail [data-act=trace]'); await pause(page, 900); await vue('trace'); });
    await etape('topologie', async () => { await page.evaluate(i => NetCarto.select(i, { view: 'topo' }), ids.prise); await pause(page, 1200); await vue('topologie');
      await page.click('[data-act=trace-clear]').catch(() => {}); });
    await etape('baie', async () => { await page.evaluate(i => NetCarto.select(i, { view: 'rack' }), ids.dev); await pret3d(page);
      await page.evaluate(() => NetCarto.Views3D.main.frameAll()); await pause(page, 400); await pret3d(page); await pause(page, 1500); await vue('baie'); });
    await etape('piece', async () => {
      await page.evaluate(async () => {
        const d = NetCarto.Store.db, { boitesVersObj } = await import('./js/services/modele-obj.js');
        const r = d.rooms.find(x => x.type === 'office' && d.outlets.some(o => o.roomId === x.id));
        const obj = boitesVersObj([{ nom: 'Cloison nord', matiere: 'mur', x: 0, y: 0, z: 0, l: r.w, h: 2.7, p: 0.1 }, { nom: 'Cloison ouest', matiere: 'mur', x: 0, y: 0, z: 0.1, l: 0.1, h: 2.7, p: r.h - 0.1 },
          { nom: 'Cloison est', matiere: 'mur', x: r.w - 0.1, y: 0, z: 0.1, l: 0.1, h: 2.7, p: r.h - 0.1 }, { nom: 'Cloison vitree', matiere: 'verre', x: 0.1, y: 0, z: r.h - 0.08, l: r.w - 0.2, h: 2.7, p: 0.08 },
          { nom: 'Bureau 1', matiere: 'bois', x: 1, y: 0.72, z: 1.2, l: 1.6, h: 0.04, p: 0.8 }, { nom: 'Pied 1', matiere: 'metal', x: 1.05, y: 0, z: 1.25, l: 0.05, h: 0.72, p: 0.7 }, { nom: 'Pied 2', matiere: 'metal', x: 2.5, y: 0, z: 1.25, l: 0.05, h: 0.72, p: 0.7 },
          { nom: 'Bureau 2', matiere: 'bois', x: 4.6, y: 0.72, z: 5.5, l: 1.6, h: 0.04, p: 0.8 }, { nom: 'Pied 3', matiere: 'metal', x: 4.65, y: 0, z: 5.55, l: 0.05, h: 0.72, p: 0.7 }, { nom: 'Pied 4', matiere: 'metal', x: 6.1, y: 0, z: 5.55, l: 0.05, h: 0.72, p: 0.7 },
          { nom: 'Armoire', matiere: 'metal', x: r.w - 1.3, y: 0, z: 0.15, l: 1, h: 1.9, p: 0.45 }, { nom: 'Plante', matiere: 'plante', x: 0.3, y: 0, z: r.h - 0.7, l: 0.35, h: 1.1, p: 0.35 }]);
        NetCarto.Store.commit('edit', 'Fichier 3D', () => { r.model3d = obj; }, r.id); NetCarto.select(r.id, { view: 'piece' });
      });
      await page.waitForFunction(() => NetCarto.Views3D.piece?.ok && NetCarto.Views3D.piece.kind === 'room' && !NetCarto.Views3D.piece.anim, null, { timeout: 30000 });
      await pause(page, 1200); await vue('piece'); });
    await etape('inventaire', async () => { await onglet(page, 'Inventaire'); await vue('inventaire'); });
    await etape('tableau', async () => { await onglet(page, 'Tableau'); await pause(page, 800); await vue('tableau'); });
    await ctx.close();
  }
  await nav.close(); srv.close();
  console.log(notes.join('\n') || 'aucune note');
})().catch(e => { console.error('ÉCHEC', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
