// SPDX-License-Identifier: EUPL-1.2
// Saisies gardées sur le poste et effacement des données échues (0.119.0) : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CV = require('../app/js/conservation.js');
const V = require('../app/js/validations.js');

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

// ------------------------------------------------------------------ Règles (conservation.js)

// ------------------------------------------------------------------ Effacement (session, dossier de secours)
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
const C = globalThis.SIC.crypto;
const aujourdhui = new Date().toISOString().slice(0, 10);
const plusTard = Date.now() + 3 * 365.25 * 864e5;

async function donnees(activee) {
  const racine = new Repertoire('TesseraSante');
  const admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: 'mot de passe solide' });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1 (fictif)' }] });
  await admin.enregistrer('CONFIG', { cle: 'conservation', valeur: { patientsAns: 1, registreAns: 2 } });
  if (activee) await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'effacement-donnees': { etat: 'avis', date: aujourdhui, auteur: 'Admin (fictif)', reference: 'Avis du délégué (fictif)' }, 'memoire-poste': { etat: 'avis', date: aujourdhui, auteur: 'Admin (fictif)', reference: 'Avis du RSSI (fictif)' } } } });
  await admin.enregistrer('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)', prenom: 'Camille', service: 'U1' });
  await admin.enregistrer('SEJOUR', { patientId: 'P1', sejourId: 'S1', entree: '2026-01-02', sortie: '2026-02-01', service: 'U1' });
  await admin.enregistrer('PATIENT', { patientId: 'P1', protection: 'Curatelle (fictif)' });
  await admin.enregistrerLot([
    { type: 'PATIENT', at: new Date().toISOString(), data: { patientId: 'P2', nom: 'BRAVO (fictif)', service: 'U1', origine: 'import-dpi' } },
    { type: 'SEJOUR', at: new Date().toISOString(), data: { patientId: 'P2', sejourId: 'S2', entree: '2026-01-03', service: 'U1', origine: 'import-dpi' } },
    { type: 'PATIENT', at: new Date().toISOString(), data: { patientId: 'P3', nom: 'CHARLIE (fictif)', service: 'U1', origine: 'import-dpi' } },
    { type: 'SEJOUR', at: new Date().toISOString(), data: { patientId: 'P3', sejourId: 'S3', entree: '2026-01-03', sortie: '2026-01-20', service: 'U1', origine: 'import-dpi' } }], { libelle: 'Import (fictif)' });
  return { racine, admin };
}


globalThis.SIC.memoirePoste = require('../app/js/memoire-poste.js');
function stockage() {
  const m = new Map();
  return { m, lire: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).sort().map((k) => ({ cle: k, valeur: m.get(k) })), ecrire: async (k, v) => { m.set(k, v); }, supprimer: async (p) => { for (const k of [...m.keys()]) if (k.startsWith(p)) m.delete(k); } };
}
async function poste(racine, st) {
  const s = new Session(new Dossier(racine, 'reseau')); s.stockageMemoire = st;
  await s.chargerCoffre(); await s.connexionMotDePasse('admin', 'mot de passe solide'); await s.attendreMemoire();
  return s;
}

test('Effacement des données échues : jamais rendues par la copie gardée sur un poste', async () => {
  const { racine, admin } = await donnees(true);
  const st = stockage();
  const avant = await poste(racine, st);
  assert.ok(avant.etat.patients.P1, 'patient échu présent avant l’effacement');
  assert.ok(st.m.size > 0, 'copie du poste écrite');
  const r0 = admin.donneesEchues(plusTard);
  await admin.effacerEchues({ maintenant: plusTard, attendu: r0.plan.saisies });
  // Même poste, même agent, copie écrite avant l'effacement : les patients effacés ne reviennent pas
  const apres = await poste(racine, st);
  assert.deepEqual(Object.keys(apres.etat.patients).sort(), ['P2']);
  assert.ok(!apres.evts.some((e) => JSON.stringify(e.data || {}).includes('ALPHA')));
  assert.ok(apres.chronometre().memoire > 0, 'copie du poste utilisée');
  // Copie du poste mise à jour : plus aucune trace des saisies effacées
  const encore = await poste(racine, st);
  assert.deepEqual(Object.keys(encore.etat.patients).sort(), ['P2']);
});
