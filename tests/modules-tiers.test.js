// SPDX-License-Identifier: EUPL-1.2
// Modules d'autres développeurs (0.113.0) : un module fictif s'intègre par sa seule déclaration (icône, thème, favoris,
// clés propres, fonctions soumises à avis, durée de conservation), sans modifier le socle. Données fictives : npm test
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

globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
const registre = require('../app/js/modules.js');
globalThis.SIC.modules = registre;
require('../app/js/module-isocont.js');
const V = require('../app/js/validations.js');
globalThis.SIC.validations = V;
const CV = require('../app/js/conservation.js');
const B = require('../app/js/barre-modules.js');
const Droits = require('../app/js/droits.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;

const ACCES = [{ code: 'commander', libelle: 'Passer une commande (fictif)', types: ['PHARMACIE_COMMANDE'] }];
function pharmacie(autres) {
  return Object.assign({
    id: 'pharmacie', libelle: 'Commandes de pharmacie (fictif)', version: '1.0.0', acces: ACCES,
    droits: Droits.creer({ roles: { IDE: 'IDE', CADRE: 'Cadre de santé', ADMIN: 'Administrateur' }, rolesFournis: ['IDE', 'CADRE'], droits: { IDE: ['PHARMACIE_COMMANDE'], CADRE: ['PHARMACIE_COMMANDE'] }, acces: ACCES }),
    saisies: { types: ['PHARMACIE_COMMANDE'], reduire: () => ({ config: {} }) }, reglages: { defaut: {} }, vues: { onglets: [{ code: 'commandes', libelle: 'Commandes' }] },
    dessin: ['M6 3h12v4H6z', 'M8 7v14h8V7'], theme: 'soins', epingle: { rang: 6, roles: ['IDE'] },
    cles: { prefixes: ['ph-'], noms: (config, comptes, avecEtat) => avecEtat ? (config.services || []).map((x) => 'ph-' + x.code) : [] },
    avis: [{ code: 'pharmacie-nominative', libelle: 'Commandes au nom d’un patient (fictif)', interlocuteurs: ['dpo', 'soins'], categorie: 'clinique', masquerModule: true }],
    conservation: { categorie: 'pharmacie', libelle: 'Commandes de pharmacie', duree: { libelle: 'Commandes de pharmacie (fictif)', depart: 'date de la commande' }, objets: { PHARMACIE_COMMANDE: 'id' } }
  }, autres || {});
}

test('Déclaration contrôlée : icône, thème, favoris, préfixes de clés, fonctions soumises à avis', () => {
  const r = registre.nouveau();
  assert.throws(() => r.declarer(pharmacie({ theme: 'autre' })), /thème/);
  assert.throws(() => r.declarer(pharmacie({ dessin: ['<script>'] })), /icône/);
  assert.throws(() => r.declarer(pharmacie({ cles: { prefixes: ['d-'], noms: () => [] } })), /réservé au socle/);
  assert.throws(() => r.declarer(pharmacie({ avis: [{ code: 'x1', libelle: 'Sans interlocuteur' }] })), /interlocuteurs/);
  assert.throws(() => r.declarer(pharmacie({ epingle: { rang: 1, roles: ['ide'] } })), /favoris/);
  r.declarer(pharmacie());
  const autre = Object.assign(pharmacie(), { id: 'pharma2', saisies: { types: ['PHARMA2_X'], reduire: () => ({}) } });
  assert.throws(() => r.declarer(autre), /préfixe de clé/);
  assert.throws(() => r.declarer(Object.assign(autre, { cles: undefined })), /pharmacie-nominative/);
});

test('Module fictif déclaré : Validations, conservation et favoris le reprennent sans modifier le socle', () => {
  registre.declarer(pharmacie());
  const f = V.catalogue().filter((x) => x.code === 'pharmacie-nominative')[0];
  assert.ok(f && f.existante === false && f.categorie === 'clinique' && f.module === 'pharmacie');
  assert.equal(V.etat({}, 'pharmacie-nominative').etat, 'desactive', 'livrée désactivée');
  assert.equal(V.moduleAutorise('pharmacie', {}), false, 'fenêtre masquée tant que la fonction est désactivée');
  assert.equal(registre.enService('pharmacie', {}), false);
  const active = { validations: { etats: { 'pharmacie-nominative': { etat: 'avis', date: '2026-12-15', auteur: 'Admin (fictif)', reference: 'Avis fictif' } } } };
  assert.equal(V.moduleAutorise('pharmacie', active), true);
  const c = CV.categories().filter((x) => x.code === 'pharmacie')[0];
  assert.ok(c && c.module === 'pharmacie' && c.libelle === 'Commandes de pharmacie (fictif)');
  assert.equal(CV.options({ conservation: { pharmacieMois: 24 } }).pharmacieMois, 24);
  assert.equal(CV.moisCategorie({ conservation: { pharmacieMois: 24 } }, 'pharmacie'), 24);
  assert.ok(CV.CATEGORIES.every((x) => x.code !== 'pharmacie'), 'liste du socle inchangée');
  assert.deepEqual(B.options({}).defauts.IDE, ['aujourdhui', 'patients', 'isocont', 'pharmacie'], 'après les favoris des modules livrés, selon le rang');
});

test('Clés propres d’un module fictif : créées par l’administrateur, remises aux seuls agents qui ont droit au module', async () => {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }] });
  await admin.creerComptes([{ nom: 'IDE A (fictif)', login: 'ide.a', motDePasse: 'mot de passe ide a', roles: ['IDE'], services: ['U1'] },
    { nom: 'Secrétaire (fictif)', login: 'sec', motDePasse: 'mot de passe secretaire', roles: ['SECRETAIRE'], services: ['U1'] }]);
  await admin.creerClesManquantes();
  assert.ok(admin.detientCle('ph-U1'), 'clé créée et tenue par l’administrateur');
  const co = async (login, mdp) => { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; };
  assert.equal((await co('ide.a', 'mot de passe ide a')).detientCle('ph-U1'), true);
  assert.equal((await co('sec', 'mot de passe secretaire')).detientCle('ph-U1'), false, 'pas de rôle dans le module : pas de clé');
});
