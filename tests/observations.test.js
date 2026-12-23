// SPDX-License-Identifier: EUPL-1.2
// Observations médicales et bons somatiques : droits, saisies, rectificatif, suivi somatique, liens (0.139.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const P = (require('../app/js/module-isocont.js'), require('../app/js/module-prescriptions.js')), O = require('../app/js/module-observations.js'), S = require('../app/js/module-secours.js');
const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const ACTIF = { validations: { etats: { observations: ETAT, prescriptions: ETAT, 'secours-dpi': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] };
let n = 0;
const ms = (x) => new Date(x).getTime(), T1 = '2026-12-22T10:00';
const K = { patientId: 'P1', sejour: 'S1', service: 'U1', pole: 'PSM', nom: 'Agent (fictif)' };
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data: Object.assign({}, K, data) });
const obs = (le, o, by) => ev(le, by || 'med', 'OBSERVATION', Object.assign({ id: 'O1', heure: le, nature: 'Évolution', codeNature: 'OBS-EVO', texte: 'Apaisé (fictif)' }, o));
const bon = (le, o) => ev(le, 'ide', 'BON_SOMATIQUE', Object.assign({ id: 'B1', heure: le, motif: 'Malaise', delai: 'jour', texte: 'Pâleur (fictif)' }, o));
const sur = (x, le, by, type, o) => ev(le, by, type, Object.assign({ id: x.data.id, saisie: x.id, heure: le }, o));
const essai = (evts, le, type, data, id, roles, config) => O.controler(type, Object.assign({}, K, data), { compte: { id: id || 'med', roles: roles || ['MEDECIN'], services: ['U1'] }, etat: O.reduire(evts), config: config || ACTIF, maintenant: ms(le) });
const IDE = ['IDE'];

test('Observation : médecins seulement, jamais l’administrateur ; nature, texte et heure exigés ; livrée désactivée', () => {
  const d = obs(T1).data;
  essai([], T1, 'OBSERVATION', d); essai([], T1, 'OBSERVATION', d, 'x', ['MEDECIN_CHEF_POLE']);
  ['IDE', 'AS', 'CADRE', 'ADMIN'].forEach((r) => assert.throws(() => essai([], T1, 'OBSERVATION', d, 'x', [r]), /médecins/));
  assert.throws(() => essai([], T1, 'OBSERVATION', d, 'med', null, {}), /désactivée/);
  const refus = (o, r) => assert.throws(() => essai([], T1, 'OBSERVATION', Object.assign({}, d, o)), r);
  refus({ nature: ' ' }, /nature/); refus({ texte: ' ' }, /Écrivez/); refus({ heure: '' }, /date/); refus({ heure: '2026-12-22T11:00' }, /à venir/); refus({ heure: '2026-12-01T11:00' }, /7 jours/); refus({ heure: '2026-12-32T09:00' }, /date/);
  assert.deepEqual(SIC.validations.catalogue().filter((f) => f.module === 'observations').map((f) => [f.code, f.existante]), [['observations', false]]);
  assert.ok(['IDE', 'AS', 'CADRE', 'MEDECIN'].every((r) => O.droits.peut([r], O.LECTURE, ACTIF)) && !O.droits.peut(['SECRETAIRE'], O.LECTURE, ACTIF));
});

test('Rectificatif : réservé à l’auteur, texte d’origine gardé ; un autre médecin ne signale qu’une erreur de patient', () => {
  const a = obs(T1), k = { id: 'O1', saisie: a.id }, t = '2026-12-22T11:00', type = 'OBSERVATION_RECTIFICATIF';
  essai([a], t, type, Object.assign({ motif: 'Information inexacte', texte: 'Anxieux (fictif)' }, k));
  assert.throws(() => essai([a], t, type, Object.assign({ texte: 'x' }, k)), /motif/);
  essai([a], t, type, Object.assign({ texte: 'x' }, k), 'med', null, Object.assign({ observations: { '*': { motifRectificatif: false } } }, ACTIF));
  assert.throws(() => essai([a], t, type, Object.assign({ motif: 'Information inexacte', texte: 'x' }, k), 'autre'), /auteur/);
  essai([a], t, type, Object.assign({ motif: O.PATIENT }, k), 'autre');
  const lu = O.reduire([a, sur(a, t, 'med', type, { motif: 'Information inexacte', texte: 'Anxieux (fictif)' })]).observations.O1;
  assert.equal(lu.texte, 'Apaisé (fictif)'); assert.equal(lu.rectificatifs[0].texte, 'Anxieux (fictif)'); assert.equal(lu.ecartee, false);
  assert.equal(O.reduire([a, sur(a, t, 'autre', type, { motif: O.PATIENT })]).observations.O1.ecartee, true);
  assert.equal(O.reduire([a, sur(a, t, 'autre', type, { motif: O.PATIENT, patientId: 'P2' })]).observations.O1.ecartee, false, 'autre fiche : sans effet');
});

test('Bon somatique : émis par un infirmier ou un médecin, pris en charge et conclu par un médecin, clos une seule fois', () => {
  const b = bon(T1), k = { id: 'B1', saisie: b.id }, t = '2026-12-22T11:00';
  essai([], T1, 'BON_SOMATIQUE', b.data, 'ide', IDE); essai([], T1, 'BON_SOMATIQUE', b.data);
  assert.throws(() => essai([], T1, 'BON_SOMATIQUE', b.data, 'as', ['AS']), /rôle/);
  assert.throws(() => essai([], T1, 'BON_SOMATIQUE', Object.assign({}, b.data, { delai: 'demain' }), 'ide', IDE), /délai/);
  assert.throws(() => essai([], T1, 'BON_SOMATIQUE', Object.assign({}, b.data, { texte: '' }), 'ide', IDE), /observez/);
  essai([], T1, 'BON_SOMATIQUE', Object.assign({}, b.data, { texte: '' }), 'ide', IDE, Object.assign({ observations: { U1: { descriptionObligatoire: false } } }, ACTIF));
  assert.throws(() => essai([], T1, 'BON_SOMATIQUE', b.data, 'ide', IDE, Object.assign({ observations: { U1: { bons: false } } }, ACTIF)), /pas ouverts/);
  ['BON_SOMATIQUE_PRISE', 'BON_SOMATIQUE_CONCLUSION'].forEach((y) => assert.throws(() => essai([b], t, y, Object.assign({ texte: 'x', heure: t }, k), 'ide', IDE), /médecins/));
  essai([b], t, 'BON_SOMATIQUE_PRISE', k);
  const p = sur(b, t, 'med', 'BON_SOMATIQUE_PRISE');
  assert.throws(() => essai([b, p], t, 'BON_SOMATIQUE_PRISE', k), /déjà pris/); essai([b, p], t, 'BON_SOMATIQUE_PRISE', k, 'autre');
  assert.throws(() => essai([b], t, 'BON_SOMATIQUE_CONCLUSION', Object.assign({ heure: t }, k)), /conclusion/);
  assert.throws(() => essai([b], t, 'BON_SOMATIQUE_CONCLUSION', Object.assign({ texte: 'x', heure: '2026-12-22T09:00' }, k)), /avant la demande/);
  assert.throws(() => essai([b], t, 'BON_SOMATIQUE_ANNULATION', Object.assign({ motif: 'Doublon' }, k), 'ide2', IDE), /auteur/);
  assert.throws(() => essai([b], t, 'BON_SOMATIQUE_ANNULATION', k, 'ide', IDE), /motif/); essai([b], t, 'BON_SOMATIQUE_ANNULATION', Object.assign({ motif: 'Doublon' }, k), 'ide', IDE);
  const fin = sur(b, t, 'med', 'BON_SOMATIQUE_CONCLUSION', { texte: 'Hypotension orthostatique (fictif)' }), st = O.reduire([b, p, fin, sur(b, '2026-12-22T12:00', 'ide', 'BON_SOMATIQUE_ANNULATION', { motif: 'Doublon' })]);
  assert.equal(O.statut(st.bons.B1), 'conclu', 'la première clôture l’emporte');
  assert.throws(() => essai([b, p, fin], '2026-12-22T12:00', 'BON_SOMATIQUE_ANNULATION', Object.assign({ motif: 'Doublon' }, k)), /déjà conclu/);
});

test('Bons : urgents d’abord, puis les plus anciens', () => {
  const st = O.reduire([bon('2026-12-22T08:00', { id: 'A', delai: 'routine' }), bon('2026-12-22T09:00', { id: 'B' }), bon('2026-12-22T08:30', { id: 'C' }), bon(T1, { id: 'D', delai: 'urgent' })]);
  assert.deepEqual(O.parUrgence(O.bonsDe(st, 'P1', 'S1')).map((b) => b.id), ['D', 'C', 'B', 'A']);
});

test('Suivi somatique : examen d’entrée du séjour, antécédents gardés d’un séjour à l’autre, avis et réévaluation du séjour', () => {
  const evts = [obs('2026-12-20T10:00', { codeNature: O.EXAMEN_ENTREE, nature: 'Examen somatique d’entrée' }), ev('2026-12-20T10:30', 'med', 'REPERES_SOMATIQUES', { antecedents: 'Asthme (fictif)', avis: 'Pneumologie (fictif)', reevaluation: '2026-12-21' })], st = O.reduire(evts), t = ms(T1);
  const x = O.somatique(st, ['P1'], 'S1', t), y = O.somatique(st, ['P1'], 'S2', t);
  assert.equal(x.examen.id, 'O1'); assert.equal(x.avis, 'Pneumologie (fictif)'); assert.equal(x.retard, true);
  assert.equal(y.examen, null); assert.equal(y.antecedents, 'Asthme (fictif)'); assert.equal(y.avis, ''); assert.equal(y.reevaluation, '');
  assert.throws(() => essai([], T1, 'REPERES_SOMATIQUES', { antecedents: 'x' }, 'ide', IDE), /médecins/); assert.throws(() => essai([], T1, 'REPERES_SOMATIQUES', { reevaluation: '2026-02-30' }), /valide/);
});

test('Changements de traitement : prescriptions médicales seulement, regroupés par médecin à moins d’une heure', () => {
  const rx = (id, le, o) => ({ v: 1, id: 'r' + id, at: new Date(le).toISOString(), by: 'med', type: 'PRESCRIPTION', data: Object.assign({ id, patientId: 'P1', sejour: 'S1', service: 'U1', nom: 'Dr A (fictif)', origine: 'medicale', categorie: 'traitement', liste: 'traitements', element: 'T1', libelle: 'Produit ' + id + ' (fictif)', debut: le, voie: 'PO', rythme: { type: 'heures', heures: ['08:00'] } }, o) });
  const arret = { v: 1, id: 'ra', at: new Date('2026-12-22T14:00').toISOString(), by: 'med', type: 'PRESCRIPTION_ETAT', data: { id: 'A', patientId: 'P1', saisie: 'rA', etat: 'arretee', motif: 'Fini (fictif)', nom: 'Dr A (fictif)' } };
  const st = P.reduire([rx('A', '2026-12-22T09:00'), rx('B', '2026-12-22T09:20'), rx('C', '2026-12-22T09:30', { origine: 'propre' }), arret]);
  const l = SIC.modules.lire('prescriptions.changements', st, { patients: ['P1'], sejour: 'S1' }), g = O.regrouper(l);
  assert.deepEqual(g.map((x) => x.l.map((y) => y.id + ' ' + y.quoi)), [['A arrêtée'], ['A nouvelle', 'B nouvelle']]);
  assert.equal(g[0].l[0].detail, 'motif : Fini (fictif)');
  assert.deepEqual(SIC.modules.lire('prescriptions.changements', st, { patients: ['P2'] }), []);
});

test('Réglages : service, sinon établissement, sinon proposés ; onglets des bons masqués s’ils sont fermés partout ; cadre limité à ses services', () => {
  assert.equal(O.options({}, 'U1').motifs.length, O.MOTIFS_BON.length);
  const c = { observations: { '*': { bons: false, natures: [{ libelle: 'Visite (fictif)' }] }, U2: { bons: true } } };
  assert.equal(O.options(c, 'U1').bons, false); assert.equal(O.options(c, 'U2').bons, true); assert.deepEqual(O.options(c, 'U2').natures, [{ code: '', libelle: 'Visite (fictif)' }]);
  assert.equal(O.bonsOuverts(c), true); assert.equal(O.bonsOuverts({ observations: { '*': { bons: false } } }), false);
  const cadre = O.contrat.reglages.cadre.observations;
  assert.equal(cadre({}, { U1: { bons: false } }, { services: ['U1'] }), true); assert.equal(cadre({}, { '*': { bons: false } }, { services: ['U1'] }), false);
});

test('Transmissions et secours : bon rattaché à sa transmission sans son contenu ; reprise dans le DPI', () => {
  const b = bon(T1, { transmission: 'TC1' }), st = O.reduire([obs(T1, { conf: { tiers: true } }), b, sur(b, '2026-12-22T11:00', 'med', 'BON_SOMATIQUE_CONCLUSION', { texte: 'RAS (fictif)' }), obs('2026-12-20T10:00', { id: 'O0' })]);
  assert.deepEqual(SIC.modules.lire('observations.deTransmission', st, { transmissions: ['TC1'] }).map((x) => Object.assign({}, x)), [{ id: 'B1', transmission: 'TC1', motif: 'Malaise', delai: 'Dans la journée', statut: 'Conclu' }]);
  const r = O.aReprendre(st, { service: 'U1', debut: '2026-12-22T09:00', fin: '' });
  assert.deepEqual(r.map((x) => [x.type, x.qui]), [['Observation médicale', 'med'], ['Bon somatique', 'soin']]);
  assert.match(r[0].detail, /donnée de tiers/); assert.match(r[1].detail, /Conclusion .*RAS/);
  assert.equal(O.aReprendre(st, { service: 'U2', debut: '2026-12-22T09:00', fin: '' }).length, 0);
  assert.ok(S.MODULES.some((m) => m.id === 'observations' && m.defaut === 'incident'));
});
