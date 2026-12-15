// SPDX-License-Identifier: EUPL-1.2
// Saisies gardées sur le poste (0.119.0, lot E de l'ouverture plus rapide, fonction « memoire-poste ») : npm test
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
const DLm = require('../app/js/delegations.js');

const jour = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const SG = require('../app/js/signatures.js');

async function co(racine, login, mdp) { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp); return s; }
async function equipe(options) {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  if (options && options.ancien) globalThis.SIC.signatures = Object.assign({}, SG, { publiqueAgent: async () => null });   // coffre d'avant 0.72.0
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'A', libelle: 'A (fictif)' }] });
  await admin.creerComptes([
    { nom: 'Cadre A (fictif)', login: 'cadre', motDePasse: 'mot de passe cadre', roles: ['CADRE'], services: ['A'] },
    { nom: 'IDE A (fictif)', login: 'ide', motDePasse: 'mot de passe ide', roles: ['IDE'], services: ['A'] }]);
  if (options && options.ancien) delete globalThis.SIC.signatures;
  const id = (login) => admin.comptes.find((c) => c.login === login).id;
  return { racine, admin, id };
}

globalThis.SIC.memoirePoste = require('../app/js/memoire-poste.js');
const MP = globalThis.SIC.memoirePoste;
const V = require('../app/js/validations.js');

/** Stockage en mémoire (le navigateur utilise IndexedDB) ; `lectures` compte les entrées lues. */
function stockage() {
  const m = new Map();
  const st = {
    m, lectures: 0,
    lire: async (p) => { const r = [...m.keys()].filter((k) => k.startsWith(p)).sort().map((k) => ({ cle: k, valeur: m.get(k) })); st.lectures += r.length; return r; },
    ecrire: async (k, v) => { m.set(k, v); },
    supprimer: async (p) => { for (const k of [...m.keys()]) if (k.startsWith(p)) m.delete(k); }
  };
  return st;
}
async function coAvec(racine, login, mdp, st) {
  const s = new Session(new Dossier(racine, 'reseau'));
  s.stockageMemoire = st;
  await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp);
  await s.attendreMemoire();
  return s;
}
async function activer(admin, etat) {
  const v = V.changer(admin.etat.config, 'memoire-poste', etat === 'desactive' ? { etat: 'desactive' } : { etat: 'accord', date: jour(0), auteur: 'Cadre supérieur (fictif)' });
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: v });
}

test('Catalogue : fonction « memoire-poste » soumise à avis (sécurité informatique, délégué), livrée désactivée', () => {
  const f = V.CATALOGUE.find((x) => x.code === 'memoire-poste');
  assert.ok(f && !f.existante);
  assert.deepEqual(f.interlocuteurs, ['rssi', 'dpo']);
  assert.equal(V.actif({}, 'memoire-poste'), false);
});

test('Désactivée (par défaut) : rien n’est gardé sur le poste', async () => {
  const { racine } = await equipe();
  const st = stockage();
  const s = await coAvec(racine, 'cadre', 'mot de passe cadre', st);
  assert.ok(s.evts.length > 0);
  assert.equal(st.m.size, 0);
});

test('Activée : copie chiffrée par agent, saisies reprises sans relecture ni revérification, nouvelles lues sur le partage', async () => {
  const { racine, admin } = await equipe();
  await activer(admin, 'accord');
  const st = stockage();
  const s1 = await coAvec(racine, 'cadre', 'mot de passe cadre', st);
  assert.ok(st.m.size > 0, 'copie écrite après la première connexion');
  // Contenu illisible sans la clé personnelle : aucune donnée en clair
  for (const v of st.m.values()) assert.ok(!Buffer.from(v).toString('latin1').includes('fictif'));
  const n1 = s1.evts.length;
  // Saisie nouvelle d'un autre agent, puis reconnexion : reprises du poste + nouvelle lue sur le partage
  await admin.enregistrer('CONFIG', { cle: 'etablissement', valeur: 'Établissement (fictif)' });
  const verifiees = [];
  const orig = SG.verifierSaisie;
  globalThis.SIC.signatures = Object.assign({}, SG, { verifierSaisie: async (e, c, o) => { verifiees.push(e.id); return orig(e, c, o); } });
  let s2;
  try { s2 = await coAvec(racine, 'cadre', 'mot de passe cadre', st); } finally { delete globalThis.SIC.signatures; }
  assert.equal(s2.evts.length, n1 + 1);
  assert.equal(s2.etat.config.etablissement, 'Établissement (fictif)');
  const c = s2.chronometre();
  assert.ok(c.memoire >= n1, 'saisies reprises de la copie du poste : ' + c.memoire);
  assert.ok(verifiees.length <= 2, 'seules les saisies nouvelles sont vérifiées : ' + verifiees.length);
  assert.deepEqual(s2.saisiesEcartees(), []);
  // Copie d'un autre agent : illisible, ignorée (tout est relu sur le partage)
  const ide = await coAvec(racine, 'ide', 'mot de passe ide', st);
  assert.ok(ide.evts.length > 0);
  assert.equal(ide.chronometre().memoire || 0, 0, 'la copie du cadre ne sert pas à l’IDE');
});

test('Saisie gardée : reprise seulement si la clé qui l’a vérifiée est toujours valide', () => {
  const e = { id: 'E1', at: '2026-12-01T10:00:00.000Z', by: 'u1', sig: 'x' };
  const ctx = { cles: { u1: { cles: ['K1'], enAttente: [] } }, admins: ['adm'] };
  assert.equal(MP.reprise({ e, k: 'K1' }, ctx), true);
  assert.equal(MP.reprise({ e, k: 'K0' }, ctx), false, 'clé retirée : relue et revérifiée');
  assert.equal(MP.reprise({ e: Object.assign({}, e, { sig: undefined }), k: 'K1' }, ctx), false);
  assert.equal(MP.reprise({ e: Object.assign({}, e, { sg: 'u2' }), k: 'K1' }, ctx), false, 'écrite au nom d’un autre par un non-administrateur');
});

test('Désactivée après usage : la copie de l’agent est effacée du poste à sa connexion suivante', async () => {
  const { racine, admin } = await equipe();
  await activer(admin, 'accord');
  const st = stockage();
  await coAvec(racine, 'cadre', 'mot de passe cadre', st);
  assert.ok(st.m.size > 0);
  await activer(admin, 'desactive');
  const s = await coAvec(racine, 'cadre', 'mot de passe cadre', st);
  assert.equal(st.m.size, 0);
  assert.ok(s.evts.length > 0, 'données toujours lues sur le partage');
});
