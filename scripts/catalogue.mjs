// SPDX-License-Identifier: EUPL-1.2
// Catalogue des modules (0.129.0, point 6 du porteur : modules gratuits seulement ; docs/modules.md § 9 bis).
// Usage :
//   node scripts/catalogue.mjs --ecrire     empreintes des fichiers recalculées, page catalogue/index.html régénérée
//   node scripts/catalogue.mjs --verifier   contrôle (code 1 en cas d'écart) : liste lisible par Tessera, gratuité,
//                                           licence libre, fichiers présents et empreintes exactes, fiche conforme à la
//                                           liste, module conforme à la charte (verifier-module.mjs), page à jour
// Les chemins des fichiers partent de la racine du dépôt, qui est aussi celle du site publié.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const racine = new URL('..', import.meta.url).pathname;
const require = createRequire(import.meta.url);
const CAT = join(racine, 'catalogue', 'catalogue.json'), PAGE = join(racine, 'catalogue', 'index.html');
const Catalogue = require('../app/js/catalogue.js');
const LICENCES = ['EUPL-1.2', 'GPL-2.0-only', 'GPL-3.0-only', 'AGPL-3.0-only', 'LGPL-2.1-only', 'LGPL-3.0-only', 'MPL-2.0', 'EPL-1.0', 'CECILL-2.1', 'OSL-3.0', 'CC-BY-SA-3.0'];

const empreinte = (f) => 'sha256-' + createHash('sha256').update(readFileSync(join(racine, f))).digest('base64');
const echapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Page publiée du catalogue : statique, sans script, lisible par un administrateur avant tout téléchargement. */
export function page(brut) {
  const c = Catalogue.lire(brut);
  const lignes = c.modules.map((m) => {
    const versions = m.versions.slice().reverse().map((v) => `
        <li${v.etat === 'retire' ? ' class="retire"' : ''}><b>Version ${echapper(v.version)}</b>${v.socle ? ` — Tessera ${echapper(v.socle)} ou plus récent` : ''}${v.ajouteLe ? ` — ajoutée le ${echapper(v.ajouteLe.split('-').reverse().join('/'))}` : ''}${v.etat === 'retire' ? ` — <b>retirée</b>${v.motif ? ' : ' + echapper(v.motif) : ''}` : ''}
          <ul>${v.fichiers.map((f) => `
            <li>${v.etat === 'retire' ? `<code>${echapper(f.nom)}</code>` : `<a href="../${echapper(f.chemin)}" download>${echapper(f.nom)}</a>`} <code class="empreinte">${echapper(f.integrite)}</code></li>`).join('')}
          </ul>
        </li>`).join('');
    return `
    <section class="module">
      <h2>${echapper(m.libelle)}${m.exemple ? ' <span class="exemple">exemple fictif</span>' : ''}</h2>
      <p>${echapper(m.description)}</p>
      <p class="muted">Identifiant : <code>${echapper(m.identifiant)}</code> — auteur : ${echapper(m.auteur)} — licence : ${echapper(m.licence)} — gratuit${m.depot ? ` — <a href="${echapper(m.depot)}">code source</a>` : ''}</p>
      <ul class="versions">${versions}
      </ul>
    </section>`;
  }).join('');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
  <title>${echapper(c.nom)}</title>
  <link rel="stylesheet" href="catalogue.css">
</head>
<body>
  <main>
    <h1>${echapper(c.nom)}</h1>
    <p>Modules d’autres développeurs, <b>gratuits</b> et sous <b>licence libre</b>, relus par le projet Tessera Santé avant leur ajout. Tessera ne se connecte jamais à ce catalogue : l’administrateur télécharge les fichiers d’un module et la <a href="catalogue.json" download>liste du catalogue</a>, puis les choisit dans Administration → Modules installés. Tessera vérifie que les fichiers sont bien ceux relus ici (empreintes SHA-256) et signale une version retirée.</p>
    <p class="muted">Mise à jour : ${echapper((c.misAJour || '').split('-').reverse().join('/'))}. Règles d’entrée : <a href="../docs/modules.md">guide des modules</a>, § 9 bis. Un module reste à relire et à approuver par l’établissement, qui décide de ses permissions.</p>${lignes || '\n    <p>Aucun module pour l’instant.</p>'}
  </main>
</body>
</html>
`;
}

/** Contrôle complet : renvoie la liste des écarts (vide si tout est conforme). */
export function verifier() {
  const err = [], brut = JSON.parse(readFileSync(CAT, 'utf8'));
  let c;
  try { c = Catalogue.lire(brut); } catch (e) { return [e.message]; }
  if (c.ecartees) err.push(c.ecartees + ' entrée(s) écartée(s) par Tessera (forme, gratuité ou versions)');
  if ((brut.modules || []).some((m) => m.gratuit !== true)) err.push('chaque module doit être gratuit (« gratuit »: true) : le catalogue ne référence que des modules gratuits');
  c.modules.forEach((m) => {
    if (!LICENCES.includes(m.licence)) err.push(m.id + ' : licence libre attendue (' + LICENCES.join(', ') + ')');
    m.versions.filter((v) => v.etat === 'publie').forEach((v) => {
      const n = m.id + ' ' + v.version + ' : ';
      v.fichiers.forEach((f) => {
        if (!existsSync(join(racine, f.chemin))) err.push(n + 'fichier absent : ' + f.chemin);
        else if (empreinte(f.chemin) !== f.integrite) err.push(n + 'empreinte inexacte : ' + f.chemin + ' (node scripts/catalogue.mjs --ecrire)');
      });
      const fj = v.fichiers.find((f) => f.nom === 'module.json'), logique = v.fichiers.find((f) => f.nom === 'module-' + m.id + '.js');
      if (!fj || !logique) { err.push(n + 'fiche module.json et fichier module-' + m.id + '.js attendus'); return; }
      if (!existsSync(join(racine, fj.chemin))) return;
      const fiche = JSON.parse(readFileSync(join(racine, fj.chemin), 'utf8'));
      if (fiche.identifiant !== m.identifiant) err.push(n + 'identifiant de la fiche différent : ' + fiche.identifiant);
      if (fiche.version !== v.version) err.push(n + 'version de la fiche différente : ' + fiche.version);
      if (fiche.licence !== m.licence) err.push(n + 'licence de la fiche différente : ' + fiche.licence);
      if (((fiche.dependances || {}).socle || '') !== v.socle) err.push(n + 'version de Tessera exigée différente : ' + (fiche.dependances || {}).socle);
      const scripts = [logique].concat(v.fichiers.filter((f) => f.nom !== 'module.json' && f !== logique)).map((f) => join(racine, f.chemin));
      const r = spawnSync(process.execPath, [join(racine, 'scripts', 'verifier-module.mjs')].concat(scripts, [join(racine, fj.chemin)]), { encoding: 'utf8' });
      if (r.status !== 0) err.push(n + 'non conforme à la charte : ' + (r.stdout + r.stderr).trim().split('\n').slice(0, 5).join(' / '));
    });
  });
  if (!existsSync(PAGE) || readFileSync(PAGE, 'utf8') !== page(brut)) err.push('page catalogue/index.html à régénérer (node scripts/catalogue.mjs --ecrire)');
  return err;
}

if (process.argv[1] && process.argv[1].endsWith('catalogue.mjs')) {
  if (process.argv.includes('--ecrire')) {
    const brut = JSON.parse(readFileSync(CAT, 'utf8'));
    brut.modules.forEach((m) => m.versions.forEach((v) => { if (v.etat !== 'retire') v.fichiers.forEach((f) => { if (existsSync(join(racine, f.chemin))) f.integrite = empreinte(f.chemin); }); }));
    writeFileSync(CAT, JSON.stringify(brut, null, 2) + '\n');
    writeFileSync(PAGE, page(brut));
    console.log('Catalogue : empreintes et page à jour (' + brut.modules.length + ' module(s)).');
  } else {
    const err = verifier();
    if (err.length) { console.log(err.map((e) => '✗ ' + e).join('\n')); process.exit(1); }
    console.log('Catalogue conforme.');
  }
}
