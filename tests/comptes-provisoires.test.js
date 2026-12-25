// SPDX-License-Identifier: EUPL-1.2
// Comptes provisoires créés par le cadre pendant un incident (0.147.0). Données fictives ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

class Fichier {
  constructor(name) { this.name = name; this.kind = 'file'; this.data = new Uint8Array(); this.modifie = 0; }
  async getFile() { const d = this.data; return { size: d.length, lastModified: this.modifie, arrayBuffer: async () => d.slice().buffer, text: async () => new TextDecoder().decode(d) }; }
  async createWritable() { let tampon; return { write: async (o) => { tampon = new Uint8Array(o); }, close: async () => { this.data = tampon; this.modifie = Date.now(); } }; }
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
  copier() { const r = new Repertoire(this.name); for (const [n, x] of this.e) { if (x.kind === 'directory') r.e.set(n, x.copier()); else { const f = new Fichier(n); f.data = x.data.slice(); f.modifie = x.modifie; r.e.set(n, f); } } return r; }
}
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') });
SIC.attestation = require('../app/js/attestation.js'); SIC.signatures = require('../app/js/signatures.js');
SIC.validations = require('../app/js/validations.js'); SIC.comptesProvisoires = require('../app/js/comptes-provisoires.js');
SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js'); require('../app/js/module-patients.js');
SIC.secours = require('../app/js/module-secours.js');
SIC.comptes = require('../app/js/comptes.js'); SIC.trousseau = require('../app/js/trousseau.js');
require('../app/js/store.js'); require('../app/js/session.js');
const { Dossier, Session, comptesProvisoires: CP } = SIC, JOUR = 864e5, h = (ms) => new Date(Date.now() + ms).toISOString();
const MDP = 'mot de passe solide 1!';

test('Statut : actif pendant l’incident, à valider ensuite, suspendu après le délai réglé, décision de l’administrateur', () => {
  const le = '2026-12-20T10:00:00.000Z', t = Date.parse(le), st = (d, clos, j) => CP.statut(le, d, clos, 7, t + j * JOUR).etat;
  assert.equal(st(null, null, 30), 'actif', 'incident en cours : jamais suspendu');
  assert.equal(st(null, t + JOUR, 7), 'a-valider'); assert.equal(st(null, t + JOUR, 8), 'suspendu');
  assert.equal(st(null, undefined, 6), 'actif'); assert.equal(st(null, undefined, 7), 'suspendu', 'incident inconnu : délai depuis la création');
  assert.equal(st({ etat: 'refuse', le }, null, 1), 'refuse');
  assert.deepEqual([CP.jours({}), CP.jours({ comptesProvisoires: { jours: 3 } }), CP.jours({ comptesProvisoires: { jours: 0 } }), CP.jours({ comptesProvisoires: { jours: 'x' } })], [7, 3, 7, 7]);
});

test('Décisions prises sur deux postes séparés : aucune n’efface l’autre, le refus l’emporte sur la fermeture', () => {
  const v = (liste) => ({ cle: 'comptesProvisoiresDecisions', valeur: { liste } }), d = (etat, le) => ({ etat, le, par: 'x', motif: 'm' });
  const r = CP.decisions([v({ u1: d('ferme', h(-3e6)) }), v({ u2: d('ferme', h(-2e6)) }), v({ u1: d('refuse', h(-1e6)) }), v({ u2: d('ferme', h(0)), u3: d('pirate', h(0)) })]);
  assert.deepEqual(Object.keys(r).map((k) => k + ':' + r[k].etat), ['u1:refuse', 'u2:ferme']);
});

async function depart() {
  const racine = new Repertoire('Donnees'), admin = new Session(new Dossier(racine, 'reseau'));
  await admin.initialiser({ nom: 'Admin (fictif)', login: 'admin', motDePasse: MDP });
  await admin.enregistrer('CONFIG', { cle: 'services', valeur: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] });
  const e = (code) => ({ etat: 'accord', date: '2026-12-01', auteur: 'Direction (fictif)', dpoInforme: '2026-12-01' });
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'secours-dpi': e(), 'comptes-provisoires': e() } } });
  await admin.enregistrer('CONFIG', { cle: 'modulesServices', valeur: { secours: { '*': true } } });
  await admin.creerComptes([{ nom: 'Cadre (fictif)', login: 'cadre', roles: ['CADRE'], services: ['U1'], motDePasse: MDP }, { nom: 'IDE (fictif)', login: 'ide', roles: ['IDE'], services: ['U1'], motDePasse: MDP }].map((c) => c));
  return { racine, admin };
}
async function ouvrir(racine, login, mdp) { const s = new Session(new Dossier(racine, 'reseau')); await s.chargerCoffre(); await s.connexionMotDePasse(login, mdp || MDP); return s; }
const incident = (s) => s.enregistrer('SECOURS_ACTIVATION', { id: 'SEC-1', service: 'U1', motif: 'Panne du DPI', debut: SIC.secours.local(Date.now() - 6e4), nom: 'Cadre (fictif)' });
const OPT = { nouvelles: {}, vus: new Set(), reunir: (a, b) => Object.assign({}, a, b) };
const nouveau = (o) => Object.assign({ nom: 'Docteur Provisoire (fictif)', login: 'dr.prov', fonction: 'medecin', services: ['U1'], incidentService: 'U1' }, o);

test('Création par le cadre sur une copie, connexion, saisies, réunion des postes, puis validation par l’administrateur', async () => {
  const { racine, admin } = await depart();
  const poste = racine.copier(), rev = admin.coffre.rev, cadre = await ouvrir(poste, 'cadre');
  await assert.rejects(cadre.creerCompteProvisoire(nouveau()), /pendant un incident/);
  await incident(cadre);
  await assert.rejects(cadre.creerCompteProvisoire(nouveau({ services: ['U2'] })), /incident|ses services/);
  await assert.rejects(cadre.creerCompteProvisoire(nouveau({ login: 'ide' })), /existe déjà/);
  const r = await cadre.creerCompteProvisoire(nouveau({ fonction: 'ide' }));
  assert.ok(r.motDePasse.length >= 16); assert.equal(cadre.coffre.rev, rev, 'coffre non modifié');
  const brut = new TextDecoder().decode((await (await poste.getDirectoryHandle('comptes-provisoires')).getFileHandle(r.id + '.json')).data);
  assert.ok(!/Provisoire \(fictif\)|dr\.prov/.test(brut), 'ni nom ni identifiant en clair');
  await assert.rejects(ouvrir(poste, 'dr.prov', 'autre mot de passe'), /incorrect/i);
  const dr = await ouvrir(poste, 'dr.prov', r.motDePasse);
  assert.equal(dr.utilisateur.nom, 'Docteur Provisoire (fictif) (compte provisoire)'); assert.deepEqual(dr.utilisateur.roles, ['IDE']);
  assert.ok(dr.detientCle('patients')); assert.ok(!dr.attest);
  await assert.rejects(Promise.resolve().then(() => dr.changerMonMotDePasse(MDP)), /provisoire/);
  await dr.enregistrer('PATIENT', { patientId: 'P1', nom: 'Un (fictif)', service: 'U1' });
  await cadre.synchroniser();
  assert.ok(cadre.etat.patients.P1, 'saisie du compte provisoire lue par le cadre'); assert.equal(cadre.saisiesEcartees().length, 0);

  // Retour du réseau : les fichiers s'ajoutent au dossier principal
  await admin.synchroniserMiroir(new Dossier(poste, 'reseau'), { type: 'local', poste: 'PC (fictif)' });
  await admin.synchroniser();
  if (!admin.provisoiresAValider().length) assert.fail('compte non reçu');
  assert.ok(admin.etat.patients.P1); assert.equal(admin.saisiesEcartees().length, 0);
  await admin.validerCompteProvisoire(r.id, { login: 'dr.valide' });
  assert.equal(admin.provisoiresAValider().length, 0);
  assert.deepEqual(admin.comptes.filter((c) => c.id === r.id).map((c) => [c.nom, c.login, !!c.provisoire]), [['Docteur Provisoire (fictif)', 'dr.valide', false]]);
  await admin.synchroniser(); assert.equal(admin.saisiesEcartees().length + admin.saisiesHorsDroit().length, 0);
  assert.equal(admin.trousseauxIncomplets().length, 0); assert.equal(admin.remisesAConfirmer().length, 0);
  const dr2 = await ouvrir(racine, 'dr.valide', r.motDePasse);
  assert.ok(dr2.etat.patients.P1); assert.ok(!dr2.utilisateur.provisoire); assert.equal(dr2.utilisateur.mdpProvisoire, true);
  await assert.rejects(ouvrir(racine, 'dr.prov', r.motDePasse), /incorrect/i);
});

test('Refus : session fermée, nouvelles clés, saisies d’avant gardées ; un administrateur seul décide', async () => {
  const { racine, admin } = await depart(), cadre = await ouvrir(racine, 'cadre');
  await incident(cadre);
  const r = await cadre.creerCompteProvisoire(nouveau({ fonction: 'ide', login: 'ide.prov' })), ide = await ouvrir(racine, 'ide.prov', r.motDePasse);
  await ide.enregistrer('PATIENT', { patientId: 'P1', nom: 'Un (fictif)', service: 'U1' });
  await assert.rejects(cadre.refuserCompteProvisoire(r.id, 'non'), /administrateur/);
  await assert.rejects(cadre.enregistrer('CONFIG', { cle: 'comptesProvisoiresDecisions', valeur: { liste: { [r.id]: { etat: 'refuse', le: h(0), par: cadre.utilisateur.id, motif: 'x' } } } }));
  await admin.synchroniser();
  const g = admin.coffre.cles.patients.courante;
  await assert.rejects(admin.refuserCompteProvisoire(r.id, ' '), /motif/);
  await admin.refuserCompteProvisoire(r.id, 'Personne inconnue (fictif)');
  assert.equal(admin.coffre.cles.patients.courante, g + 1, 'nouvelle génération de clé');
  assert.ok(!admin.coffre.enveloppes.some((e) => e.pour === r.id));
  let verrou = ''; ide.surChangement = (i) => { if (i && i.source === 'verrou') verrou = i.message; };
  await ide.synchroniser(); assert.equal(ide.cle, null, 'session fermée');
  await assert.rejects(ouvrir(racine, 'ide.prov', r.motDePasse), /refusé/);
  await admin.synchroniser(); await cadre.synchroniser();
  assert.ok(admin.etat.patients.P1); assert.ok(cadre.etat.patients.P1);
});

test('Fermeture par le cadre ; suspension ; fonction désactivée', async () => {
  const { racine, admin } = await depart(), cadre = await ouvrir(racine, 'cadre');
  await incident(cadre);
  const a = await cadre.creerCompteProvisoire(nouveau()), b = await cadre.creerCompteProvisoire(nouveau({ login: 'dr.deux' }));
  await cadre.fermerCompteProvisoire(a.id, 'Créé par erreur');
  await assert.rejects(ouvrir(racine, 'dr.prov', a.motDePasse), /fermé/);
  assert.deepEqual(cadre.comptesProvisoires().map((c) => c.provisoire.etat).sort(), ['actif', 'ferme']);
  const vrai = Date.now;
  try {
    await admin.synchroniser(); await admin.enregistrer('SECOURS_ARRET', { incident: 'SEC-1', saisie: SIC.secours.incidents(admin.etatModule('secours'), ['U1'])[0].saisie, service: 'U1', heure: SIC.secours.local(Date.now()), nom: 'Admin (fictif)' });
    Date.now = () => vrai() + 6 * JOUR; await (await ouvrir(racine, 'dr.deux', b.motDePasse)).verrouiller();
    Date.now = () => vrai() + 8 * JOUR; await assert.rejects(ouvrir(racine, 'dr.deux', b.motDePasse), /suspendu/);
  } finally { Date.now = vrai; }
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: Object.assign({}, admin.etat.config.validations.etats, { 'comptes-provisoires': { etat: 'desactive' } }) } });
  await assert.rejects(ouvrir(racine, 'dr.deux', b.motDePasse), /désactivé/);
});

test('Fichier modifié, d’un autre coffre ou signé par un agent qui n’est pas cadre du service : jamais reconnu', async () => {
  const { racine } = await depart(), cadre = await ouvrir(racine, 'cadre');
  await incident(cadre);
  const r = await cadre.creerCompteProvisoire(nouveau()), d = await racine.getDirectoryHandle('comptes-provisoires'), f = await d.getFileHandle(r.id + '.json');
  const o = JSON.parse(new TextDecoder().decode(f.data)), ecrire = async (x, id) => { const y = await d.getFileHandle((id || x.id) + '.json', { create: true }); y.data = new TextEncoder().encode(JSON.stringify(x)); };
  const vus = async () => { const s = await ouvrir(racine, 'cadre'), n = s.comptes.filter((c) => c.provisoire).length; s.verrouiller(); return n; };
  assert.equal(await vus(), 1);
  const ide = await ouvrir(racine, 'ide');
  await ecrire(Object.assign({}, o, { par: ide.utilisateur.id })); assert.equal(await vus(), 0);
  await ecrire(Object.assign({}, o, { le: h(5e6) })); assert.equal(await vus(), 0);
  await ecrire(Object.assign({}, o, { donnees: 'autre' })); assert.equal(await vus(), 0);
  await assert.rejects(ouvrir(racine, 'dr.prov', r.motDePasse), /reconnu/);
  await ecrire(o); assert.equal(await vus(), 1);
});

test('Échange entre postes : le compte passe avec ses saisies ; altéré, il est mis de côté ; sauvegarde complète', async () => {
  const { racine } = await depart(), autre = racine.copier(), cadre = await ouvrir(racine, 'cadre'), loin = await ouvrir(autre, 'ide');
  await incident(cadre);
  const r = await cadre.creerCompteProvisoire(nouveau({ fonction: 'ide' })), dr = await ouvrir(racine, 'dr.prov', r.motDePasse);
  await dr.enregistrer('PATIENT', { patientId: 'P1', nom: 'Un (fictif)', service: 'U1' });
  const relais = new Repertoire('Relais'), dRelais = () => new Dossier(relais, 'reseau');
  await cadre.synchroniser(); await cadre.echangerSaisies(dRelais(), Object.assign({}, OPT, { vus: new Set() }));
  const f = (await relais.getDirectoryHandle('comptes-provisoires')).e.get(r.id + '.json'), bon = f.data;
  f.data = new TextEncoder().encode(new TextDecoder().decode(bon).replace(/"le":"20/, '"le":"21'));
  const x = await loin.echangerSaisies(dRelais(), Object.assign({}, OPT, { vus: new Set() })); assert.ok(x.refusees.some((c) => /comptes-provisoires/.test(c)));
  f.data = bon;
  const loin2 = await ouvrir(autre, 'ide'), y = await loin2.echangerSaisies(dRelais(), Object.assign({}, OPT, { vus: new Set() }));
  assert.equal(y.comptes, 1); assert.ok(loin2.etat.patients.P1);
  await (await ouvrir(autre, 'dr.prov', r.motDePasse)).verrouiller();
  const copie = await cadre.dossier.copieComplete(); assert.equal(copie.comptesProvisoires.length, 1);
});

test('Médecin provisoire : prescrit et écrit une observation, ce que le cadre qui l’a créé ne peut pas faire', async () => {
  SIC.noyauJournal = require('../app/js/noyau-journal.js');
  require('../app/js/module-prescriptions.js'); require('../app/js/module-observations.js');
  const { racine, admin } = await depart(), e = { etat: 'accord', date: '2026-12-01', auteur: 'Direction (fictif)', dpoInforme: '2026-12-01' };
  await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'secours-dpi': e, 'comptes-provisoires': e, prescriptions: e, observations: e } } });
  await admin.enregistrer('CONFIG', { cle: 'modulesServices', valeur: { secours: { '*': true }, prescriptions: { '*': true }, observations: { '*': true } } });
  const poste = racine.copier(), cadre = await ouvrir(poste, 'cadre');
  await incident(cadre);
  const heure = SIC.secours.local(Date.now() - 6e4), k = { patientId: 'P1', sejour: 'S1', service: 'U1' };
  const rx = Object.assign({ id: 'R1', categorie: 'traitement', liste: 'traitements', element: '', libelle: 'Produit A (fictif)', dosage: '', voie: 'PO', quantite: '1', unite: 'cp', origine: 'medicale', rythme: { type: 'heures', heures: ['08:00'] }, debut: heure }, k);
  const obs = Object.assign({ id: 'O1', heure, nature: 'Évolution', texte: 'Apaisé (fictif)' }, k), refuse = (s, type, d) => assert.rejects(Promise.resolve().then(() => s.enregistrer(type, d)), /Votre rôle ne permet pas|médecin/);
  await cadre.enregistrer('PATIENT', { patientId: 'P1', nom: 'Un (fictif)', service: 'U1' });
  await refuse(cadre, 'PRESCRIPTION', rx); await refuse(cadre, 'OBSERVATION', obs);
  for (const [i, fonction] of ['medecin', 'interne'].entries()) {
    const r = await cadre.creerCompteProvisoire(nouveau({ fonction, login: 'dr.' + fonction }));
    assert.deepEqual(r.manquantes, [], 'toutes les clés d’un médecin sont remises');
    const dr = await ouvrir(poste, 'dr.' + fonction, r.motDePasse);
    await dr.enregistrer('PRESCRIPTION', Object.assign({}, rx, { id: 'R' + i })); await dr.enregistrer('OBSERVATION', Object.assign({}, obs, { id: 'O' + i }));
  }
  // Admises par les autres postes, puis par le dossier principal
  await cadre.synchroniser(); assert.equal(cadre.saisiesEcartees().length + cadre.saisiesHorsDroit().length, 0);
  await admin.synchroniserMiroir(new Dossier(poste, 'reseau'), { type: 'local', poste: 'PC (fictif)' }); await admin.synchroniser();
  assert.equal(admin.saisiesEcartees().length + admin.saisiesHorsDroit().length, 0);
  assert.deepEqual([Object.keys(cadre.etatModule('prescriptions').prescriptions), Object.keys(cadre.etatModule('observations').observations)], [['R0', 'R1'], ['O0', 'O1']]);
});
