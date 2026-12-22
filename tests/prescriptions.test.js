// SPDX-License-Identifier: EUPL-1.2
// Prescriptions et surveillance : listes séparées et ordonnance du patient (0.132.0). Données fictives ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const L = require('../app/js/listes-soins.js'), P = require('../app/js/module-prescriptions.js'), csv = require('../app/js/csv.js'), X = require('../app/js/xlsx.js');
const ACTIF = { validations: { etats: { prescriptions: { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' } } } };
let n = 0;
const ev = (by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(Date.UTC(2026, 11, 20, 8, n)).toISOString(), by, type, data });
const agent = (...roles) => ({ id: roles.join('-'), roles, services: ['U1'] });
const LISTES = [
  ev('a', 'PRESCRIPTIONS_LISTE', { liste: 'traitements', service: '*', mode: 'ajouter', elements: [
    { code: 'T1', dci: 'Paracétamol', dosage: 'cp 1 g', voies: ['PO'], quantite: '1', unite: 'cp', ide: true }, { code: 'T2', dci: 'Loxapine', dosage: 'sol. inj. 50 mg/2 ml', voies: 'IM' },
    { code: 'T3', dci: 'Quétiapine', dosage: 'cp LP 50 mg', voies: 'PO, SNG', entier: 'oui' }, { code: 'T4', dci: 'Chlorure de sodium 0,9 %', dosage: 'poche 500 ml', voies: 'IV' }] }),
  ev('a', 'PRESCRIPTIONS_LISTE', { liste: 'dm', service: '*', mode: 'ajouter', elements: [{ code: 'D1', libelle: 'Compresses stériles', categorie: 'compresses' }] }),
  ev('a', 'PRESCRIPTIONS_LISTE', { liste: 'soins', service: '*', mode: 'ajouter', elements: [{ code: 'S1', libelle: 'Pansement', qui: 'ide', dm: true }, { code: 'S2', libelle: 'Aide à la toilette', qui: 'as' }, { code: 'S3', libelle: 'Sondage', qui: 'med' }] }),
  ev('a', 'PRESCRIPTIONS_LISTE', { liste: 'examens', service: '*', mode: 'ajouter', elements: [{ code: 'E1', libelle: 'Ionogramme', type: 'Biologie', qui: 'proto' }, { code: 'E2', libelle: 'Échographie', qui: 'med' }] })
];
const rx = (o) => Object.assign({ id: 'R1', patientId: 'P1', sejour: 'S1', service: 'U1', categorie: 'traitement', liste: 'traitements', element: 'T1', libelle: 'Paracétamol', dosage: 'cp 1 g', voie: 'PO', quantite: '1', unite: 'cp', origine: 'medicale', rythme: { type: 'heures', heures: ['20:00', '08:00'] }, debut: '2026-12-22T08:00' }, o);
const soin = (o) => rx(Object.assign({ categorie: 'soin', liste: 'soins', element: 'S1', libelle: 'Pansement', origine: 'propre', dm: [{ code: 'D1', libelle: 'Compresses stériles' }] }, o));
const ctx = (compte, etat, config) => ({ compte, etat: etat || P.reduire(LISTES), config: config || ACTIF });

test('Listes : traitements et dispositifs médicaux séparés (code, fichier), portée du service, retrait', () => {
  const st = P.reduire(LISTES.concat([ev('c', 'PRESCRIPTIONS_LISTE', { liste: 'dm', service: 'U1', mode: 'ajouter', elements: [{ code: 'D2', libelle: 'Bande' }, { code: 'D1', libelle: 'Compresses du service' }] })]));
  assert.deepEqual(L.elements(st.listes, 'dm', 'U1').map((x) => x.libelle), ['Bande', 'Compresses du service']);
  assert.deepEqual(L.elements(st.listes, 'dm', 'U2').map((x) => x.libelle), ['Compresses stériles']);
  assert.throws(() => L.controler(st.listes, { liste: 'traitements', service: '*', mode: 'ajouter', elements: [{ code: 'd1', dci: 'X' }] }), /restent séparés/);
  assert.throws(() => L.controler(st.listes, { liste: 'dm', service: '*', mode: 'ajouter', elements: [{ code: 'T1', libelle: 'X' }] }), /Traitements/);
  assert.equal(L.autreListe('traitements', ['Code', 'Dispositif médical', 'Catégorie']), 'dm');
  assert.equal(L.autreListe('dm', ['Code', 'DCI', 'Voies']), 'traitements');
  assert.equal(L.autreListe('dm', ['Code', 'Libellé']), null);
  const st2 = P.reduire(LISTES.concat([ev('c', 'PRESCRIPTIONS_LISTE', { liste: 'dm', service: 'U1', mode: 'retrait', codes: ['D1'] })]));
  assert.equal(L.elements(st2.listes, 'dm', 'U1').length, 0);
  assert.equal(L.elements(st2.listes, 'dm', '*').length, 1);
});

test('Tableur : aller-retour identique, rejets expliqués, remplacement', async () => {
  const st = P.reduire(LISTES);
  for (const l of L.LISTES) {
    const els = L.elements(st.listes, l.code, '*'), lignes = X.lireCSV(csv.ecrire(L.versLignes(l.code, els)));
    const r = L.lireTableau(l.code, lignes, 0, L.reconnaitre(l.code, lignes[0]), els, {});
    assert.equal(r.rejets.length, 0); assert.equal(r.inchanges, els.length, l.code); assert.equal(r.modifies + r.nouveaux, 0);
  }
  const lignes = [['Livret (fictif)'], ['Référence', 'Dénomination', 'Forme', 'Voie d’administration'], ['N1', 'Médicament A (fictif)', 'cp', 'per os'], ['N1', 'Médicament B (fictif)', '', 'IV'], ['', 'Sans code', '', ''], ['N3', 'C', '', 'lunaire'], ['D1', 'Compresses', '', '']];
  const t = L.ligneTitres(lignes, 'traitements'), c = L.reconnaitre('traitements', lignes[t]);
  assert.equal(t, 1); assert.deepEqual(c, { code: 0, dci: 1, dosage: 2, voies: 3 });
  const r = L.lireTableau('traitements', lignes, t, c, L.elements(st.listes, 'traitements', '*'), L.codesPris(st.listes, 'traitements'));
  assert.deepEqual(r.elements.map((x) => x.code), ['N1']); assert.deepEqual(r.elements[0].voies, ['PO']);
  assert.deepEqual(r.rejets.map((x) => x.ligne), [4, 5, 6, 7]);
  assert.match(r.rejets[3].raison, /Dispositifs médicaux/); assert.deepEqual(r.absents.sort(), ['T1', 'T2', 'T3', 'T4']);
  const st2 = P.reduire(LISTES.concat([ev('a', 'PRESCRIPTIONS_LISTE', { liste: 'traitements', service: '*', mode: 'remplacer', elements: r.elements })]));
  assert.deepEqual(L.elements(st2.listes, 'traitements', '*').map((x) => x.code), ['N1']);
});

test('Listes : établissement réservé à l’administrateur, service au cadre du service ; préparées avant l’activation', () => {
  const d = (service) => ({ liste: 'dm', service, mode: 'ajouter', elements: [{ code: 'D9', libelle: 'X' }] });
  P.controler('PRESCRIPTIONS_LISTE', d('*'), ctx(agent('ADMIN'), null, {}));
  P.controler('PRESCRIPTIONS_LISTE', d('U1'), ctx(agent('CADRE'), null, {}));
  assert.throws(() => P.controler('PRESCRIPTIONS_LISTE', d('*'), ctx(agent('CADRE'))), /administrateur/);
  assert.throws(() => P.controler('PRESCRIPTIONS_LISTE', d('U2'), ctx(agent('CADRE'))), /ce service/);
});

test('Qui prescrit : médecin seul pour une prescription médicale, même si l’accès est coché à un autre rôle fourni', () => {
  P.controler('PRESCRIPTION', rx(), ctx(agent('MEDECIN')));
  for (const r of ['IDE', 'AS', 'CADRE', 'ADMIN']) assert.throws(() => P.controler('PRESCRIPTION', rx(), ctx(agent(r))), /médecin|prescrire/, r);
  const cfg = Object.assign({ roles: { IDE: { accesModules: { prescriptions: ['prescriptions.medecin'] } }, INTERNE: { libelle: 'Interne', accesModules: { prescriptions: ['prescriptions.medecin'] } } } }, ACTIF);
  assert.throws(() => P.controler('PRESCRIPTION', rx(), ctx(agent('IDE'), null, cfg)), /prescrire/);
  P.controler('PRESCRIPTION', rx(), ctx(agent('INTERNE'), null, cfg));
  assert.throws(() => P.controler('PRESCRIPTION', rx(), ctx(agent('MEDECIN'), null, {})), /désactivée/);
});

test('IDE et AS : liste IDE, rôle propre, protocole avec référence ; hors liste réservé au médecin', () => {
  const ide = ctx(agent('IDE')), as = ctx(agent('AS'));
  P.controler('PRESCRIPTION', rx({ origine: 'liste' }), ide);
  assert.throws(() => P.controler('PRESCRIPTION', rx({ origine: 'liste', element: 'T2', libelle: 'Loxapine', voie: 'IM' }), ide), /réservée au médecin/);
  assert.throws(() => P.controler('PRESCRIPTION', rx({ origine: 'protocole', element: 'T2', libelle: 'Loxapine', voie: 'IM' }), ide), /protocole/);
  P.controler('PRESCRIPTION', rx({ origine: 'protocole', protocole: 'PRO-1 (fictif)', element: 'T2', libelle: 'Loxapine', voie: 'IM' }), ide);
  P.controler('PRESCRIPTION', soin(), ide);
  assert.throws(() => P.controler('PRESCRIPTION', soin(), as), /médecin/);
  P.controler('PRESCRIPTION', soin({ element: 'S2', libelle: 'Aide à la toilette' }), as);
  assert.throws(() => P.controler('PRESCRIPTION', soin({ element: 'S3', libelle: 'Sondage' }), ide), /médecin/);
  const ex = (o) => rx(Object.assign({ categorie: 'examen', liste: 'examens', element: 'E1', libelle: 'Ionogramme', rythme: { type: 'une' }, origine: 'protocole', protocole: 'PRO-2' }, o));
  P.controler('PRESCRIPTION', ex(), ide);
  assert.throws(() => P.controler('PRESCRIPTION', ex({ element: 'E2', libelle: 'Échographie' }), ide), /médecin/);
  assert.throws(() => P.controler('PRESCRIPTION', rx({ element: '', origine: 'liste' }), ide), /médecin/);
  P.controler('PRESCRIPTION', rx({ element: '', libelle: 'Produit hors liste' }), ctx(agent('MEDECIN')));
});

test('Contenu : voie de la liste, ne pas écraser, quantité, rythme, dates ; indication réglable', () => {
  const m = ctx(agent('MEDECIN')), ko = (o, re) => assert.throws(() => P.controler('PRESCRIPTION', rx(o), m), re);
  ko({ voie: 'IM' }, /Voie non prévue/); ko({ element: 'T3', libelle: 'Quétiapine', ecraser: true }, /écrasé/); ko({ quantite: 'deux' }, /quantité/); ko({ quantite: '0' }, /quantité/); ko({ unite: '' }, /unité/);
  ko({ rythme: {} }, /rythme/); ko({ rythme: { type: 'heures', heures: ['25:00'] } }, /heure/); ko({ rythme: { type: 'toutes', intervalle: 0 } }, /entier/); ko({ rythme: { type: 'continu' } }, /continu/);
  ko({ debut: '2026-02-31T08:00' }, /début/); ko({ fin: '2026-12-22T07:00' }, /avant le début/); ko({ libelle: 'Autre' }, /libellé/); ko({ liste: 'dm', element: 'D1', libelle: 'Compresses stériles' }, /catégorie/);
  ko({ rythme: { type: 'besoin' } }, /indication/);
  assert.match(P.resume(P.lire(rx({ quantite: '25', unite: 'goutte' }))), /^25 gouttes · chaque jour/); assert.match(P.resume(P.lire(rx({ quantite: '1,5', unite: 'sachet' }))), /^1,5 sachet ·/);
  P.controler('PRESCRIPTION', rx({ quantite: '0,5', rythme: { type: 'besoin' } }), ctx(agent('MEDECIN'), null, Object.assign({ prescriptions: { obligatoires: { indication: false } } }, ACTIF)));
});

test('Perfusion : conversions simples du débit prescrit, voie de perfusion exigée', () => {
  const d = P.debit({ poche: 500, mode: '24h', valeur: 1500, materiel: 'gravite', gouttes: 20 });
  assert.equal(d.mlh, 62.5); assert.equal(d.gouttes, 21); assert.equal(d.dureePoche, 8);
  assert.match(d.formule, /÷ 24 h = 62,5 ml\/h/);
  assert.equal(P.debit({ poche: 1000, mode: 'duree', valeur: 12, materiel: 'pompe' }).gouttes, null);
  assert.equal(P.debit({ poche: 500, mode: 'debit', valeur: 0 }), null);
  const p = { element: 'T4', libelle: 'Chlorure de sodium 0,9 %', voie: 'IV', quantite: '', unite: '', rythme: { type: 'continu' }, perfusion: { poche: '500', mode: 'debit', valeur: '62,5', gouttes: 20 } };
  P.controler('PRESCRIPTION', rx(p), ctx(agent('MEDECIN')));
  assert.throws(() => P.controler('PRESCRIPTION', rx(Object.assign({}, p, { perfusion: { poche: '500' } })), ctx(agent('MEDECIN'))), /débit/);
  assert.throws(() => P.controler('PRESCRIPTION', rx({ perfusion: { poche: 500, valeur: 50 } }), ctx(agent('MEDECIN'))), /voie de perfusion/);
});

test('Vie d’une prescription : modifiée (versions gardées), suspendue, reprise, arrêtée ; jamais effacée', () => {
  const m = ev('m', 'PRESCRIPTION', rx()), i = ev('i', 'PRESCRIPTION', soin({ id: 'R2', qui: 'ide' })), base = LISTES.concat([m, i]), k = { id: 'R1', saisie: m.id, patientId: 'P1', sejour: 'S1', service: 'U1' };
  const t = Date.parse('2026-12-22T10:00:00');
  let st = P.reduire(base), med = ctx(agent('MEDECIN'), st), ide = ctx(agent('IDE'), st);
  assert.equal(P.statut(st.prescriptions.R1, t), 'cours'); assert.equal(P.statut(st.prescriptions.R1, t - 864e5), 'avenir');
  assert.deepEqual(st.prescriptions.R1.rythme.heures, ['08:00', '20:00']);
  assert.throws(() => P.controler('PRESCRIPTION_ETAT', Object.assign({ etat: 'arretee' }, k), ide), /Seul un médecin/);
  P.controler('PRESCRIPTION_ETAT', Object.assign({}, k, { id: 'R2', saisie: i.id, etat: 'arretee' }), ide);
  assert.throws(() => P.controler('PRESCRIPTION_ETAT', Object.assign({ etat: 'reprise' }, k), med), /pas suspendue/);
  assert.throws(() => P.controler('PRESCRIPTION_ETAT', Object.assign({ etat: 'arretee' }, k), ctx(agent('MEDECIN'), st, Object.assign({ prescriptions: { obligatoires: { motifArret: true } } }, ACTIF))), /motif/);
  st = P.reduire(base.concat([ev('m', 'PRESCRIPTION_MODIFICATION', rx({ quantite: '2', libelle: 'Autre produit' })), ev('m', 'PRESCRIPTION_ETAT', Object.assign({ etat: 'suspendue', motif: 'Examen (fictif)' }, k))]));
  const p = st.prescriptions.R1;
  assert.equal(p.quantite, '2'); assert.equal(p.libelle, 'Paracétamol'); assert.equal(p.versions.length, 1); assert.match(p.versions[0].resume, /^1 cp/); assert.equal(P.statut(p, t), 'suspendue');
  st = P.reduire(base.concat([ev('m', 'PRESCRIPTION_ETAT', Object.assign({ etat: 'arretee' }, k)), ev('m', 'PRESCRIPTION_MODIFICATION', rx({ quantite: '9' })), ev('m', 'PRESCRIPTION_ETAT', Object.assign({ etat: 'reprise' }, k))]));
  assert.equal(P.statut(st.prescriptions.R1, t), 'arretee'); assert.equal(st.prescriptions.R1.quantite, '1');
  assert.throws(() => P.controler('PRESCRIPTION_MODIFICATION', rx({ saisie: m.id }), ctx(agent('MEDECIN'), st)), /arrêtée/);
  assert.equal(P.dePatient(st, ['P0', 'P1'], 'S1').length, 2);
});

test('Livré désactivé, dans l’onglet Validations ; module masqué', () => {
  const V = SIC.validations, f = V.catalogue().find((x) => x.code === 'prescriptions');
  assert.equal(f.categorie, 'clinique'); assert.deepEqual(f.modules, ['prescriptions']); assert.equal(V.actif({}, 'prescriptions'), false); assert.equal(V.actif(ACTIF, 'prescriptions'), true);
});

test('Lecture du journal : prescription médicale ou arrêt écrits sans en avoir le droit écartés ; pas d’annulation au journal', () => {
  const m = ev('m', 'PRESCRIPTION', rx()), i = ev('i', 'PRESCRIPTION', soin({ id: 'R2' })), t = (id) => [m, i].find((x) => x.id === id), d = (type, data, role) => P.droitSaisie(type, data, [role], ACTIF, t);
  assert.equal(d('PRESCRIPTION', m.data, 'MEDECIN'), true); assert.equal(d('PRESCRIPTION', m.data, 'IDE'), false); assert.equal(d('PRESCRIPTION', i.data, 'IDE'), true);
  assert.equal(d('PRESCRIPTION', rx({ origine: 'inconnue' }), 'IDE'), false);
  assert.equal(d('PRESCRIPTION_ETAT', { id: 'R1', saisie: m.id, etat: 'arretee' }, 'IDE'), false);
  assert.equal(d('PRESCRIPTION_ETAT', { id: 'R1', saisie: i.id, etat: 'arretee' }, 'IDE'), false);   // vise une autre saisie
  assert.equal(d('PRESCRIPTION_ETAT', { id: 'R2', saisie: i.id, etat: 'arretee' }, 'IDE'), true);
  P.TYPES_PATIENT.concat(P.TYPES_PLAN).forEach((x) => assert.ok(P.contrat.saisies.sansAnnulation.includes(x)));
});
