// SPDX-License-Identifier: EUPL-1.2
// Ouverture plus rapide (0.116.0) : journaux lus en même temps, chronomètre de l'ouverture, outil en cache d'abord : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

// Dossier simulé : sous-ensemble de l'API File System Access utilisé par store.js
class Fichier {
  constructor(name) { this.name = name; this.kind = 'file'; this.data = new Uint8Array(); this.modifie = 0; }
  async getFile() { const d = this.data; return { size: d.length, lastModified: this.modifie, arrayBuffer: async () => d.slice().buffer }; }
  async createWritable() { let tampon; return { write: async (o) => { tampon = new Uint8Array(o); }, close: async () => { this.data = tampon; this.modifie = Date.now() + (Fichier.horloge = (Fichier.horloge || 0) + 1); } }; }
}
class Repertoire {
  constructor(name) { this.name = name; this.kind = 'directory'; this.e = new Map(); }
  async getDirectoryHandle(n, o) { return this.obtenir(n, o, Repertoire); }
  async getFileHandle(n, o) { return this.obtenir(n, o, Fichier); }
  obtenir(n, o, Type) {
    if (!this.e.has(n)) { if (!(o && o.create)) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); this.e.set(n, new Type(n)); }
    return this.e.get(n);
  }
  async *values() { for (const v of [...this.e.values()]) yield v; }
  async *keys() { for (const k of [...this.e.keys()]) yield k; }
  async removeEntry(n) { this.e.delete(n); }
  async isSameEntry(o) { return o === this; }
}

globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');

globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const C = globalThis.SIC.crypto;
const M = globalThis.SIC.model;

async function nouveauDossier() {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  const code = await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  return { racine, admin, code };
}
async function connecter(racine) {
  const s = new Session(new Dossier(racine, 'reseau'));
  await s.chargerCoffre();
  await s.connexionMotDePasse('admin', 'mot de passe solide');
  return s;
}
/** Noms des fichiers de saisie d'un journal (chemin depuis la racine : ['socle'] ou ['modules', 'isocont']). */
function saisiesDe(racine, chemin) {
  let rep = racine;
  for (const p of chemin.concat(['evenements'])) { if (!rep.e.has(p)) return []; rep = rep.e.get(p); }
  const res = [];
  (function parcourir(r) { for (const v of r.e.values()) { if (v.kind === 'directory') parcourir(v); else res.push(v.name.replace(/\.enc$/, '')); } })(rep);
  return res;
}

test('Journaux lus en même temps : même résultat qu’une lecture l’un après l’autre, chronomètre rempli', async () => {
  const { racine, admin } = await nouveauDossier();
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'Unité 1 (fictive)' }] });
  const m = await admin.enregistrer('MESURE_DEBUT', { mesureId: 'M1', patientId: 'P', service: 'U1', typeMesure: 'Isolement', debut: Date.now() - 3600e3, csi: true });
  const s = await connecter(racine);
  // Toutes les saisies écrites par l'administrateur sont relues, du socle comme du module
  const ids = new Set(s.evts.map((e) => e.id));
  admin.evts.forEach((e) => assert.ok(ids.has(e.id), 'saisie relue : ' + e.type));
  assert.ok(ids.has(m.id));
  assert.equal(s.evts.length, admin.evts.length);
  // Ordre des journaux conservé : socle d'abord
  const premierModule = s.evts.findIndex((e) => e.id === m.id), dernierSocle = s.evts.map((e) => saisiesDe(racine, ['socle']).includes(e.id)).lastIndexOf(true);
  assert.ok(dernierSocle < premierModule, 'saisies du socle avant celles du module');
  const c = s.chronometre();
  assert.ok(c && c.mode === 'mot de passe');
  assert.ok(c.etapes.deverrouillage >= 0 && c.etapes.lecture >= 0 && c.etapes.verification >= 0 && c.etapes.calcul >= 0);
  assert.equal(c.saisies, s.evts.length);
  assert.ok('socle' in c.journaux && 'isocont' in c.journaux);
  assert.ok(c.pret >= c.etapes.deverrouillage);
  // Premier écran affiché par l'interface : fin du chronomètre, les synchronisations suivantes n'y ajoutent rien
  const fin = s.chronoFin();
  assert.ok(fin.total >= fin.pret);
  assert.equal(s.chronoFin(), null);
  await s.synchroniser();
  assert.equal(s.chronometre().total, fin.total);
});

test('Journal illisible : les autres journaux sont lus quand même, l’interruption est signalée', async () => {
  const { racine, admin } = await nouveauDossier();
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'Unité 1 (fictive)' }] });
  await admin.enregistrer('MESURE_DEBUT', { mesureId: 'M1', patientId: 'P', service: 'U1', typeMesure: 'Isolement', debut: Date.now() - 3600e3, csi: true });
  const s = new Session(new Dossier(racine, 'reseau'));
  await s.chargerCoffre();
  const lire = Dossier.prototype.lireNouveaux;
  let appels = 0;
  Dossier.prototype.lireNouveaux = async function () { appels++; if (appels === 1) throw new Error('partage indisponible (fictif)'); return lire.apply(this, arguments); };
  try { await s.connexionMotDePasse('admin', 'mot de passe solide'); } finally { Dossier.prototype.lireNouveaux = lire; }
  assert.ok(appels >= 2);
  assert.match(s.interruption || '', /partage indisponible/);
  assert.ok(s.evts.length > 0, 'les autres journaux sont lus');
});

test('Chronomètre : lignes affichées dans « À propos »', () => {
  const l = Session.lignesChrono({ page: 120, scripts: 2620, ecran: 2900, fichiers: 159, enCache: 159 },
    { mode: 'mot de passe', etapes: { deverrouillage: 650, lecture: 3000, verification: 800, calcul: 400 }, journaux: { socle: 900, isocont: 2500, agenda: 50 }, saisies: 1234, pret: 4900, total: 5300 });
  assert.deepEqual(l.avant.map((x) => [x.libelle, x.duree]), [
    ['Page reçue du serveur', '0,1 s'], ['Chargement des scripts de l’outil', '2,5 s'], ['Lecture du dossier et du coffre', '0,3 s'], ['Total : premier écran affiché', '2,9 s']]);
  assert.match(l.avant[1].detail, /159 fichiers, dont 159 depuis le cache du poste/);
  assert.deepEqual(l.connexion.map((x) => x.duree), ['0,7 s', '3,0 s', '0,8 s', '0,4 s', '0,4 s', '5,3 s']);
  assert.match(l.connexion[1].detail, /1234 saisies lues/);
  assert.deepEqual(l.journaux.map((j) => j.nom), ['isocont', 'socle', 'agenda']);
  assert.equal(l.journaux[2].duree, '< 0,1 s');
  assert.deepEqual(Session.lignesChrono(null, null), { avant: [], connexion: [], journaux: [] });
});

test('Outil gardé hors réseau : fichiers servis par le cache d’abord, page contrôlée par son empreinte', () => {
  const sw = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'sw.js'), 'utf8');
  const fetchHandler = sw.slice(sw.indexOf("self.addEventListener('fetch'"));
  // Cache consulté avant le réseau pour les fichiers ; aucune réponse du réseau mise en cache sans contrôle
  assert.ok(fetchHandler.indexOf('caches.match(req, { cacheName: CACHE })') < fetchHandler.indexOf('fetch(req'));
  assert.ok(!/c\.put\(|cache\.put\(/.test(fetchHandler));
  // Page : servie depuis le réseau seulement si elle a l'empreinte de la version en cache (adaptation retirée)
  assert.match(sw, /async function page\(req\)/);
  assert.match(sw, /sansAdaptation\(await r\.clone\(\)\.arrayBuffer\(\)\)/);
  assert.match(sw, /recue === attendue \? r : enCache/);
});

test('Chargement en deux temps (0.117.0) : chaque fichier chargé une fois, écrans des modules après le premier écran', () => {
  const fs = require('fs'), path = require('path');
  require('../app/js/confiance.js');
  require('../app/js/chargement.js');
  const L = globalThis.SIC.chargement, T = globalThis.SIC.confiance;
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  const page = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const tous = page.concat(L.SUITE);
  const fichiers = fs.readdirSync(path.join(__dirname, '..', 'app', 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  assert.deepEqual(fichiers.filter((f) => !tous.includes(f)), [], 'tout fichier de app/js est chargé');
  assert.deepEqual(tous.filter((f, i) => tous.indexOf(f) !== i), [], 'aucun fichier chargé deux fois');
  // Page : seulement les écrans d'avant la connexion ; chargement.js avant ui.js, main.js en dernier
  const ecransPage = page.filter((f) => /^js\/ui-/.test(f)).sort();
  assert.deepEqual(ecransPage, ['js/ui-formation.js', 'js/ui-hors-reseau.js', 'js/ui-miroir.js', 'js/ui-sauvegarde.js', 'js/ui-verrou.js', 'js/ui-version.js']);
  assert.ok(page.indexOf('js/chargement.js') < page.indexOf('js/ui.js') && page[page.length - 1] === 'js/main.js');
  assert.ok(L.SUITE.includes('js/demo.js') && L.SUITE.length > 60);
  // Trusted Types : les fichiers de la liste sont acceptés, aucun autre
  assert.equal(String(T.script('js/ui-agenda.js')), 'js/ui-agenda.js');
  for (const u of ['js/session.js', 'js/ui-agenda.js?x', '../js/ui-agenda.js', 'js/inconnu.js']) assert.throws(() => T.script(u), /refusée/, u);
  // L'interface attend la fin du chargement avant la connexion et l'initialisation d'un dossier
  const ui = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'ui.js'), 'utf8');
  assert.match(ui, /async function apres\(jeu\) \{\s+await outilCharge\(bouton\);/);
  assert.match(ui, /await outilCharge\(bouton\);[^\n]*\n\s+bouton\.textContent = 'Chiffrement en cours…';\n\s+var code = await App\.session\.initialiser/);
});

test('Chronomètre : reste de l’outil chargé après le premier écran', () => {
  const l = Session.lignesChrono({ page: 100, scripts: 1100, ecran: 1300, fichiers: 89, suite: { debut: 1300, fin: 2500, fichiers: 71 } }, null);
  const s = l.avant.find((x) => /Reste de l’outil/.test(x.libelle));
  assert.equal(s.duree, '1,2 s');
  assert.match(s.detail, /71 fichiers/);
  assert.match(Session.lignesChrono({ scripts: 1, ecran: 2, suite: { debut: 2, fin: null, fichiers: 71 } }, null).avant.find((x) => /Reste/.test(x.libelle)).detail, /en cours/);
});
