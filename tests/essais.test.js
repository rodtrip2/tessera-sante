// SPDX-License-Identifier: EUPL-1.2
// Options pour les développeurs : batterie d'essais de Tessera, masquage du rapport, erreurs relevées : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

class Fichier {
  constructor(name) { this.name = name; this.kind = 'file'; this.data = new Uint8Array(); this.modifie = 0; }
  async getFile() { const d = this.data; return { size: d.length, lastModified: this.modifie, arrayBuffer: async () => d.slice().buffer }; }
  async createWritable() { let t; return { write: async (o) => { t = new Uint8Array(o); }, close: async () => { this.data = t; this.modifie = Date.now(); } }; }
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

globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
const SIC = globalThis.SIC;
SIC.model = require('../app/js/model.js');
SIC.comptes = require('../app/js/comptes.js');
SIC.VERSION = '0.0.0';
SIC.pdf = require('../app/js/pdf.js'); SIC.csv = require('../app/js/csv.js');
require('../app/js/store.js');
require('../app/js/session.js');
require('../app/js/journal-erreurs.js');
require('../app/js/essais.js');
const E = SIC.essais;
const etats = (l) => Object.fromEntries(l.map((x) => [x.code, x.etat]));
const dire = (l) => l.filter((x) => x.etat === 'echec').map((x) => x.code + ' ' + x.detail).join('\n');

test('Codes uniques, rangés dans une famille connue, dépendances existantes', () => {
  const l = E.liste(), codes = l.map((x) => x.code);
  assert.ok(l.length >= 60, String(l.length));
  assert.equal(new Set(codes).size, codes.length);
  l.forEach((x) => { assert.ok(E.FAMILLES.some((f) => f.code === x.famille), x.code); assert.ok(!x.besoin || codes.includes(x.besoin), x.code); });
});

test('Chiffrement, stockage, exports et parcours complet : tout réussit, et rien ne reste', async () => {
  const racine = new Repertoire('navigateur'), donnees = new Repertoire('Tessera');
  const garde = SIC.Session.essais.stockage;
  const l = await E.lancer({ racineNavigateur: async () => racine, dossier: new SIC.Dossier(donnees, 'reseau'), essaiDonnees: true, familles: ['C', 'D', 'E', 'F', 'H'] });
  assert.equal(dire(l), '');
  const e = etats(l);
  ['C02', 'C07', 'D02', 'E02', 'F01', 'F06', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17', 'H01', 'H02'].forEach((c) => assert.ok(['ok', 'attention'].includes(e[c]), c + ' ' + e[c]));
  assert.equal(racine.e.size, 0);                                        // dossiers d'essai effacés
  assert.equal(donnees.e.get('tri-copies').e.size, 0);
  assert.deepEqual([...donnees.e.keys()], ['tri-copies']);               // rien d'autre dans les données
  assert.equal(SIC.Session.essais.stockage, garde);
});

test('Un stockage qui rend autre chose que ce qui a été écrit est repéré ; la suite est « non essayée »', async () => {
  const racine = new Repertoire('navigateur'), lire = Fichier.prototype.getFile;
  Fichier.prototype.getFile = async function () { const f = await lire.call(this), a = await f.arrayBuffer(); if (a.byteLength) new Uint8Array(a)[0] ^= 1; return { size: f.size, lastModified: f.lastModified, arrayBuffer: async () => a }; };
  let l;
  try { l = await E.lancer({ racineNavigateur: async () => racine, familles: ['D', 'F'] }); } finally { Fichier.prototype.getFile = lire; }
  const e = etats(l);
  assert.equal(e.D02, 'echec'); assert.equal(e.F01, 'echec'); assert.equal(e.F05, 'non');
  assert.match(l.find((x) => x.code === 'F05').detail, /dépend de F0/);
  assert.equal(racine.e.size, 0);
});

test('Sans dossier ouvert ni session : essais non faits, avec la raison ; un arrêt est respecté', async () => {
  const l = await E.lancer({ familles: ['E', 'J'] });
  assert.ok(l.length > 10 && l.every((x) => x.etat === 'non' && x.detail));
  const a = await E.lancer({ familles: ['C'], arret: () => true });
  assert.ok(a.every((x) => x.detail === 'arrêté'));
});

test('Données en service : volumes et anomalies, jamais une écriture', async () => {
  const h = new Repertoire('Tessera'), s = new SIC.Session(new SIC.Dossier(h, 'reseau'));
  await s.initialiser({ nom: 'Camille Durandal (fictif)', login: 'camille.durandal', motDePasse: 'mot de passe solide' });
  await s.enregistrer('MESURE_DEBUT', { mesureId: 'M1', patientId: 'P', service: 'U1', typeMesure: 'Isolement', debut: Date.now() - 36e5, csi: true });
  const inventaire = (d, p) => [...d.e.values()].flatMap((x) => (x.kind === 'file' ? [p + x.name + ':' + SIC.crypto.b64(x.data).length] : inventaire(x, p + x.name + '/')));
  const avant = JSON.stringify(inventaire(h, '')), l = await E.lancer({ session: s, dossier: s.dossier, familles: ['J'] });
  assert.equal(dire(l), ''); assert.equal(JSON.stringify(inventaire(h, '')), avant);
  assert.match(l.find((x) => x.code === 'J01').detail, /1 comptes/);
  assert.doesNotMatch(E.rapport(l), /Durandal|Camille/i);
});

test('Rapport : noms, chemins, adresses et textes cités retirés ; fichiers de l’outil et lignes gardés', () => {
  const m = E.masquer('Durandal at f (https://exemple.fr/tessera/app/js/ui.js:12:4) \\\\srv-sante\\partage$\\x C:\\Users\\cdurandal\\Desktop 10.12.3.4 a.b@exemple.fr 1234567', ['Durandal']);
  assert.match(m, /js\/ui\.js:12:4/);
  assert.doesNotMatch(m, /Durandal|srv-sante|cdurandal|10\.12|exemple|1234567/i);
  assert.equal(E.masquerErreur('Patient « Martin Paul » introuvable "x y"'), 'Patient « … » introuvable "…"');
  const t = E.rapport([{ code: 'A01', famille: 'A', titre: 'Un', etat: 'ok', detail: 'bien', conseil: 'non affiché', duree: 0 }, { code: 'C01', famille: 'C', titre: 'Deux', etat: 'echec', detail: 'raté', conseil: 'faire ceci', duree: 1200 }]);
  assert.ok(t.indexOf('[ÉCHEC] C01') < t.indexOf('DÉTAIL') && /raté \| faire ceci \(1,2 s\)/.test(t) && !/non affiché/.test(t));
});

test('Erreurs relevées : regroupées, reprises masquées dans le rapport', async () => {
  SIC.journalErreurs.vider();
  SIC.journalErreurs.noter('erreur', 'TypeError : « Martin » illisible', 'TypeError: x\n at f (https://a.fr/app/js/ui.js:1:2)'); SIC.journalErreurs.noter('erreur', 'TypeError : « Martin » illisible', 'TypeError: x\n at f (https://a.fr/app/js/ui.js:1:2)');
  const l = await E.lancer({ familles: ['K'] });
  assert.equal(l[0].etat, 'attention'); assert.match(l[0].detail, /2 fois/); assert.match(l[0].detail, /js\/ui\.js:1:2/); assert.doesNotMatch(l[0].detail, /Martin|a\.fr/);
  SIC.journalErreurs.vider();
  assert.equal((await E.lancer({ familles: ['K'] }))[0].etat, 'ok');
});
