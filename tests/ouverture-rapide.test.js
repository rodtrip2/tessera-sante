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
  const tous = page.concat(L.SUITE, L.A_LA_DEMANDE);
  const fichiers = fs.readdirSync(path.join(__dirname, '..', 'app', 'js')).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  assert.deepEqual(fichiers.filter((f) => !tous.includes(f)), [], 'tout fichier de app/js est chargé');
  assert.deepEqual(tous.filter((f, i) => tous.indexOf(f) !== i), [], 'aucun fichier chargé deux fois');
  // Page : seulement les écrans d'avant la connexion ; chargement.js avant ui.js, main.js en dernier
  const ecransPage = page.filter((f) => /^js\/ui-/.test(f)).sort();
  assert.deepEqual(ecransPage, ['js/ui-formation.js', 'js/ui-hors-reseau.js', 'js/ui-miroir.js', 'js/ui-sauvegarde.js', 'js/ui-verrou.js', 'js/ui-version.js']);
  assert.ok(page.indexOf('js/chargement.js') < page.indexOf('js/ui.js') && page[page.length - 1] === 'js/main.js');
  assert.ok(!L.SUITE.includes('js/demo.js') && L.A_LA_DEMANDE.includes('js/demo.js') && L.SUITE.length > 60, 'jeu de démonstration chargé à la demande (0.127.0)');
  assert.equal(String(T.script('js/demo.js')), 'js/demo.js');
  // 0.128.0 : jeu de démonstration découpé par module, même liste dans demo.js et chargement.js
  globalThis.self = globalThis.self || globalThis;
  const SD = require('../app/js/demo.js') && globalThis.SIC.demo;
  assert.deepEqual(L.A_LA_DEMANDE, ['js/demo.js'].concat(SD.FICHIERS.map((f) => 'js/' + f + '.js')));
  assert.ok(SD.parties().length >= 13 && SD.parties().every((p, i, l) => !i || l[i - 1].rang <= p.rang), 'parties rangées par rang');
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

test('Instantanés des jours clos (0.118.0) : un jour d’avant-hier ou plus ancien est relu d’un seul fichier', async () => {
  const C = globalThis.SIC.crypto;
  const racine = new Repertoire('racine'), d = new Dossier(racine, 'reseau');
  const cle = await C.importerCle(C.b64(C.aleatoire(32)));
  const now = Date.now(), at = (ms) => new Date(ms).toISOString();
  const evt = (t, n) => ({ v: 1, id: t.replace(/[-:]/g, '').replace(/\.\d+/, '') + '_a1_' + n, at: t, by: 'a1', type: 'NOTE', data: {} });
  // Jour clos : 5 jours avant (mois en cours ou précédent, jamais un mois clos), à midi UTC ; jour récent : aujourd'hui
  const jourClos = new Date(now - 5 * 864e5).toISOString().slice(0, 10), midi = Date.parse(jourClos + 'T12:00:00Z');
  for (let i = 1; i <= 3; i++) await d.ecrireEvenement(cle, evt(at(midi + i * 1000), '0000000' + i));
  await d.ecrireEvenement(cle, evt(at(now), '00000009'));
  const instantanes = () => racine.e.has('instantanes') ? [...racine.e.get('instantanes').e.keys()].sort() : [];
  // Compteur des fichiers de saisie ouverts
  let ouverts = 0;
  const lireFichiers = (r) => { for (const v of r.e.values()) { if (v.kind === 'directory') lireFichiers(v); else if (!v.espion) { const g = v.getFile.bind(v); v.getFile = async () => { ouverts++; return g(); }; v.espion = true; } } };

  let r = await d.lireNouveaux(cle, new Set());
  assert.equal(r.evenements.length, 4);
  assert.deepEqual(instantanes(), [jourClos + '.enc'], 'instantané du jour clos écrit, pas du jour en cours');
  // Deuxième poste : le jour clos vient de son instantané, seul le jour récent est lu fichier par fichier
  lireFichiers(racine.e.get('evenements')); ouverts = 0;
  r = await d.lireNouveaux(cle, new Set());
  assert.equal(r.evenements.length, 4);
  assert.equal(ouverts, 1, 'une seule saisie lue à part (aujourd’hui)');
  assert.equal(r.instantanes, 0);
  // Saisie arrivée en retard dans le jour clos : lue à part, instantané réécrit
  await d.ecrireEvenement(cle, evt(at(midi + 9000), '00000004'));
  r = await d.lireNouveaux(cle, new Set());
  assert.equal(r.evenements.length, 5);
  assert.equal(r.instantanes, 1);
  const snap = await d.lireInstantane(cle, jourClos);
  assert.equal(snap.evenements.length, 4);
  // Saisie effacée (fichier supprimé) : jamais rendue par l'instantané ; effacement → instantanés des jours supprimés
  const nom = r.evenements.find((e) => e.id.endsWith('00000001')).id + '.enc';
  await d.supprimerEvenement(nom);
  r = await d.lireNouveaux(cle, new Set());
  assert.ok(!r.evenements.some((e) => e.id + '.enc' === nom));
  await d.supprimerInstantane(jourClos.slice(0, 7));
  assert.deepEqual(instantanes().filter((n) => n.startsWith(jourClos.slice(0, 7))), []);
  // Fichier illisible dans le jour clos : pas d'instantané pour ce jour
  const racine2 = new Repertoire('r2'), d2 = new Dossier(racine2, 'reseau');
  const n2 = await d2.ecrireEvenement(cle, evt(at(midi), '00000001'));
  const j = jourClos.split('-');
  racine2.e.get('evenements').e.get(j[0]).e.get(j[1]).e.get(j[2]).e.get(n2).data = new Uint8Array(10);
  r = await d2.lireNouveaux(cle, new Set());
  assert.equal(r.rejetes.length, 1);
  assert.ok(!racine2.e.has('instantanes') || racine2.e.get('instantanes').e.size === 0);
});
