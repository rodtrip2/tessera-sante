// SPDX-License-Identifier: EUPL-1.2
// Suivi social : droits, notes, texte réservé, situation, démarches, reprise après incident (0.140.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js'); require('../app/js/module-prescriptions.js');
const S = require('../app/js/module-social.js'), SEC = require('../app/js/module-secours.js');
const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const ROLE = { SOCIAL: { libelle: 'Assistant(e) de service social', services: true, accesModules: { social: ['social.consulter', 'social.demarches', 'social.ecrire'] } } };
const ACTIF = { validations: { etats: { 'suivi-social': ETAT } }, roles: ROLE, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] };
let n = 0;
const ms = (x) => new Date(x).getTime(), T1 = '2026-12-22T10:00', T2 = '2026-12-22T11:00', K = { patientId: 'P1', sejour: 'S1', service: 'U1', nom: 'Agent (fictif)' };
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data: Object.assign({}, K, data) });
const note = (le, o) => ev(le, 'soc', 'SOCIAL_NOTE', Object.assign({ id: 'N1', heure: le, nature: 'Entretien', texte: 'Vit seul (fictif)' }, o));
const dem = (le, o) => ev(le, 'soc', 'SOCIAL_DEMARCHE', Object.assign({ id: 'D1', type: 'Logement', etat: 'afaire', echeance: '2026-12-24', texte: '' }, o));
const sur = (x, le, by, type, o) => ev(le, by, type, Object.assign({ id: x.data.id, saisie: x.id }, o));
const essai = (evts, le, type, data, id, roles, config) => S.controler(type, Object.assign({}, K, data), { compte: { id: id || 'soc', roles: roles || ['SOCIAL'], services: ['U1'] }, etat: S.reduire(evts), config: config || ACTIF, maintenant: ms(le) });

test('Droits : notes par le rôle créé par l’établissement ; cadre suit les démarches ; infirmiers et médecins lisent ; livré désactivé', () => {
  const d = note(T1).data, x = dem(T1).data;
  essai([], T1, 'SOCIAL_NOTE', d); essai([], T1, 'SOCIAL_DEMARCHE', x, 'cad', ['CADRE']);
  ['IDE', 'AS', 'CADRE', 'MEDECIN', 'SECRETAIRE', 'ADMIN'].forEach((r) => assert.throws(() => essai([], T1, 'SOCIAL_NOTE', d, 'x', [r]), /service social/, r));
  ['IDE', 'MEDECIN', 'ADMIN'].forEach((r) => assert.throws(() => essai([], T1, 'SOCIAL_DEMARCHE', x, 'x', [r]), /démarches/, r));
  assert.throws(() => essai([], T1, 'SOCIAL_NOTE', d, 'soc', null, { roles: ROLE }), /désactivée/);
  assert.deepEqual(['IDE', 'CADRE', 'MEDECIN', 'SOCIAL', 'AS', 'SECRETAIRE'].filter((r) => S.droits.peut([r], S.LECTURE, ACTIF)), ['IDE', 'CADRE', 'MEDECIN', 'SOCIAL']);
  assert.deepEqual(SIC.validations.catalogue().filter((f) => f.module === 'social').map((f) => [f.code, f.existante]), [['suivi-social', false]]);
});

test('Note : nature, texte et heure exigés ; rectificatif de l’auteur, erreur de patient par un collègue', () => {
  const d = note(T1).data, refus = (o, r) => assert.throws(() => essai([], T1, 'SOCIAL_NOTE', Object.assign({}, d, o)), r);
  refus({ nature: ' ' }, /nature/); refus({ texte: ' ' }, /Écrivez/); refus({ heure: '' }, /date/); refus({ heure: T2 }, /à venir/); refus({ heure: '2026-10-01T10:00' }, /30 jours/);
  const a = note(T1), k = { id: 'N1', saisie: a.id }, R = 'SOCIAL_RECTIFICATIF';
  essai([a], T2, R, Object.assign({ motif: 'Information inexacte', texte: 'x' }, k)); assert.throws(() => essai([a], T2, R, Object.assign({ texte: 'x' }, k)), /motif/);
  assert.throws(() => essai([a], T2, R, Object.assign({ motif: 'Information inexacte', texte: 'x' }, k), 'autre'), /auteur/); essai([a], T2, R, Object.assign({ motif: S.PATIENT }, k), 'autre');
  const x = S.reduire([a, sur(a, T2, 'soc', R, { motif: 'Information inexacte', texte: 'Vit en couple (fictif)' })]).notes.N1;
  assert.equal(x.texte, 'Vit seul (fictif)'); assert.equal(x.rectificatifs[0].texte, 'Vit en couple (fictif)');
  assert.equal(S.reduire([a, sur(a, T2, 'autre', R, { motif: S.PATIENT })]).notes.N1.ecartee, true);
});

test('Texte réservé : lu par son auteur et le service social seulement, jamais par l’administrateur, absent de la reprise', () => {
  const st = S.reduire([note(T1, { conf: { reserve: true }, texte: 'Confidentiel (fictif)' })]), x = st.notes.N1;
  assert.equal(S.litReserve(x, 'soc', [], ACTIF), true); assert.equal(S.litReserve(x, 'autre', ['SOCIAL'], ACTIF), true);
  ['CADRE', 'IDE', 'MEDECIN', 'ADMIN'].forEach((r) => assert.equal(S.litReserve(x, 'autre', [r], ACTIF), false, r));
  const r = SIC.modules.lire('social.aReprendre', st, { service: 'U1', debut: '2026-12-22T09:00', fin: '' });
  assert.equal(r.length, 1); assert.ok(!/Confidentiel/.test(JSON.stringify(r)));
});

test('Situation : suit le patient, à revoir au séjour suivant ; première saisie non vide', () => {
  const st = S.reduire([ev(T1, 'soc', 'SOCIAL_SITUATION', { logement: 'Locataire' }), ev(T2, 'soc', 'SOCIAL_SITUATION', { logement: 'Propriétaire' })]), a = S.situation(st, 'P1', 'S1'), b = S.situation(st, ['P1'], 'S2');
  assert.equal(a.valeurs.logement, 'Propriétaire'); assert.equal(a.versions.length, 2); assert.equal(a.aRevoir, false); assert.equal(b.aRevoir, true);
  assert.equal(S.situation(st, 'P9', 'S9').aRevoir, false);
  assert.throws(() => essai([], T1, 'SOCIAL_SITUATION', {}), /au moins un/); assert.throws(() => essai([], T1, 'SOCIAL_SITUATION', { logement: 'Locataire' }, 'cad', ['CADRE']), /service social/);
});

test('Démarche : étapes, échéance signalée, sans suite expliquée, rouverte, erreur de patient définitive', () => {
  const a = dem(T1), k = { id: 'D1', saisie: a.id }, SU = 'SOCIAL_DEMARCHE_SUIVI', x = S.reduire([a]).demarches.D1;
  assert.deepEqual(['2026-12-10', '2026-12-17', '2026-12-24', '2026-12-25'].map((j) => S.echeance(x, j, 7)), ['', 'proche', 'proche', 'retard']);
  assert.throws(() => essai([], T1, 'SOCIAL_DEMARCHE', Object.assign({}, a.data, { type: '' })), /type/); assert.throws(() => essai([], T1, 'SOCIAL_DEMARCHE', Object.assign({}, a.data, { etat: 'aboutie' })), /nouvelle/); assert.throws(() => essai([], T1, 'SOCIAL_DEMARCHE', Object.assign({}, a.data, { echeance: '2026-02-30' })), /valide/);
  assert.throws(() => essai([a], T2, SU, Object.assign({ etat: 'afaire', echeance: '2026-12-24' }, k)), /Rien n’a changé/); essai([a], T2, SU, Object.assign({ etat: 'afaire', echeance: '2026-12-28' }, k), 'cad', ['CADRE']);
  assert.throws(() => essai([a], T2, SU, Object.assign({ etat: 'sanssuite' }, k)), /sans suite/); essai([a], T2, SU, Object.assign({ etat: 'sanssuite' }, k), 'soc', null, Object.assign({ social: { '*': { motifSansSuite: false } } }, ACTIF));
  const fin = sur(a, T2, 'soc', SU, { etat: 'aboutie', echeance: '2026-12-30' }), y = S.reduire([a, fin]).demarches.D1;
  assert.equal(S.ouverte(y), false); assert.equal(y.echeance, ''); assert.equal(S.ouverte(S.reduire([a, fin, sur(a, '2026-12-22T12:00', 'soc', SU, { etat: 'encours' })]).demarches.D1), true);
  const err = sur(a, T2, 'soc', SU, { etat: 'ecartee' });
  assert.throws(() => essai([a, err], T2, SU, Object.assign({ etat: 'encours' }, k)), /écartée/); assert.equal(S.reduire([a, err, sur(a, '2026-12-22T12:00', 'soc', SU, { etat: 'encours' })]).demarches.D1.etat, 'ecartee');
});

test('Démarches : par échéance, terminées à la fin ; celles encore ouvertes d’un séjour précédent restent affichées', () => {
  const c = dem(T1, { id: 'C', echeance: '' }), st = S.reduire([dem(T1, { id: 'A', echeance: '2026-12-30' }), dem(T1, { id: 'B', sejour: 'S0' }), c, sur(c, T2, 'soc', 'SOCIAL_DEMARCHE_SUIVI', { etat: 'aboutie' }), dem(T1, { id: 'E', echeance: '' }), dem(T1, { id: 'F', sejour: 'S0' })].concat([]));
  assert.deepEqual(S.demarchesDe(st, 'P1', 'S1').map((x) => x.id), ['B', 'F', 'A', 'E', 'C']);
  assert.deepEqual(S.demarchesDe(st, 'P1', 'S0').map((x) => x.id), ['B', 'F', 'A', 'E']);
});

test('Réglages par service et reprise dans le DPI', () => {
  const c = { social: { '*': { alerte: 3, natures: [{ libelle: 'Visite (fictif)' }] }, U2: { alerte: 99, motifRectificatif: false } } };
  assert.equal(S.options({}, 'U1').alerte, 7); assert.equal(S.options(c, 'U2').alerte, 3); assert.equal(S.options(c, 'U2').motifRectificatif, false); assert.deepEqual(S.options(c, 'U1').natures, [{ code: '', libelle: 'Visite (fictif)' }]);
  const cadre = S.contrat.reglages.cadre.social; assert.equal(cadre({}, { U1: {} }, { services: ['U1'] }), true); assert.equal(cadre({}, { '*': {} }, { services: ['U1'] }), false);
  const a = dem('2026-12-20T10:00'), st = S.reduire([a, sur(a, T1, 'soc', 'SOCIAL_DEMARCHE_SUIVI', { etat: 'attente', texte: 'Dossier envoyé (fictif)' }), note('2026-12-20T10:00'), ev(T1, 'soc', 'SOCIAL_SITUATION', { logement: 'Locataire' })]);
  const r = S.aReprendre(st, { service: 'U1', debut: '2026-12-22T09:00', fin: '' });
  assert.deepEqual(r.map((x) => x.type).sort(), ['Démarche sociale', 'Situation sociale']); assert.ok(r.some((x) => /Dossier envoyé/.test(x.detail)));
  assert.equal(S.aReprendre(st, { service: 'U2', debut: '2026-12-22T09:00', fin: '' }).length, 0);
  assert.ok(SEC.MODULES.some((m) => m.id === 'social' && m.defaut === 'incident'));
});
