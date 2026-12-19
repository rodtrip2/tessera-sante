// SPDX-License-Identifier: EUPL-1.2
// Clés propres par service d'un module isolé (0.123.0, choix du porteur du 19 décembre 2026) : saisie rangée sous la
// clé de son service, lue par les seuls agents du service. Données fictives : npm test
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
globalThis.SIC.droits = require('../app/js/droits.js');
globalThis.SIC.permissions = require('../app/js/permissions.js');
globalThis.SIC.modules = require('../app/js/modules.js');
globalThis.SIC.validations = require('../app/js/validations.js');
require('../app/js/module-isocont.js');
globalThis.SIC.noyauJournal = require('../app/js/noyau-journal.js');
globalThis.SIC.comptes = require('../app/js/comptes.js');
globalThis.SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js');
require('../app/js/session.js');
const CI = require('../app/js/cadres-isoles.js');
const pharmacie = require('../exemples/module-pharmacie/module-pharmacie.js').contrat;
const { Dossier, Session } = globalThis.SIC;

// Le module d'exemple, tenu comme un module isolé (mandataire) qui déclare une clé par service
const d0 = JSON.parse(JSON.stringify(CI.descripteur(pharmacie, Object.keys(SIC.model.ROLES))));
SIC.modules.retirer('pharmacie');
SIC.modules.declarer(CI.contratMandataire(Object.assign({}, d0, { cles: { par: 'service', prefixe: 'ph-' },
  permissions: d0.permissions.concat([{ id: 'cles-propres', raison: 'Une clé par service (fictif).', obligatoire: true }]) }), { Droits: SIC.droits, M: SIC.model }));

const co = async (racine, login, mdp) => { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; };

test('Une clé par service : saisie rangée sous la clé de son service, illisible pour un autre service', async () => {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }, { code: 'U2', libelle: 'U2 (fictif)' }] });
  await admin.creerComptes([
    { nom: 'IDE A (fictif)', login: 'ide.a', motDePasse: 'mot de passe ide a', roles: ['IDE'], services: ['U1'] },
    { nom: 'IDE B (fictif)', login: 'ide.b', motDePasse: 'mot de passe ide b', roles: ['IDE'], services: ['U2'] }]);
  await admin.creerClesManquantes();
  assert.ok(admin.coffre.cles['ph-s.U1'] && admin.coffre.cles['ph-s.U2'], 'une clé par service créée');
  const a = await co(racine, 'ide.a', 'mot de passe ide a');
  await a.enregistrer('PHARMACIE_COMMANDE', { id: 'PH-T1', service: 'U1', produit: 'Gants (fictif)', quantite: 1, urgence: 'normale' });
  await assert.rejects(a.enregistrer('PHARMACIE_COMMANDE', { id: 'PH-T2', service: 'U2', produit: 'Compresses (fictif)', quantite: 1, urgence: 'normale' }), /pour ce service/);
  const b = await co(racine, 'ide.b', 'mot de passe ide b');
  await b.enregistrer('PHARMACIE_COMMANDE', { id: 'PH-T3', service: 'U2', produit: 'Masques (fictif)', quantite: 2, urgence: 'normale' });
  await a.synchroniser(); await b.synchroniser();
  const vus = (s) => s.evts.filter((e) => e.type === 'PHARMACIE_COMMANDE').map((e) => e.data.id).sort();
  assert.deepEqual(vus(a), ['PH-T1'], 'l’agent de U1 ne lit que les saisies de U1');
  assert.deepEqual(vus(b), ['PH-T3'], 'l’agent de U2 ne lit que les saisies de U2');
  await admin.synchroniser();
});
