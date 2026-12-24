// SPDX-License-Identifier: EUPL-1.2
// Restauration des saisies abîmées depuis le dossier de secours (0.150.0). Données fictives ; npm test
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
const { Dossier, Session } = SIC;

const MDP = 'mot de passe solide', texte = (t) => new TextEncoder().encode(t);
const ouvrir = async (rep) => { const s = new Session(new Dossier(rep, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse('admin', MDP); return s; };
function trouver(rep, chemin) { return chemin.split('/').reduce((r, n) => r && r.e.get(n), rep); }
const cheminDe = (rep, e) => fichiers(rep).find((c) => c.endsWith('/' + e.id + '.enc') && !/quarantaine/.test(c));
async function depart() {
  const racine = new Repertoire('Donnees'), admin = new Session(new Dossier(racine, 'reseau')), l = [];
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: MDP });
  for (const id of ['P1', 'P2', 'P3', 'P4']) l.push(await admin.enregistrer('PATIENT', { patientId: id, nom: id + ' (fictif)', service: 'U1' }));
  const rs = new Repertoire('Secours'), secours = new Dossier(rs, 'reseau');
  await admin.synchroniserMiroir(secours);
  return { racine, rs, secours, admin, l, c: l.map((e) => cheminDe(racine, e)) };
}

test('Restauration : fichier abîmé mis de côté puis remis, saisie absente reprise, autres saisies intactes, journal', async () => {
  const { racine, secours, c, l } = await depart();
  const bon = trouver(racine, c[0]).data, intact = trouver(racine, c[3]);
  trouver(racine, c[0]).data = texte('chiffré par un tiers (fictif)');
  const dir = trouver(racine, c[1].split('/').slice(0, -1).join('/')); dir.e.delete(c[1].split('/').pop());
  const s = await ouvrir(racine);
  assert.ok(!s.evts.some((e) => e.id === l[0].id));
  const avant = JSON.stringify(fichiers(racine)), r = await s.comparerSecours(secours);
  assert.deepEqual([r.aRemettre, r.absents, r.secoursAbime, r.incertains, r.sansCle], [[c[0]], [c[1]], [], [], []]);
  assert.equal(JSON.stringify(fichiers(racine)), avant);                 // la comparaison n'écrit rien
  await assert.rejects(s.restaurerDepuisSecours(secours, r.aRemettre, '  '), /cause/);
  const x = await s.restaurerDepuisSecours(secours, r.aRemettre.concat(r.absents), 'Panne du disque (fictif)');
  assert.deepEqual([x.remis.length, x.misDeCote, x.refuses.length], [2, 1, 0]);
  assert.deepEqual(trouver(racine, c[0]).data, bon);
  const cote = fichiers(racine).filter((f) => f.includes('/quarantaine/restauration-'));
  assert.equal(cote.length, 1);
  assert.equal(new TextDecoder().decode(trouver(racine, cote[0]).data), 'chiffré par un tiers (fictif)');
  assert.equal(trouver(racine, c[3]), intact);
  assert.ok(l.every((e) => s.evts.filter((y) => y.id === e.id).length === 1));      // relues, sans doublon
  assert.equal(s.anomaliesIntegrite(), false);
  const trace = s.evts.find((e) => e.type === 'COMPTE' && e.data.action === 'RESTAURATION_SECOURS');
  assert.match(trace.data.libelle, /2 fichier\(s\) remis.*1 mis de côté.*Cause : Panne du disque/);
  assert.deepEqual((await s.comparerSecours(secours)).aRemettre, []);
});

test('Restauration : un secours abîmé ou falsifié ne remplace jamais rien', async () => {
  const { racine, rs, secours, admin, c } = await depart();
  const ici = trouver(racine, c[0]).data;
  trouver(rs, c[0]).data = texte('secours abîmé (fictif)');
  trouver(racine, c[1]).data = texte('abîmé des deux côtés'); trouver(rs, c[1]).data = texte('autrement abîmé');
  trouver(rs, c[2]).data = trouver(rs, c[3]).data;                       // saisie authentique, mais sous un autre nom
  const r = await admin.comparerSecours(secours);
  assert.deepEqual([r.aRemettre, r.secoursAbime, r.incertains], [[], [c[0], c[2]].sort(), [c[1]]]);
  const x = await admin.restaurerDepuisSecours(secours, [c[0], c[1], '../x/evenements/a.enc', 'coffre.json'], 'Essai (fictif)');
  assert.deepEqual([x.remis.length, x.refuses.length], [0, 4]);
  assert.deepEqual(trouver(racine, c[0]).data, ici);
});

test('Restauration : fichier joint abîmé remis, fichier joint absent seulement compté, clé manquante', async () => {
  const { racine, rs, secours, admin } = await depart();
  const d = await admin.dossier.journal('patients', true), cle = admin.trousseau.patients;
  for (const id of ['PJ00000001', 'PJ00000002']) await d.ecrirePiece(cle, id, texte('pièce ' + id));
  await admin.synchroniserMiroir(secours);
  trouver(racine, 'modules/patients/pieces/PJ00000001.enc').data = texte('abîmée');
  trouver(racine, 'modules/patients/pieces').e.delete('PJ00000002.enc');
  const inconnu = await (await (await rs.getDirectoryHandle('modules')).getDirectoryHandle('inconnu', { create: true })).getDirectoryHandle('evenements', { create: true });
  inconnu.e.set('a.enc', new Fichier('a.enc'));
  const r = await admin.comparerSecours(secours);
  assert.deepEqual([r.aRemettre, r.absents, r.piecesAbsentes, r.sansCle], [['modules/patients/pieces/PJ00000001.enc'], [], 1, ['modules/inconnu/evenements/a.enc']]);
  await admin.restaurerDepuisSecours(secours, r.aRemettre, 'Panne (fictif)');
  assert.equal(new TextDecoder().decode(await d.lirePiece(cle, 'PJ00000001')), 'pièce PJ00000001');
});

test('Restauration : cause facultative si l’administrateur l’a réglé ainsi', async () => {
  const { racine, secours, admin, c } = await depart();
  trouver(racine, c[0]).data = texte('abîmé (fictif)');
  await admin.enregistrer('CONFIG', { cle: 'sauvegarde', valeur: { rappelJours: 7, causeFacultative: true } });
  assert.equal((await admin.restaurerDepuisSecours(secours, [c[0]], '')).remis.length, 1);
  assert.ok(admin.evts.some((e) => e.type === 'COMPTE' && /Cause : non précisée/.test(e.data.libelle || '')));
});

test('Restauration : dossier vide ou d’autres données refusé, réservé à l’administrateur', async () => {
  const { secours, admin } = await depart(), autre = await depart();
  await assert.rejects(admin.comparerSecours(new Dossier(new Repertoire('Vide'), 'reseau')), /vide/);
  await assert.rejects(admin.comparerSecours(autre.secours), /autres données/);
  admin.peut = () => false;
  await assert.rejects(admin.comparerSecours(secours), /administrateur/);
  await assert.rejects(admin.restaurerDepuisSecours(secours, [], 'x'), /administrateur/);
});

test('Vérifier la copie de secours : copie bonne, puis fichier abîmé, absent, récent ; résultat au journal', async () => {
  const { racine, rs, secours, admin, c } = await depart(), H = 3600000;
  const dater = (rep, le) => fichiers(rep).forEach((x) => { trouver(rep, x).modifie = le; });
  dater(racine, Date.now() - 5 * H);
  assert.equal(admin.derniereVerification(), null);
  const avant = JSON.stringify(fichiers(rs));
  let r = await admin.verifierSecours(secours);
  assert.ok(r.bon && r.lus >= 4 && r.coffreIdentique);
  assert.equal(JSON.stringify(fichiers(rs)), avant);                     // la vérification n'écrit rien dans la copie
  assert.equal(admin.derniereVerification().bon, true);
  trouver(rs, c[0]).data = texte('secours abîmé (fictif)');
  trouver(racine, c[1]).data = texte('abîmé des deux côtés'); trouver(rs, c[1]).data = texte('autrement abîmé');
  for (const x of [c[2], c[3]]) trouver(rs, x.split('/').slice(0, -1).join('/')).e.delete(x.split('/').pop());
  trouver(racine, c[3]).modifie = Date.now();                            // écrite après la dernière copie
  r = await admin.verifierSecours(secours);
  assert.deepEqual([r.bon, r.abimes, r.abimesPartout, r.manquants], [false, [c[0]], [c[1]], [c[2]]]);
  assert.ok(r.enAttente >= 1);
  assert.equal(admin.derniereVerification().bon, false);
  const traces = admin.evts.filter((e) => e.type === 'COMPTE' && e.data.action === 'VERIFICATION_SECOURS');
  assert.equal(traces.length, 2); assert.match(traces[0].data.libelle, /complète et lisible/); assert.match(traces[1].data.libelle, /2 abîmé.*1 absent/);
  admin.peut = () => false;
  await assert.rejects(admin.verifierSecours(secours), /administrateur/);
});

test('Vérifier la copie de secours : module sans clé seulement comparé, copie d’autres données refusée', async () => {
  const { racine, rs, secours, admin } = await depart(), autre = await depart();
  for (const rep of [racine, rs]) {
    const d = await (await (await rep.getDirectoryHandle('modules', { create: true })).getDirectoryHandle('inconnu', { create: true })).getDirectoryHandle('evenements', { create: true });
    const f = new Fichier('a.enc'); f.data = texte('identique'); d.e.set('a.enc', f);
  }
  let r = await admin.verifierSecours(secours);
  assert.deepEqual([r.bon, r.sansCle, r.differentsSansCle], [true, 1, []]);
  trouver(rs, 'modules/inconnu/evenements/a.enc').data = texte('changé');
  r = await admin.verifierSecours(secours);
  assert.deepEqual([r.bon, r.differentsSansCle], [false, ['modules/inconnu/evenements/a.enc']]);
  await assert.rejects(admin.verifierSecours(autre.secours), /autres données/);
});
