// SPDX-License-Identifier: EUPL-1.2
// Identifiants masqués dans le coffre et essais de mot de passe limités (constat S9 de l’audit, 0.104.0)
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
require('../app/js/store.js');
require('../app/js/session.js');
const { Dossier, Session } = globalThis.SIC;
const C = globalThis.SIC.crypto;

// Rangement par journal (étape 3) : saisies du module Isocont dans modules/isocont, du socle dans socle
function journalIsocont(racine) { return racine.e.get('modules').e.get('isocont'); }

async function nouveauDossier() {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  const code = await admin.initialiser({ nom: 'Admin', login: 'admin', motDePasse: 'mot de passe solide' });
  return { racine, admin, code };
}
async function connecter(racine, login, mdp) {
  const s = new Session(new Dossier(racine, 'reseau'));
  await s.chargerCoffre();
  await s.connexionMotDePasse(login, mdp);
  return s;
}

test('Identifiants masqués : le coffre ne montre plus les identifiants, la connexion marche', async () => {
  const { racine, admin } = await nouveauDossier();
  await admin.creerComptes([{ nom: 'IDE (fictif)', login: 'b.ide', roles: ['IDE'], services: [], motDePasse: 'mot de passe ide 2026' }]);
  const texte = JSON.stringify(admin.coffre);
  assert.ok(!/"login"/.test(texte) && !texte.includes('b.ide') && !texte.includes('"admin"'), 'aucun identifiant en clair');
  assert.ok(admin.coffre.selIdentifiants);
  assert.ok(admin.coffre.emballages.filter((e) => e.methode === 'mdp').every((e) => /^sha256:/.test(e.ident)));
  const ide = await connecter(racine, ' B.IDE ', 'mot de passe ide 2026');
  assert.equal(ide.utilisateur.nom, 'IDE (fictif)');
  await assert.rejects(connecter(racine, 'inconnu', 'mot de passe ide 2026'), /incorrect/);
});

test('Ancien coffre (identifiants en clair) : connexion acceptée, converti à la prochaine écriture', async () => {
  const { racine, admin } = await nouveauDossier();
  // Coffre d'avant 0.104.0 : identifiant en clair, sans sel
  admin.coffre.emballages.filter((e) => e.methode === 'mdp').forEach((e) => { e.login = 'admin'; delete e.ident; });
  delete admin.coffre.selIdentifiants;
  await admin.dossier.ecrireFichier(admin.dossier.handle, 'coffre.json', new TextEncoder().encode(JSON.stringify(admin.coffre)));
  assert.ok((await admin.dossier.lireCoffre()).emballages.some((e) => e.login === 'admin'), 'ancien coffre sur le partage');
  const ancien = await connecter(racine, 'admin', 'mot de passe solide');
  assert.ok(ancien.utilisateur);
  await admin.creerComptes([{ nom: 'AS (fictif)', login: 'c.as', roles: ['AS'], services: [], motDePasse: 'mot de passe as 2026' }]);
  assert.ok(!JSON.stringify(admin.coffre).includes('"login"'));
  assert.ok(await connecter(racine, 'admin', 'mot de passe solide'));
  assert.ok(await connecter(racine, 'c.as', 'mot de passe as 2026'));
});

test('Essais limités sur le poste : 5 essais libres, attente doublée, remise à zéro après une réussite', async () => {
  const E = Session.essais;
  assert.equal(E.attente(4), 0);
  assert.equal(E.attente(5), 30000);
  assert.equal(E.attente(6), 60000);
  assert.equal(E.attente(20), 15 * 60000, 'plafond de 15 minutes');
  const m = new Map();
  E.stockage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  try {
    const { racine } = await nouveauDossier();
    for (let i = 0; i < 5; i++) await assert.rejects(connecter(racine, 'admin', 'faux'), /incorrect/);
    await assert.rejects(connecter(racine, 'admin', 'mot de passe solide'), /Trop d’essais.*30 secondes/);
    assert.ok(E.reste() > 0 && E.reste() <= 30000);
    m.set('sic-essais-connexion', JSON.stringify({ n: 5, le: Date.now() - 31000 }));
    assert.ok(await connecter(racine, 'admin', 'mot de passe solide'), 'attente écoulée');
    assert.equal(m.has('sic-essais-connexion'), false, 'compteur remis à zéro');
  } finally { delete E.stockage; }
});
