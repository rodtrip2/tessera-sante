// SPDX-License-Identifier: EUPL-1.2
// Tests d’attaque (constats Q2 / Q4 de l’audit, 0.109.0) : marques d’effacement glissées sur le partage. Données fictives : npm test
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
function tousFichiers(rep, pref = '', res = []) {
  for (const [n, x] of rep.e) { if (x.kind === 'directory') tousFichiers(x, pref + n + '/', res); else res.push(pref + n); }
  return res;
}
const CV = require('../app/js/conservation.js');
const V = require('../app/js/validations.js');
globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js');
require('../app/js/module-patients.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
globalThis.SIC.validations = V;
globalThis.SIC.conservation = CV;
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const aujourdhui = new Date().toISOString().slice(0, 10);
const plusTard = Date.now() + 3 * 365.25 * 864e5;

async function co(racine, login, mdp) { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; }
async function equipe() {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }] });
  await admin.enregistrer('CONFIG', { cle: 'conservation', valeur: { patientsAns: 1, registreAns: 2 } });
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'effacement-donnees': { etat: 'avis', date: aujourdhui, auteur: 'Admin (fictif)', reference: 'Avis (fictif)' } } } });
  await admin.creerComptes([{ nom: 'IDE (fictif)', login: 'ide', motDePasse: 'mot de passe ide solide', roles: ['IDE'], services: ['U1'] }]);
  await admin.enregistrer('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)', prenom: 'Camille', service: 'U1' });
  await admin.enregistrer('SEJOUR', { patientId: 'P1', sejourId: 'S1', entree: '2026-01-02', sortie: '2026-02-01', service: 'U1' });
  await admin.enregistrer('PATIENT', { patientId: 'P2', nom: 'BRAVO (fictif)', prenom: 'Lou', service: 'U1' });
  return { racine, admin };
}
const nomsSaisies = (rep, pref = '', res = []) => { for (const [n, x] of rep.e) { if (x.kind === 'directory') nomsSaisies(x, pref + n + '/', res); else if (/evenements\//.test(pref)) res.push(n); } return res; };

test('Marque d’effacement glissée par un agent : ignorée par le dossier de secours et la réparation, signalée', async () => {
  const { racine, admin } = await equipe();
  const secours = new Repertoire('Secours');
  await admin.synchroniserMiroir(new Dossier(secours, 'reseau'));
  // L'agent repère sur le partage le fichier d'une saisie de P2 et glisse une marque qui le désigne
  const cible = admin.evts.find((e) => e.type === 'PATIENT' && e.data.patientId === 'P2').id + '.enc';
  const ide = await co(racine, 'ide', 'mot de passe ide solide');
  await ide.dossier.ecrireEffacement('EF0123456789ab', { id: 'EF0123456789ab', le: new Date().toISOString(), noms: [cible] });
  // Marque signée par l'agent lui-même : ignorée aussi (seul un administrateur efface)
  const fausse = { v: 1, id: 'EFabcdef012345', at: new Date().toISOString(), by: ide.utilisateur.id, type: 'EFFACEMENT', noms: [cible] };
  await ide.dossier.ecrireEffacement(fausse.id, fausse);
  const admin2 = await co(racine, 'admin', 'mot de passe solide');
  const r = await admin2.synchroniserMiroir(new Dossier(secours, 'reseau'));
  assert.equal(r.effaces, 0);
  assert.ok(r.marquesRefusees.length >= 2, 'les deux marques sont refusées');
  assert.ok(nomsSaisies(racine).includes(cible), 'saisie gardée dans le dossier des données');
  assert.ok(nomsSaisies(secours).includes(cible), 'saisie gardée dans le dossier de secours');
  assert.ok(admin2.evts.some((e) => e.type === 'COMPTE' && /non authentique/.test(e.data.libelle || '')), 'signalé au journal');
  // Réparation depuis une copie : la saisie retirée à la main est remise malgré la marque
  const copie = await admin2.dossier.copieComplete();
  (function retirer(d) { for (const [n, x] of d.e) { if (x.kind === 'directory') retirer(x); else if (n === cible) d.e.delete(n); } })(racine);
  const rap = await admin2.reparerDepuisCopie(copie);
  assert.ok(rap.remis.some((c) => c.endsWith(cible)), 'remise par la réparation');
});

test('Effacement par l’administrateur : sa marque signée reste suivie par le dossier de secours', async () => {
  const { racine, admin } = await equipe();
  const secours = new Repertoire('Secours');
  await admin.synchroniserMiroir(new Dossier(secours, 'reseau'));
  const res = await admin.effacerEchues({ maintenant: plusTard });
  assert.ok(res.fichiers > 0);
  const marque = admin.evts.find((e) => e.type === 'INTEGRITE' && e.data.effacement);
  const noms = new Set(marque.data.effacement.fichiers.map((f) => f.id + '.enc'));
  const r = await admin.synchroniserMiroir(new Dossier(secours, 'reseau'));
  assert.deepEqual(r.marquesRefusees, []);
  assert.ok(r.effaces >= noms.size);
  assert.equal(nomsSaisies(secours).filter((n) => noms.has(n)).length, 0);
  assert.equal(nomsSaisies(racine).filter((n) => noms.has(n)).length, 0);
});

test('Marque « document effacé » glissée sur le partage : la clé du document n’est pas supprimée par le dossier de secours', async () => {
  const racine = new Repertoire('Donnees'), secours = new Repertoire('Secours');
  const d = new Dossier(racine, 'reseau'), m = new Dossier(secours, 'reseau');
  await d.ecrireClesDocument('DC0000000a', { gens: { 1: 'enveloppes (fictif)' } });
  await d.synchroniserAvec(m);
  // Un agent pose la marque à côté de la clé
  const dir = racine.e.get('documents-cles'); const f = await dir.getFileHandle('DC0000000a.efface', { create: true });
  const w = await f.createWritable(); await w.write(new TextEncoder().encode('{"efface":"2026-12-14"}')); await w.close();
  const r = await d.synchroniserAvec(m, { documentEfface: () => false });
  assert.deepEqual(r.marquesRefusees, ['documents-cles/DC0000000a.efface']);
  assert.ok(racine.e.get('documents-cles').e.has('DC0000000a.json') && secours.e.get('documents-cles').e.has('DC0000000a.json'), 'clé gardée des deux côtés');
  // Effacement inscrit au journal du module : suivi
  await d.synchroniserAvec(m, { documentEfface: () => true });
  assert.ok(!racine.e.get('documents-cles').e.has('DC0000000a.json') && !secours.e.get('documents-cles').e.has('DC0000000a.json'));
});

test('Effacement en mémoire forgé par un agent (saisie signée, sans le droit) : sans effet sur les autres postes', async () => {
  const { racine, admin } = await equipe();
  const cible = admin.evts.find((e) => e.type === 'PATIENT' && e.data.patientId === 'P2').id;
  const ide = await co(racine, 'ide', 'mot de passe ide solide');
  // Écran contourné : mêmes clés, contrôle d'écriture sauté
  const peut = ide.peut; ide.peut = () => true;
  ide.controler = () => {};
  for (const [type, data, o] of [
    ['INTEGRITE', { motif: 'forgé (fictif)', effacement: { id: 'EFabcdef012345', fichiers: [{ journal: 'patients', id: cible }] } }, {}],
    ['LOT', { evenements: [], libelle: 'forgé (fictif)', reecritDe: cible }, { journalLot: 'patients', sansControle: true }]
  ]) await ide.enregistrer(type, data, undefined, o);
  ide.peut = peut;
  await admin.synchroniser();
  assert.ok(admin.evts.some((e) => e.type === 'LOT' && e.data.reecritDe === cible), 'saisies forgées bien lues');
  assert.ok(admin.evts.some((e) => e.id === cible), 'saisie gardée sur un poste déjà ouvert');
  assert.ok(admin.etat.patients.P2, 'patient toujours affiché');
  const autre = await co(racine, 'admin', 'mot de passe solide');
  assert.ok(autre.etat.patients.P2, 'patient toujours affiché sur un poste qui s’ouvre');
});

test('Copie de sauvegarde : une coupure du partage pendant la lecture la refuse, jamais une copie partielle', async () => {
  const { racine, admin } = await equipe();
  const complete = await admin.copieComplete();
  const modules = racine.e.get('modules'), lire = modules.values;
  modules.values = async function* () { throw Object.assign(new Error('réseau coupé (fictif)'), { name: 'NotReadableError' }); };
  await assert.rejects(admin.copieComplete(), /réseau coupé/);
  // Coupure que le navigateur présente comme un dossier vide : la session connaît les saisies qui manquent
  modules.values = async function* () {};
  await assert.rejects(admin.copieComplete(), /incomplète/);
  modules.values = lire;
  assert.ok((await admin.copieComplete()).fichiers.length >= complete.fichiers.length);
});
