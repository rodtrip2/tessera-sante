// SPDX-License-Identifier: EUPL-1.2
// Chiffrement post-quantique des clés (lot PQ-4, étape 2, 0.99.0) : fonction « chiffrement-post-quantique » livrée
// désactivée ; activée, chaque nouvelle clé personnelle a une paire ML-KEM-1024 attestée et reçoit des enveloppes
// hybrides. Données fictives, dossier en mémoire.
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
globalThis.SIC.validations = require('../app/js/validations.js');
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const C = globalThis.SIC.crypto, A = require('../app/js/attestation.js');

const HYBRIDE = 'ecdh-p256+ml-kem-1024';
const aujourdhui = new Date().toISOString().slice(0, 10);
async function co(racine, login, mdp) { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; }
const codes = (s) => s.etatAttestation().anomalies.map((x) => x.code);
const idDe = (s, login) => s.comptes.find((c) => c.login === login).id;
const enveloppes = (cf, id) => cf.enveloppes.filter((e) => e.pour === id);

async function equipe() {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  const code = await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'A', libelle: 'A (fictif)' }] });
  await admin.creerComptes([{ nom: 'IDE A (fictif)', login: 'ide', motDePasse: 'mot de passe ide', roles: ['IDE'], services: ['A'] }]);
  return { racine, admin, code };
}
async function activer(admin) {
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'chiffrement-post-quantique': { etat: 'accord', date: aujourdhui, auteur: 'Directeur des soins (fictif)', reference: 'Essai (fictif)' } } } });
}

test('Livrée désactivée : aucune clé ML-KEM ni enveloppe hybride, coffre et état attesté inchangés', async () => {
  const { admin } = await equipe();
  assert.equal(SIC.validations.etat({}, 'chiffrement-post-quantique').etat, 'desactive', 'livrée désactivée');
  assert.ok(Object.values(admin.coffre.agents).every((a) => !a.kem));
  assert.ok(admin.coffre.enveloppes.every((e) => e.alg === 'ecdh-p256'));
  assert.equal(A.etatDe(admin.coffre).kem, undefined);
});

test('Activée : mot de passe réinitialisé → clé ML-KEM attestée, enveloppes hybrides, l’agent ouvre ses clés', async () => {
  const { racine, admin } = await equipe();
  await activer(admin);
  const ide = idDe(admin, 'ide');
  await admin.reinitialiserMotDePasse(ide, 'provisoire ide 2026');
  const cf = await admin.dossier.lireCoffre();
  assert.ok(cf.agents[ide].kem, 'partie publique ML-KEM inscrite');
  assert.equal(A.etatDe(cf).kem[ide], await A.empreinteKEM(cf.agents[ide].kem), 'et attestée');
  assert.ok(enveloppes(cf, ide).length && enveloppes(cf, ide).every((e) => e.alg === HYBRIDE));
  const s = await co(racine, 'ide', 'provisoire ide 2026');
  assert.ok(s.graineKEM && s.graineKEM.length === 64, 'graine gardée dans le paquet emballé');
  assert.deepEqual(codes(s).filter((c) => c !== 'ancienne'), []);
  assert.ok(await s.trousseau.isocont.cle(s.trousseau.isocont.courante), 'clé du module ouverte par enveloppe hybride');
  // L'agent change lui-même son mot de passe : nouvelle paire ML-KEM couverte par la preuve de continuité
  await s.changerMonMotDePasse('nouveau mot de passe ide');
  const s2 = await co(racine, 'ide', 'nouveau mot de passe ide');
  assert.ok(s2.graineKEM && await s2.trousseau.isocont.cle(s2.trousseau.isocont.courante));
  const ad = await co(racine, 'admin', 'mot de passe solide');
  assert.deepEqual(codes(ad), [], 'nouvelle partie ML-KEM acceptée par l’administrateur');
});

test('Partie publique ML-KEM remplacée ou retirée hors de l’outil : refusée par l’administrateur', async () => {
  const { racine, admin } = await equipe();
  await activer(admin);
  const ide = idDe(admin, 'ide');
  await admin.reinitialiserMotDePasse(ide, 'provisoire ide 2026');
  const d = new Dossier(racine, 'reseau');
  let cf = await d.lireCoffre();
  cf.agents[ide].kem = C.paireKEM(C.nouvelleGraineKEM()).publique;
  await d.ecrireCoffre(cf, cf.rev);
  let ad = await co(racine, 'admin', 'mot de passe solide');
  assert.deepEqual(ad.etatAttestation().anomalies.find((x) => x.code === 'agents').comptes, [ide]);
  cf = await d.lireCoffre(); delete cf.agents[ide].kem; await d.ecrireCoffre(cf, cf.rev);
  ad = await co(racine, 'admin', 'mot de passe solide');
  assert.ok(codes(ad).includes('agents'), 'retrait (retour au chiffrement classique) refusé aussi');
});

test('Tout renouveler, activé : chaque compte et la clé de secours équipés, toutes les enveloppes hybrides', async () => {
  const { racine, admin } = await equipe();
  await activer(admin);
  const r = await admin.renouvelerTout('mot de passe solide');
  const cf = await admin.dossier.lireCoffre();
  assert.ok(Object.keys(cf.agents).every((id) => cf.agents[id].kem), 'agents et clé de secours');
  assert.ok(cf.enveloppes.length && cf.enveloppes.every((e) => e.alg === HYBRIDE));
  assert.deepEqual(codes(admin), []);
  const ad = await co(racine, 'admin', 'mot de passe solide');
  assert.ok(ad.graineKEM && await ad.trousseau.plateforme.cle(ad.trousseau.plateforme.courante));
  const s = await co(racine, 'ide', r.provisoires.find((p) => p.login === 'ide').motDePasse);
  assert.ok(await s.trousseau.isocont.cle(s.trousseau.isocont.courante));
  const sec = new Session(new Dossier(racine, 'reseau')); await sec.chargerCoffre();
  await sec.connexionCodeSecours(r.codeSecours);
  assert.ok(sec.graineKEM, 'clé de secours post-quantique');
});

test('Désactivée après usage : plus de nouvelle clé ML-KEM, celles qui existent restent employées', async () => {
  const { racine, admin } = await equipe();
  await activer(admin);
  const ide = idDe(admin, 'ide');
  await admin.reinitialiserMotDePasse(ide, 'provisoire ide 2026');
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'chiffrement-post-quantique': { etat: 'desactive', date: aujourdhui, auteur: 'Administrateur (fictif)', reference: 'Avis défavorable (fictif)' } } } });
  await admin.changerMonMotDePasse('autre mot de passe admin');
  const cf = await admin.dossier.lireCoffre();
  assert.ok(!cf.agents[admin.utilisateur.id].kem, 'nouvelle clé de l’administrateur sans ML-KEM');
  assert.ok(cf.agents[ide].kem && enveloppes(cf, ide).every((e) => e.alg === HYBRIDE), 'clé de l’agent toujours hybride');
  const s = await co(racine, 'ide', 'provisoire ide 2026');
  assert.ok(await s.trousseau.isocont.cle(s.trousseau.isocont.courante));
});

test('Trousseau : un détenteur équipé après coup voit ses enveloppes refaites en hybride', async () => {
  const T = SIC.trousseau;
  const r = await T.creerCoffre({ compte: { id: 'u1', login: 'admin', roles: ['ADMIN'] }, motDePasse: 'mot de passe solide', codeSecours: C.nouveauCodeSecours(), modules: ['isocont'], id: () => 'e' + Math.random(), ancre: C.hex(C.aleatoire(32)) });
  assert.ok(r.coffre.enveloppes.every((e) => e.alg === 'ecdh-p256'));
  const g = C.nouvelleGraineKEM(), k = C.paireKEM(g);
  r.coffre.agents.u1.kem = k.publique;
  assert.equal(T.aMettreAJour(r.coffre, 'u1'), true);
  const res = await T.appliquerDroits(r.trousseau, r.coffre, [{ id: 'u1', login: 'admin', roles: ['ADMIN'], actif: true }]);
  assert.ok(res.change && res.hybrides.includes('u1'));
  assert.ok(r.coffre.enveloppes.filter((e) => e.pour === 'u1').every((e) => e.alg === HYBRIDE));
  assert.equal(T.aMettreAJour(r.coffre, 'u1'), false);
  const t = await T.ouvrir(r.coffre, 'u1', await C.importerPrivee(r.privee8), null, k);
  assert.ok(await t.isocont.cle(t.isocont.courante));
  await assert.rejects(async () => { const t2 = await T.ouvrir(r.coffre, 'u1', await C.importerPrivee(r.privee8), null, null); if (!(await t2.isocont.cle(t2.isocont.courante))) throw new Error('illisible'); }, /illisible/, 'sans la paire ML-KEM : rien n’est ouvert');
});
