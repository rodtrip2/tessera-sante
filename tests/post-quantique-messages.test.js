// SPDX-License-Identifier: EUPL-1.2
// Chiffrement post-quantique des clés de destinataires (lot PQ-4, étape 3, 0.100.0). Données fictives : npm test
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
  async removeEntry(n) { this.e.delete(n); }
  async isSameEntry(o) { return o === this; }
}

// Fonction « chiffrement-post-quantique » activée : chaque clé de destinataire reçoit une partie ML-KEM attestée et les
// enveloppes des messages, documents et coordonnées deviennent hybrides. Dossier en mémoire.
globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
globalThis.SIC.groupes = require('../app/js/groupes.js');
require('../app/js/module-isocont.js');
globalThis.SIC.messagerie = require('../app/js/module-messagerie.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
globalThis.SIC.validations = require('../app/js/validations.js');
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const A = require('../app/js/attestation.js');
const HYBRIDE = 'ecdh-p256+ml-kem-1024';
const aujourdhui = new Date().toISOString().slice(0, 10);
const co = async (racine, login, mdp) => { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; };

async function equipe(activee) {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }, { code: 'U2', libelle: 'U2 (fictif)' }] });
  await admin.creerComptes([
    { nom: 'IDE A (fictif)', login: 'ide.a', motDePasse: 'mot de passe ide a', roles: ['IDE'], services: ['U1'] },
    { nom: 'IDE B (fictif)', login: 'ide.b', motDePasse: 'mot de passe ide b', roles: ['IDE'], services: ['U2'] },
    { nom: 'Cadre U1 (fictif)', login: 'cadre', motDePasse: 'mot de passe cadre', roles: ['CADRE'], services: ['U1'] }]);
  const id = (login) => admin.comptes.find((c) => c.login === login).id;
  await admin.enregistrer('CONFIG', { cle: 'groupes', valeur: [{ code: 'nuit', libelle: 'Nuit (fictif)', services: ['U1'], membres: [{ id: id('ide.a'), nom: 'IDE A' }] }] });
  await admin.enregistrer('CONFIG', { cle: 'messagerie', valeur: { '*': { chiffrement: 'choix' } } });
  await admin.creerClesManquantes();
  if (activee) {
    await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'chiffrement-post-quantique': { etat: 'accord', date: aujourdhui, auteur: 'Directeur des soins (fictif)', reference: 'Essai (fictif)' } } } });
    await co(racine, 'admin', 'mot de passe solide');   // connexion suivante de l'administrateur : parties ML-KEM attestées
  }
  return { racine, admin, id };
}

test('Désactivée : clés de destinataires sans partie ML-KEM, messages en enveloppes classiques', async () => {
  const { racine } = await equipe(false);
  const c = await co(racine, 'cadre', 'mot de passe cadre');
  assert.equal(c.coffre.kemGroupes, undefined);
  assert.equal(c.controle.etat.kemGroupes, undefined);
  const chiffre = await c.chiffrerMessage('MS1', ['m-g.nuit'], { objet: 'Réunion (fictif)' });
  assert.equal(chiffre.cles['m-g.nuit'].env.alg, 'ecdh-p256');
});

test('Activée : parties ML-KEM attestées ; message hybride écrit par un non-membre, lu par les seuls destinataires', async () => {
  const { racine } = await equipe(true);
  const c = await co(racine, 'cadre', 'mot de passe cadre');
  const g = c.coffre.cles['m-g.nuit'].courante;
  assert.ok(c.coffre.kemGroupes['m-g.nuit'][g], 'partie publique ML-KEM dans le coffre');
  assert.equal(c.controle.etat.kemGroupes['m-g.nuit'][g], await A.empreinteKEM(c.coffre.kemGroupes['m-g.nuit'][g]), 'et attestée');
  const chiffre = await c.chiffrerMessage('MS1', ['m-g.nuit'], { objet: 'Clés de la réserve (fictif)' });
  assert.equal(chiffre.cles['m-g.nuit'].env.alg, HYBRIDE);
  const a = await co(racine, 'ide.a', 'mot de passe ide a');
  assert.equal((await a.ouvrirMessage('MS1', chiffre)).objet, 'Clés de la réserve (fictif)');
  const b = await co(racine, 'ide.b', 'mot de passe ide b');
  assert.equal(await b.ouvrirMessage('MS1', chiffre), null);
  // Enveloppes de plusieurs clés (Équipe, Documents…) : même mécanisme
  const env = await c.chiffrerEnveloppe('fiche:essai', ['m-g.nuit'], { tel: '00 00 00 00 00 (fictif)' });
  assert.equal(env.cles['m-g.nuit'].env.alg, HYBRIDE);
  assert.equal((await a.ouvrirEnveloppe('fiche:essai', env)).tel, '00 00 00 00 00 (fictif)');
});

test('Partie ML-KEM d’une clé de destinataire modifiée hors de l’outil : chiffrement refusé, jamais de repli classique', async () => {
  const { racine } = await equipe(true);
  const d = new Dossier(racine, 'reseau'), cf = await d.lireCoffre();
  const g = cf.cles['m-g.nuit'].courante;
  cf.kemGroupes['m-g.nuit'][g] = SIC.crypto.paireKEM(SIC.crypto.nouvelleGraineKEM()).publique;
  await d.ecrireCoffre(cf, cf.rev);
  const c = await co(racine, 'cadre', 'mot de passe cadre');
  await assert.rejects(c.chiffrerMessage('MS2', ['m-g.nuit'], { objet: 'x' }), /modifiée hors de l’outil/);
  const cf2 = await d.lireCoffre(); delete cf2.kemGroupes; await d.ecrireCoffre(cf2, cf2.rev);
  const c2 = await co(racine, 'cadre', 'mot de passe cadre');
  await assert.rejects(c2.chiffrerMessage('MS3', ['m-g.nuit'], { objet: 'x' }), /modifiée hors de l’outil/);
});
