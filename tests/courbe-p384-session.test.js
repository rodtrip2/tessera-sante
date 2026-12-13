// SPDX-License-Identifier: EUPL-1.2
// Signature des saisies (0.72.0, correctif de fond du constat S1 de l'audit du 15 novembre 2026) : une saisie écrite au
// nom d'un autre, non signée ou altérée est écartée à la lecture. Données fictives, dossier en mémoire.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

class Fichier {
  constructor(name) { this.name = name; this.kind = 'file'; this.data = new Uint8Array(); this.modifie = 0; }
  async getFile() { const d = this.data; return { size: d.length, lastModified: this.modifie, arrayBuffer: async () => d.slice().buffer }; }
  async createWritable() { let t; return { write: async (o) => { t = new Uint8Array(o); }, close: async () => { this.data = t; this.modifie = Date.now() + (Fichier.h = (Fichier.h || 0) + 1); } }; }
}
class Repertoire {
  constructor(name) { this.name = name; this.kind = 'directory'; this.e = new Map(); }
  async getDirectoryHandle(n, o) { return this.obtenir(n, o, Repertoire); }
  async getFileHandle(n, o) { return this.obtenir(n, o, Fichier); }
  obtenir(n, o, Type) { if (!this.e.has(n)) { if (!(o && o.create)) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); this.e.set(n, new Type(n)); } return this.e.get(n); }
  async *values() { for (const v of [...this.e.values()]) yield v; }
  async *keys() { for (const k of [...this.e.keys()]) yield k; }
  async removeEntry(n) { this.e.delete(n); }
  async isSameEntry(o) { return o === this; }
}

globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const C = globalThis.SIC.crypto;

async function co(racine, login, mdp) { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; }
async function equipe() {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'A', libelle: 'A (fictif)' }] });
  await admin.creerComptes([
    { nom: 'Cadre A (fictif)', login: 'cadre', motDePasse: 'mot de passe cadre', roles: ['CADRE'], services: ['A'] },
    { nom: 'IDE A (fictif)', login: 'ide', motDePasse: 'mot de passe ide', roles: ['IDE'], services: ['A'] }]);
  const id = (login) => admin.comptes.find((c) => c.login === login).id;
  return { racine, admin, id };
}
const courbeDe = (cf, id) => C.courbePublique(cf.agents[id].publique);
const lire = (racine) => new Dossier(racine, 'reseau').lireCoffre();
const anomaliesAgents = (s) => (s.etatAttestation().anomalies || []).filter((x) => x.code === 'agents');

test('Par défaut : P-256 partout, état attesté inchangé (ni courbe ni témoin P-384)', async () => {
  const { admin } = await equipe();
  const e = admin.courbeNouvellesCles();
  assert.equal(e.courbe, 'p256');
  assert.equal(e.attestation, 'p256');
  assert.equal(e.agents.p384, 0);
  assert.ok(!('courbe' in admin.controle.etat) && !('temoin384' in admin.controle.etat));
  assert.ok(!admin.coffre.attestation.publique.includes(':'));
});

test('Nouvelles clés en P-384 : clés recréées en P-384, preuves de continuité et signatures vérifiées', async () => {
  const { racine, admin, id } = await equipe();
  await admin.reglerCourbe('p384');
  assert.equal(admin.controle.etat.courbe, 'p384');
  assert.match(admin.controle.etat.temoin384, /^p384:/);
  assert.equal(admin.courbeNouvellesCles().attestation, 'p256', 'clé de signature du coffre inchangée');
  assert.ok(admin.evts.some((e) => e.type === 'COMPTE' && e.data.action === 'COURBE_CLES'));
  let cf = await lire(racine);
  assert.equal(courbeDe(cf, id('cadre')), 'p256', 'clé existante inchangée');
  // Changement de mot de passe par l'agent : ancienne clé P-256 (témoin P-256), nouvelle clé P-384
  const cadre = await co(racine, 'cadre', 'mot de passe cadre');
  await cadre.changerMonMotDePasse('nouveau mot de passe cadre');
  cf = await lire(racine);
  assert.equal(courbeDe(cf, id('cadre')), 'p384');
  const cadre2 = await co(racine, 'cadre', 'nouveau mot de passe cadre');
  await cadre2.tracer('ESSAI', { libelle: 'saisie signée en P-384 (fictif)' });
  const essai = cadre2.evts.find((e) => e.type === 'COMPTE' && e.data.action === 'ESSAI');
  assert.match(essai.sig, /^ecdsa-p384-sha384:/);
  // Second changement : ancienne clé P-384, preuve par le témoin P-384
  await cadre2.changerMonMotDePasse('troisième mot de passe cadre');
  assert.equal((await lire(racine)).agents[id('cadre')].preuves.length, 2);
  const cadre3 = await co(racine, 'cadre', 'troisième mot de passe cadre');
  await cadre3.tracer('ESSAI', { libelle: 'saisie après le second changement (fictif)' });
  // L'administrateur accepte la chaîne de preuves (P-256 puis P-384) et atteste les nouvelles clés
  const ad = await co(racine, 'admin', 'mot de passe solide');
  assert.deepEqual(anomaliesAgents(ad), []);
  await ad.modifierCoffre(async () => {});
  assert.ok(!ad.coffre.agents[id('cadre')].preuves, 'preuves couvertes par la nouvelle signature');
  // Réinitialisation par l'administrateur : nouvelle clé P-384
  await ad.reinitialiserMotDePasse(id('ide'), 'provisoire ide 2026');
  assert.equal(courbeDe(await lire(racine), id('ide')), 'p384');
  const ide = await co(racine, 'ide', 'provisoire ide 2026');
  await ide.tracer('ESSAI', { libelle: 'saisie de l’IDE (fictif)' });
  for (const s of [await co(racine, 'admin', 'mot de passe solide'), await co(racine, 'cadre', 'troisième mot de passe cadre')]) {
    assert.deepEqual(s.saisiesEcartees(), []);
    assert.equal(s.evts.filter((e) => e.type === 'COMPTE' && e.data.action === 'ESSAI').length, 3);
  }
  // Retour à P-256 : le témoin P-384 est gardé (clés d'agents déjà en P-384)
  const ad2 = await co(racine, 'admin', 'mot de passe solide');
  await ad2.reglerCourbe('p256');
  assert.ok(!('courbe' in ad2.controle.etat));
  assert.match(ad2.controle.etat.temoin384, /^p384:/);
  const cadre4 = await co(racine, 'cadre', 'troisième mot de passe cadre');
  await cadre4.changerMonMotDePasse('quatrième mot de passe cadre');
  assert.equal(courbeDe(await lire(racine), id('cadre')), 'p256');
  const ad3 = await co(racine, 'admin', 'mot de passe solide');
  assert.deepEqual(anomaliesAgents(ad3), []);
});

test('Tout renouveler en P-384 : clé de signature du coffre, clés des agents et de secours en P-384', async () => {
  const { racine, admin, id } = await equipe();
  await admin.reglerCourbe('p384');
  const r = await admin.renouvelerTout('mot de passe solide');
  const cf = await lire(racine);
  assert.match(cf.attestation.publique, /^p384:/);
  assert.match(cf.attestation.signature, /^ecdsa-p384-sha384:/);
  for (const k of Object.keys(cf.agents)) assert.equal(courbeDe(cf, k), 'p384', k);
  const ide = await co(racine, 'ide', r.provisoires.find((p) => p.login === 'ide').motDePasse);
  await ide.tracer('ESSAI', { libelle: 'saisie après renouvellement (fictif)' });
  const ad = await co(racine, 'admin', 'mot de passe solide');
  assert.deepEqual(ad.saisiesEcartees(), []);
  assert.deepEqual(ad.etatAttestation().anomalies.filter((x) => x.bloquante), []);
  assert.equal(ad.courbeNouvellesCles().attestation, 'p384');
  const sec = new Session(new Dossier(racine, 'reseau')); await sec.chargerCoffre();
  await sec.connexionCodeSecours(r.codeSecours);
  void id;
});
