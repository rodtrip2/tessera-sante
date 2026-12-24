// SPDX-License-Identifier: EUPL-1.2
// Copie locale limitée à des services (0.146.0). Données fictives ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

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
  async removeEntry(n) { if (!this.e.has(n)) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); this.e.delete(n); }
  async isSameEntry(o) { return o === this; }
}
function fichiers(rep, pref = '', res = []) {
  for (const [n, x] of rep.e) { if (x.kind === 'directory') fichiers(x, pref + n + '/', res); else res.push(pref + n); }
  return res;
}
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), copieLocale: require('../app/js/copie-locale.js') });
SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js'); require('../app/js/module-patients.js');
SIC.comptes = require('../app/js/comptes.js'); SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js'); require('../app/js/session.js');
const { Dossier, Session, copieLocale: CL } = SIC, JOUR = 864e5, jour = (n) => new Date(Date.now() + n * JOUR).toISOString().slice(0, 10);
const SV = { services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] };

test('Choix d’une copie : rien de choisi, tout est copié ; service supprimé écarté ; bornes', () => {
  assert.equal(CL.selection(SV, 'm1'), null);
  assert.deepEqual(CL.selection(Object.assign({ copieLocale: { m1: { services: ['U1', 'U9', 'U1'] } } }, SV), 'm1'), { services: ['U1'], jours: 7, personnel: true });
  assert.equal(CL.selection(Object.assign({ copieLocale: { m1: { services: ['U9'] } } }, SV), 'm1'), null);
  assert.equal(CL.selection(Object.assign({ copieLocale: { m1: { services: ['U1'], jours: 0 } } }, SV), 'm1').jours, 0);
  assert.equal(CL.selection(SV, 'constructor'), null);
});

test('Patient : présent, parti depuis peu, parti, d’un autre service, mesure en cours, fusionné, inconnu', () => {
  const st = { patients: { A: { service: 'U1', sejours: [{ entree: jour(-9) }] }, B: { service: 'U1', sejours: [{ sortie: jour(-3) }] }, C: { service: 'U1', sejours: [{ sortie: jour(-20) }] }, D: { service: 'U2' }, E: { service: 'U2' }, F: { fusionneDans: 'A' } }, mesures: { M: { patientId: 'E', service: 'U1' }, N: { patientId: 'D', service: 'U1', fin: 5 } } };
  const g = (id) => CL.patientGarde(st, id, { services: ['U1'], jours: 7 }, Date.now());
  assert.deepEqual(['A', 'B', 'C', 'D', 'E', 'F', 'Z'].map(g), [true, true, false, false, true, true, null]);
});

test('Tri : socle et outils communs gardés, agents selon le réglage, saisie inconnue laissée en l’état', () => {
  const evts = { a: { type: 'X', data: { patientId: 'P' } }, b: { type: 'X', data: { service: 'U2' } }, c: { type: 'ANNULATION', data: { cible: 'b' } }, d: { type: 'LOT', data: {} }, e: { type: 'X', data: {} } };
  const t = (p) => CL.trieur({ services: ['U1'], jours: 7, personnel: p }, { etat: { patients: { P: { service: 'U1' } } }, maintenant: Date.now(), evenement: (id) => evts[id], services: (e) => (e.data.service ? [e.data.service] : []) }), ch = (m, id) => 'modules/' + m + '/evenements/2026/12/24/' + id + '.enc';
  assert.deepEqual(['a', 'b', 'c', 'd', 'e', 'z'].map((x) => t(true)(ch('agenda', x))), [true, false, false, null, null, null]);
  assert.equal(t(true)('socle/evenements/2026/12/24/x.enc'), true); assert.equal(t(true)(ch('messagerie', 'b')), true);
  assert.equal(t(false)(ch('conges', 'z')), false); assert.equal(t(true)(ch('conges', 'b')), false);
});

async function depart() {
  const racine = new Repertoire('Donnees'), admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: SV.services });
  for (const [id, sv, sortie] of [['P1', 'U1'], ['P2', 'U2'], ['P3', 'U1', jour(-20)]]) {
    await admin.enregistrer('PATIENT', { patientId: id, nom: id + ' (fictif)', service: sv });
    await admin.enregistrer('SEJOUR', { patientId: id, sejourId: 'S' + id, entree: jour(-30), sortie, service: sv });
  }
  await admin.enregistrer('MESURE_DEBUT', { mesureId: 'M2', patientId: 'P2', service: 'U2', typeMesure: 'Isolement', debut: Date.now() - 36e5, csi: true });
  const rl = new Repertoire('Poste'), local = new Dossier(rl, 'reseau');
  await admin.synchroniserMiroir(local, { type: 'local', poste: 'PC (fictif)' });
  return { racine, admin, rl, local, id: (await local.lireEtatMiroir()).id };
}
const ouvrir = async (rep) => { const s = new Session(new Dossier(rep, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse('admin', 'mot de passe solide'); return s; };
const saisies = (r) => fichiers(r).filter((c) => /\/evenements\//.test(c));

test('Copie limitée à un service : le reste en est retiré, jamais du dossier principal ; intégrité sans fausse alerte', async () => {
  const { racine, admin, rl, local, id } = await depart(), sync = () => admin.synchroniserMiroir(local, { type: 'local', poste: 'PC (fictif)' });
  assert.ok((await ouvrir(rl)).etat.patients.P2, 'copie complète au départ');
  await admin.enregistrer('CONFIG', { cle: 'copieLocale', valeur: { [id]: { services: ['U1'] } } });
  const total = saisies(racine).length, r = await sync();
  assert.ok(r.retires >= 5); assert.equal(saisies(racine).length, total, 'dossier principal intact');
  assert.deepEqual((await local.lireEtatMiroir()).services, ['U1']);
  let s = await ouvrir(rl);
  assert.ok(s.etat.patients.P1 && !s.etat.patients.P2 && !s.etat.patients.P3 && !s.etat.mesures.M2);
  await s.verifierIntegrite(); assert.equal(s.anomaliesIntegrite(), false, JSON.stringify(s.integrite));
  // Une vraie disparition reste vue
  const perdu = saisies(rl).filter((c) => c.startsWith('modules/patients/'))[0]; const p = perdu.split('/'), d = p.slice(0, -1).reduce((x, k) => x.e.get(k), rl), f = d.e.get(p[p.length - 1]); d.e.delete(p[p.length - 1]);
  s = await ouvrir(rl); await s.verifierIntegrite(); assert.equal(s.anomaliesIntegrite(), true); d.e.set(p[p.length - 1], f);
  // Saisie faite hors réseau : reprise par le dossier principal, sans que rien ne revienne dans la copie
  s = await ouvrir(rl); await s.enregistrer('PATIENT', { patientId: 'P4', nom: 'P4 (fictif)', service: 'U1' });
  assert.ok((await sync()).depuisAutre >= 1); assert.ok(admin.etat.patients.P4 && admin.etat.patients.P2);
  await sync(); const r2 = await sync(); assert.deepEqual([r2.versAutre, r2.depuisAutre, r2.retires], [0, 0, 0]);
  // Patient transféré dans le service : tout son dossier arrive
  await admin.enregistrer('PATIENT', { patientId: 'P2', service: 'U1' }); await sync();
  s = await ouvrir(rl); assert.equal(s.etat.patients.P2.nom, 'P2 (fictif)'); assert.ok(s.etat.mesures.M2);
  // Choix retiré : copie de nouveau complète
  await admin.enregistrer('CONFIG', { cle: 'copieLocale', valeur: {} }); await sync();
  assert.ok((await ouvrir(rl)).etat.patients.P3); assert.ok(!rl.e.has('copie-partielle.json')); assert.equal((await local.lireEtatMiroir()).services, undefined);
});

test('Agent sans la clé d’un module : ce qui était absent le reste, rien d’autre n’est retiré', async () => {
  const { racine, admin, rl, local, id } = await depart();
  await admin.enregistrer('CONFIG', { cle: 'copieLocale', valeur: { [id]: { services: ['U1'] } } });
  await admin.synchroniserMiroir(local, { type: 'local' });
  const avant = saisies(rl).length, d = new Dossier(racine, 'reseau');
  const r = await d.synchroniserAvec(local, { type: 'local', trier: () => null, services: ['U1'] });
  assert.equal(r.retires, 0); assert.ok(saisies(rl).length - avant <= 2);
  assert.ok(!(await ouvrir(rl)).etat.patients.P2);
});

test('Liste de tri pour robocopy et le gardien : écrite dans le dossier principal, suit les patients, jamais dans une copie', async () => {
  const { racine, admin, rl, id } = await depart(), d = admin.dossier, liste = async () => CL.lireListe((await d.lireTris())[id]);
  assert.equal(await admin.trierCopies(), 0); assert.equal(await liste(), null);
  await admin.enregistrer('CONFIG', { cle: 'copieLocale', valeur: { [id]: { services: ['U1'] }, '../x': { services: ['U1'] } } });
  assert.equal(await admin.trierCopies(), 1);
  const l = await liste(), toutes = new Set(saisies(racine));
  assert.equal(l.services, 'U1'); assert.ok(l.chemins.length >= 5 && l.chemins.every((c) => toutes.has(c)), 'chemins réels du dossier');
  assert.equal(await admin.trierCopies(), 0, 'inchangée : pas réécrite');
  // Même tri que la mise à jour faite par Tessera
  await admin.synchroniserMiroir(new Dossier(rl, 'reseau'), { type: 'local', poste: 'PC (fictif)' });
  assert.deepEqual((await new Dossier(rl, 'reseau').lireCopiePartielle()).slice().sort(), l.chemins); assert.ok(!rl.e.has('tri-copies'));
  const local = await ouvrir(rl); assert.equal(await local.trierCopies(), 0);
  await admin.enregistrer('PATIENT', { patientId: 'P2', service: 'U1' }); await admin.trierCopies();
  assert.ok((await liste()).chemins.length < l.chemins.length, 'patient arrivé dans le service : retiré de la liste');
  await admin.enregistrer('CONFIG', { cle: 'copieLocale', valeur: {} }); assert.equal(await admin.trierCopies(), 1); assert.equal(await liste(), null);
});

test('Liste de tri : forme contrôlée, saisie inconnue de l’agent laissée dans l’état d’avant', () => {
  const c = (n) => 'modules/patients/evenements/2026/12/24/20261224T100000_u1_' + n + '.enc', t = CL.ecrireListe([c('b'), c('a'), '../coffre.json'], ['U1', 'U 2'], '2026-12-24T10:00:00.000Z');
  assert.deepEqual(CL.lireListe(t), { services: 'U1', chemins: [c('a'), c('b')] });
  assert.equal(CL.lireListe(t.replace('fin 2\n', '')), null); assert.equal(CL.lireListe(t.replace(c('a'), '../x')), null); assert.equal(CL.lireListe(''), null);
  assert.deepEqual(CL.lireListe(CL.ecrireListe([], ['U1'], 'x')).chemins, []);
  const places = { [c('a')]: true, [c('d')]: false, [c('e')]: null };
  assert.deepEqual(CL.nouvelleListe([c('a'), c('b')], Object.keys(places), (x) => places[x]), [c('b'), c('d')]);
});
