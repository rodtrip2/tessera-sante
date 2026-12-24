// SPDX-License-Identifier: EUPL-1.2
// Conservation et effacement des données échues (lot ANS-5 de l'audit, 0.103.0). Données entièrement fictives : npm test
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
test('Durées non fixées par défaut ; bornes ; résumé', () => {
  assert.deepEqual(CV.options({}), { patientsAns: 0, registreAns: 0, organisationMois: 0, auditsMois: 0, documentsMois: 0, congesMois: 0, heuresMois: 0, formationsMois: 0, entretiensMois: 0 });
  assert.equal(CV.fixee({}), false);
  assert.deepEqual(CV.options({ conservation: { patientsAns: '20', registreAns: 500, organisationMois: 24, auditsMois: 5000 } }), { patientsAns: 20, registreAns: 0, organisationMois: 24, auditsMois: 0, documentsMois: 0, congesMois: 0, heuresMois: 0, formationsMois: 0, entretiensMois: 0 });
  assert.deepEqual(CV.normaliser({ patientsAns: 0, registreAns: 3 }), { registreAns: 3 });
  assert.match(CV.resume({ patientsAns: 20 }), /20 ans.*non fixée/);
});

test('Fonction soumise à avis, livrée désactivée (délégué, RSSI, direction juridique, ressources humaines)', () => {
  const f = V.fonction('effacement-donnees');
  assert.ok(f && !f.existante);
  assert.deepEqual(f.interlocuteurs.slice().sort(), ['dpo', 'juridique', 'rh', 'rssi']);
  assert.equal(V.etat({}, 'effacement-donnees').etat, 'desactive');
});

const ev = (id, at, type, data, by = 'u1') => ({ id, at, by, type, data });
const journaux = () => [
  { nom: 'patients', evts: [
    ev('20200101T000000Z_u1_a', '2020-01-01T00:00:00Z', 'PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)' }),
    ev('20200102T000000Z_u1_b', '2020-01-02T00:00:00Z', 'SEJOUR', { patientId: 'P1', sejourId: 'S1', entree: '2020-01-02', sortie: '2020-02-01' }),
    ev('20200103T000000Z_u1_c', '2020-01-03T00:00:00Z', 'LOT', { libelle: 'Import (fictif)', evenements: [
      { type: 'PATIENT', at: '2020-01-03T00:00:00Z', data: { patientId: 'P2', nom: 'BRAVO (fictif)' } },
      { type: 'PATIENT', at: '2020-01-03T00:00:00Z', data: { patientId: 'P3', nom: 'CHARLIE (fictif)' } },
      { type: 'CONFIG', data: { cle: 'x', valeur: 1 } }] }),
    ev('20200104T000000Z_u2_d', '2020-01-04T00:00:00Z', 'FUSION', { garde: 'P1', absorbe: 'P9' }, 'u2'),
    ev('20200105T000000Z_u1_e', '2020-01-05T00:00:00Z', 'ANNULATION', { cible: '20200102T000000Z_u1_b' })] },
  { nom: 'isocont', evts: [
    ev('20200110T000000Z_u1_f', '2020-01-10T00:00:00Z', 'MESURE_DEBUT', { mesureId: 'M1', patientId: 'P3' }),
    ev('20200111T000000Z_u1_g', '2020-01-11T00:00:00Z', 'MESURE_FIN', { mesureId: 'M1' })] },
  { nom: 'agenda', evts: [
    ev('20200112T000000Z_u1_h', '2020-01-12T00:00:00Z', 'INSCRIPTION', { patient: 'P1' }),
    ev('20200113T000000Z_u1_i', '2020-01-13T00:00:00Z', 'NOTE', { patients: ['P1', 'P2'], patientId: 'P2', patient: 'P1' })] }
];

test('Patients de chaque saisie : directs, fusion, mesure, annulation, lot', () => {
  const par = CV.patientsDesSaisies(journaux(), { P9: 'P1' });
  assert.deepEqual(par['20200101T000000Z_u1_a'], ['P1']);
  assert.deepEqual(par['20200104T000000Z_u2_d'], ['P1'], 'fusion : fiche absorbée ramenée à la fiche gardée');
  assert.deepEqual(par['20200111T000000Z_u1_g'], ['P3'], 'fin de mesure : patient de la mesure');
  assert.deepEqual(par['20200105T000000Z_u1_e'], ['P1'], 'annulation : patient de la saisie annulée');
  assert.deepEqual(par['20200103T000000Z_u1_c'].sort(), ['P2', 'P3']);
  assert.equal(par['20200103T000000Z_u1_c.00002'], undefined, 'réglage du lot : aucun patient');
});

test('Données échues : dernière activité, séjour en cours, registre à part', () => {
  const fiches = { P1: { sejours: [{ sortie: '2020-02-01' }] }, P2: { sejours: [{ entree: '2020-01-03' }] }, P3: { sejours: [] } };
  const js = journaux(), par = CV.patientsDesSaisies(js, {}), dates = {};
  js.forEach((j) => CV.deplier(j.evts).forEach((e) => { dates[e.id] = e.at; }));
  const act = CV.activites(fiches, [{ patientId: 'P3', debut: 1, fin: Date.parse('2020-01-11T00:00:00Z') }], par, dates, {});
  assert.equal(act.activite.P2, Infinity, 'séjour en cours');
  assert.ok(act.avecMesure.P3);
  const now = Date.parse('2026-12-13T10:00:00Z');
  assert.deepEqual(CV.echus({}, act, fiches, now), [], 'durée non fixée : rien');
  assert.deepEqual(CV.echus({ conservation: { patientsAns: 5 } }, act, fiches, now).map((x) => x.id), ['P1'], 'registre sans durée : patient avec mesure gardé');
  assert.deepEqual(CV.echus({ conservation: { patientsAns: 5, registreAns: 10 } }, act, fiches, now).map((x) => x.id), ['P1'], 'durée du registre plus longue');
  assert.deepEqual(CV.echus({ conservation: { patientsAns: 5, registreAns: 6 } }, act, fiches, now).map((x) => x.id).sort(), ['P1', 'P3']);

  // Instant des saisies en millisecondes (forme réelle des saisies) : pris en compte comme une date ISO
  const actN = CV.activites({ P4: { sejours: [{ sortie: '2015-01-01' }] } }, [], { e1: ['P4'] }, { e1: Date.parse('2024-06-01T00:00:00Z') }, {});
  assert.equal(actN.activite.P4, Date.parse('2024-06-01T00:00:00Z'), 'saisie récente datée en millisecondes');
});

test('Plan : saisies des patients échus supprimées, lot mêlé réécrit, saisie partagée gardée', () => {
  const p = CV.plan(journaux(), ['P1', 'P3'], { P9: 'P1' });
  const ids = p.supprimer.map((x) => x.evt.id).sort();
  assert.deepEqual(ids, ['20200101T000000Z_u1_a', '20200102T000000Z_u1_b', '20200104T000000Z_u2_d', '20200105T000000Z_u1_e', '20200110T000000Z_u1_f', '20200111T000000Z_u1_g', '20200112T000000Z_u1_h']);
  assert.equal(p.reecrire.length, 1);
  assert.deepEqual(p.reecrire[0].garder.map((x) => x.data.patientId || x.data.cle), ['P2', 'x']);
  assert.equal(p.reecrire[0].garder[0].by, 'u1', 'auteur de chaque saisie gardé');
  assert.deepEqual(p.gardees.map((x) => x.id), ['20200113T000000Z_u1_i'], 'saisie qui concerne aussi un patient non échu');
  assert.equal(p.saisies, 8);
  assert.deepEqual(CV.parAgent(p.supprimer), { 'patients/u1': 3, 'patients/u2': 1, 'isocont/u1': 2, 'agenda/u1': 1 });
});

// ------------------------------------------------------------------ Éléments des modules (deuxième étape, 0.105.0)
test('Éléments des modules : dernière activité, répétition, objet exigé, durée non fixée', () => {
  const now = Date.parse('2026-12-13T10:00:00Z'), vieux = Date.parse('2024-06-01T10:00:00Z');
  const e = (id, at, type, data) => ({ id, at, type, by: 'u1', data });
  const js = [{ nom: 'modules/x', evts: [
    e('a1', vieux, 'TRAVAUX', { id: 'T1' }), e('a2', vieux + 864e5, 'TRAVAUX_ETAPE', { demande: 'T1', date: '2024-06-03' }),
    e('b1', vieux, 'TRAVAUX', { id: 'T2' }), e('b2', now - 864e5, 'TRAVAUX_ETAPE', { demande: 'T2' }),
    e('c1', vieux, 'RESERVATION', { id: 'R1', debut: '2027-01-02' }),
    e('d1', vieux, 'RDV', { id: 'V1', debut: vieux, regularite: { type: 'semaine', jours: [1] } }),
    e('d2', vieux, 'RDV', { id: 'V2', debut: vieux, regularite: { type: 'semaine', jours: [1], jusquAu: '2024-12-31' } }),
    e('d3', vieux, 'RDV', { id: 'V3', debut: vieux, regularite: { type: 'aucune' } }),
    e('f1', vieux, 'DOC', { id: 'D1' }), e('f2', vieux, 'DOC', { id: 'D2' }), e('f3', vieux, 'DOC_EFFACE', { doc: 'D2' }),
    e('g1', vieux, 'MESSAGE', { id: 'M1' })] }];
  const decls = [
    { module: 'travaux', categorie: 'organisation', mois: 12, objets: { TRAVAUX: 'id', TRAVAUX_ETAPE: 'demande' } },
    { module: 'vehicules', categorie: 'organisation', mois: 12, objets: { RESERVATION: 'id' } },
    { module: 'agenda', categorie: 'organisation', mois: 12, objets: { RDV: 'id' } },
    { module: 'documents', categorie: 'documents', mois: 12, exige: 'DOC_EFFACE', objets: { DOC: 'id', DOC_EFFACE: 'doc' } },
    { module: 'messagerie', categorie: 'messagerie', mois: 0, objets: { MESSAGE: 'id' } }];
  const r = CV.objetsEchus(js, decls, now);
  assert.deepEqual(r.objets.map((o) => o.module + ':' + o.id).sort(), ['agenda:V2', 'agenda:V3', 'documents:D2', 'travaux:T1'],
    'T2 actif (saisie récente), R1 prévue, V1 répétée sans fin, D1 en usage, messagerie sans durée');
  assert.deepEqual(Object.keys(r.ids).sort(), ['a1', 'a2', 'd2', 'd3', 'f2', 'f3']);
  // Plan : saisies des éléments échus effacées avec ceux des patients
  const p = CV.plan(js, [], {}, r);
  assert.equal(p.saisies, 6);
  assert.equal(p.objets, 4);
  assert.deepEqual(CV.moisCategorie({ conservation: { organisationMois: 24 } }, 'organisation'), 24);
  assert.match(CV.resume({ organisationMois: 24, auditsMois: 18 }), /organisation : 2 ans ; audits : 18 mois ; documents : non fixée/);
});

test('Données du personnel : année civile close, clé calculée, droits de l’année', () => {
  const now = Date.parse('2026-12-13T10:00:00Z');
  const e = (id, at, type, data) => ({ id, at, type, by: 'u1', data });
  const js = [{ nom: 'modules/conges', evts: [
    e('c1', Date.parse('2024-03-01T10:00:00Z'), 'CONGE', { id: 'C1', debut: '2024-03-04', fin: '2024-03-08' }),
    e('c2', Date.parse('2024-03-02T10:00:00Z'), 'CONGE_DECISION', { conge: 'C1' }),
    e('c3', Date.parse('2025-01-10T10:00:00Z'), 'CONGE', { id: 'C2', debut: '2025-01-13', fin: '2025-01-14' }),
    e('d1', Date.parse('2024-01-05T10:00:00Z'), 'DROITS_CONGES', { agent: 'u2', annee: 2024, droits: {} }),
    e('d2', Date.parse('2024-01-05T10:00:00Z'), 'DROITS_CONGES', { agent: 'u2', annee: 2025, droits: {} })] }];
  const decls = [{ module: 'conges', categorie: 'conges', mois: 12, parAnnee: true, objets: { CONGE: 'id', CONGE_DECISION: 'conge',
    DROITS_CONGES: (d) => (d.agent && d.annee ? 'droits|' + d.agent + '|' + d.annee : null) } }];
  const r = CV.objetsEchus(js, decls, now);
  // 2024 close depuis plus de 12 mois : effacée ; 2025 close depuis moins de 12 mois : gardée (droits 2025 aussi)
  assert.deepEqual(r.objets.map((o) => o.id).sort(), ['C1', 'droits|u2|2024']);
  assert.deepEqual(Object.keys(r.ids).sort(), ['c1', 'c2', 'd1']);
  assert.ok(CV.CATEGORIES.filter((c) => c.personnel).map((c) => c.code).join() === 'conges,heures,formations,entretiens');
});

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
  if (activee) await admin.enregistrer('CONFIG', { cle: 'validations', valeur: { etats: { 'effacement-donnees': { etat: 'avis', date: aujourdhui, auteur: 'Admin (fictif)', reference: 'Avis du délégué (fictif)' } } } });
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

test('Désactivée, ou anomalie d’intégrité : rien n’est effacé', async () => {
  const { admin } = await donnees(false);
  const r = admin.donneesEchues(plusTard);
  assert.deepEqual(r.patients.map((x) => x.id).sort(), ['P1', 'P3'], 'la liste des données échues reste consultable');
  await assert.rejects(() => admin.effacerEchues({ maintenant: plusTard }), /désactivée/);
});

test('Effacement pendant les lectures de fond : aucune fausse alerte d’intégrité (0.148.0)', async () => {
  // Dossier réseau : la liste des fichiers arrive peu à peu, un fichier retiré entre-temps ne s'ouvre plus
  const lire = Fichier.prototype.getFile, lister = Repertoire.prototype.values, retirer = Repertoire.prototype.removeEntry;
  Fichier.prototype.getFile = async function () { if (this.retire) throw Object.assign(new Error('introuvable'), { name: 'NotFoundError' }); return lire.call(this); };
  Repertoire.prototype.values = async function* () { for (const v of [...this.e.values()]) { yield v; if (v.kind === 'file') await new Promise((ok) => setTimeout(ok, 1)); } };
  Repertoire.prototype.removeEntry = async function (n) { const x = this.e.get(n); await retirer.call(this, n); x.retire = true; };
  try { for (let essai = 0; essai < 4; essai++) {
    const { admin } = await donnees(true);
    let fini = false;
    // Lectures de fond serrées, dont une déjà en cours au départ
    const fond = (async () => { while (!fini) { await admin.synchroniser({ fond: true }); await new Promise((ok) => setTimeout(ok, essai)); } })();
    try {
      await admin.enregistrer('PATIENT', { patientId: 'P2', prenom: 'Essai (fictif)' });
      const res = await admin.effacerEchues({ maintenant: plusTard });
      assert.equal(res.patients, 2);
      assert.equal(admin.anomaliesIntegrite(), false, JSON.stringify(admin.integrite));
    } finally { fini = true; await fond; }
    await admin.synchroniser(); await admin.verifierIntegrite();
    assert.equal(admin.anomaliesIntegrite(), false, JSON.stringify(admin.integrite));
    assert.deepEqual(Object.keys(admin.etat.patients).sort(), ['P2']);
  } } finally { Fichier.prototype.getFile = lire; Repertoire.prototype.values = lister; Repertoire.prototype.removeEntry = retirer; }
});

test('Effacement : archive chiffrée, fichiers supprimés, lot réécrit, aucune alerte d’intégrité, dossier de secours', async () => {
  const { racine, admin } = await donnees(true);
  const secours = new Repertoire('Secours');
  await admin.dossier.synchroniserAvec(new Dossier(secours, 'reseau'));
  const avant = tousFichiers(racine).filter((c) => /evenements\//.test(c)).length;
  const r0 = admin.donneesEchues(plusTard);
  assert.equal(r0.plan.reecrire.length, 1);
  await assert.rejects(() => admin.effacerEchues({ maintenant: plusTard, attendu: r0.plan.saisies + 1 }), /changé/);
  const res = await admin.effacerEchues({ maintenant: plusTard, attendu: r0.plan.saisies });
  assert.equal(res.patients, 2);
  assert.equal(res.reecrits, 1);
  assert.ok(res.code && res.archive);
  // Mémoire et contrôle d'intégrité
  assert.deepEqual(Object.keys(admin.etat.patients).sort(), ['P2']);
  assert.equal(admin.anomaliesIntegrite(), false, JSON.stringify(admin.integrite));
  const marque = admin.evts.filter((e) => e.type === 'INTEGRITE' && e.data.effacement)[0];
  assert.equal(marque.data.effacement.fichiers.length, res.fichiers);
  assert.match(marque.data.effacement.fichiers[0].empreinte, /^[0-9a-f]{64}$/);
  // Fichiers : saisies de P1 et ancien lot supprimés, lot réécrit et prise d'acte ajoutés
  const apres = tousFichiers(racine).filter((c) => /evenements\//.test(c)).length;
  assert.equal(apres, avant - res.fichiers + 2);
  // Archive : relisible avec le code, contient les saisies de P1
  const brut = await admin.lireExport(res.archive);
  const archive = JSON.parse(new TextDecoder().decode(brut));
  await assert.rejects(() => Session.ouvrirArchiveEffacement(archive, 'AAAA-BBBB-CCCC-DDDD-EEEE'), /incorrect/);
  const contenu = await Session.ouvrirArchiveEffacement(archive, res.code);
  assert.deepEqual(contenu.patients.sort(), ['P1', 'P3']);
  assert.ok(JSON.stringify(contenu.journaux).includes('ALPHA (fictif)'));
  assert.ok(!JSON.stringify(archive).includes('ALPHA'), 'archive chiffrée');
  // Les exports purgés ne touchent jamais l'archive
  assert.deepEqual(globalThis.SIC.exportsRangement ? globalThis.SIC.exportsRangement.exportsAPurger([{ chemin: res.archive, modifieLe: 0 }], 1, Date.now()) : require('../app/js/exports-rangement.js').exportsAPurger([{ chemin: res.archive, modifieLe: 0 }], 1, Date.now()), []);
  // Autre poste : se connecte sans alerte, ne voit plus les patients échus
  const autre = new Session(new Dossier(racine, 'reseau'));
  await autre.chargerCoffre(); await autre.connexionMotDePasse('admin', 'mot de passe solide');
  assert.deepEqual(Object.keys(autre.etat.patients).sort(), ['P2']);
  await autre.verifierIntegrite();
  assert.equal(autre.anomaliesIntegrite(), false, JSON.stringify(autre.integrite));
  // Dossier de secours : fichiers effacés retirés des deux côtés, jamais recopiés
  const sync = await admin.dossier.synchroniserAvec(new Dossier(secours, 'reseau'));
  assert.ok(sync.effaces >= res.fichiers);
  const noms = new Set(marque.data.effacement.fichiers.map((f) => f.id + '.enc'));
  assert.equal(tousFichiers(secours).filter((c) => noms.has(c.split('/').pop())).length, 0);
  assert.equal(tousFichiers(racine).filter((c) => noms.has(c.split('/').pop())).length, 0);
  // Copie de sauvegarde restaurée : marques reprises, saisies effacées non remises
  const copie = await admin.dossier.copieComplete();
  assert.equal(copie.effacements.length, 1);
  copie.fichiers.push({ chemin: 'modules/patients/evenements/2026/01/01/' + [...noms][0], contenu: C.b64(new Uint8Array([1, 2, 3])) });
  const neuf = new Repertoire('Restauration');
  await new Dossier(neuf, 'reseau').restaurerCopie(copie);
  assert.equal(tousFichiers(neuf).filter((c) => noms.has(c.split('/').pop())).length, 0);
});

test('Lot écrit aujourd’hui avec des saisies anciennes (démonstration, import) : compté par les dates de ses saisies', async () => {
  const { admin } = await donnees(true);
  const vieux = Date.now() - 800 * 864e5;
  await admin.enregistrerLot([
    { type: 'PATIENT', at: vieux, data: { patientId: 'P4', nom: 'DELTA (fictif)', service: 'U1' } },
    { type: 'SEJOUR', at: vieux, data: { patientId: 'P4', sejourId: 'S4', entree: '2024-01-01', sortie: new Date(vieux + 20 * 864e5).toISOString().slice(0, 10), service: 'U1' } }], { libelle: 'Ancien (fictif)' });
  assert.ok(admin.donneesEchues().patients.some((x) => x.id === 'P4'), 'patient sorti il y a plus de deux ans échu dès aujourd’hui');
});
