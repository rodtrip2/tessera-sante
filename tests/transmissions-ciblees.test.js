// SPDX-License-Identifier: EUPL-1.2
// Transmissions ciblées : saisies, cibles, réévaluation, lu / non lu, confidentialité, liens avec le plan de soins (0.136.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const P = require('../app/js/module-prescriptions.js'), T = require('../app/js/module-transmissions.js'), S = require('../app/js/module-secours.js');
const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const ACTIF = { validations: { etats: { transmissions: ETAT, prescriptions: ETAT, 'secours-dpi': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }, { code: 'U3', libelle: 'U3' }], poles: [{ code: 'PSM', libelle: 'Pôle (fictif)', services: ['U1', 'U2'] }] };
let n = 0;
const ms = (x) => new Date(x).getTime();
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data });
const K = { patientId: 'P1', sejour: 'S1', service: 'U1', pole: 'PSM', nom: 'IDE (fictif)' };
const tr = (le, o) => ev(le, 'ide', 'TRANSMISSION', Object.assign({ id: 'T1', heure: le, cible: 'Anxiété', d: 'Agité (fictif)' }, K, o));
const sur = (t, le, type, o, by) => ev(le, by || 'as', type, Object.assign({ id: t.data.id, saisie: t.id, heure: le }, K, o));
const essai = (evts, le, type, data, roles, config) => T.controler(type, Object.assign({}, K, data), { compte: { id: 'x', roles: roles || ['IDE'], services: ['U1'] }, etat: T.reduire(evts), config: config || ACTIF, maintenant: ms(le) });

test('Transmission : cible et contenu exigés, heure plausible, rôle ; désactivée par défaut', () => {
  const d = { id: 'T9', heure: '2026-12-22T10:00', cible: 'Douleur', d: 'EN 4 (fictif)' }, t = '2026-12-22T10:05';
  essai([], t, 'TRANSMISSION', d); essai([], t, 'TRANSMISSION', d, ['AS']); essai([], t, 'TRANSMISSION', d, ['CADRE']);
  assert.throws(() => essai([], t, 'TRANSMISSION', d, ['MEDECIN']), /rôle/);
  assert.throws(() => essai([], t, 'TRANSMISSION', d, ['IDE'], {}), /désactivée/);
  const refus = (o, r) => assert.throws(() => essai([], t, 'TRANSMISSION', Object.assign({}, d, o)), r);
  refus({ cible: '' }, /cible/); refus({ d: ' ' }, /au moins/); refus({ heure: '2026-12-22T11:00' }, /à venir/); refus({ heure: '2026-12-01T11:00' }, /7 jours/); refus({ reeval: '2026-12-22T09:00' }, /plus tard/); refus({ reeval: 'demain' }, /valide/);
  essai([], t, 'TRANSMISSION', Object.assign({}, d, { d: '', lien: { type: 'prise', id: 'AD1', rx: 'R1', libelle: 'Lorazépam (fictif)' } }));
});

test('Cible : même libellé malgré les accents, close pour tout le patient, rouverte par une saisie ou par une nouvelle transmission', () => {
  const a = tr('2026-12-22T08:00'), b = tr('2026-12-22T09:00', { id: 'T2', cible: 'anxiete' }), fin = ev('2026-12-22T10:00', 'ide', 'TRANSMISSION_CIBLE', Object.assign({ cible: 'Anxiété', etat: 'close' }, K));
  const st = T.reduire([a, b, fin]), l = T.dePatient(st, 'P1', 'S1');
  assert.deepEqual(l.map((x) => x.id), ['T2', 'T1']);
  assert.equal(T.cibles(st, l, ms('2026-12-22T11:00')).length, 1);
  assert.ok(T.cloture(st, l[0]) && T.cloture(st, l[1]));
  assert.throws(() => essai([a, b, fin], '2026-12-22T11:00', 'TRANSMISSION_CIBLE', { cible: 'Anxiété', etat: 'close' }), /déjà close/);
  essai([a, b, fin], '2026-12-22T11:00', 'TRANSMISSION_CIBLE', { cible: 'ANXIETE', etat: 'ouverte' });
  const st2 = T.reduire([a, b, fin, tr('2026-12-22T12:00', { id: 'T3' })]);
  assert.equal(T.cloture(st2, st2.transmissions.T1), null);
  assert.throws(() => essai([a], '2026-12-22T11:00', 'TRANSMISSION_CIBLE', { cible: 'Chute', etat: 'close' }), /introuvable/);
});

test('Réévaluation : en retard, faite par un résultat qui la déclare, sans objet si la cible est close', () => {
  const a = tr('2026-12-22T08:00', { reeval: '2026-12-22T09:00' }), lire = (evts, le) => { const st = T.reduire(evts); return T.reevaluation(st, st.transmissions.T1, ms(le)); };
  assert.deepEqual(lire([a], '2026-12-22T08:30'), { heure: '2026-12-22T09:00', retard: false });
  assert.equal(lire([a], '2026-12-22T09:30').retard, true);
  assert.equal(lire([a, sur(a, '2026-12-22T08:20', 'TRANSMISSION_SUITE', { texte: 'Plus calme (fictif)' })], '2026-12-22T09:30').retard, true);
  assert.equal(lire([a, sur(a, '2026-12-22T09:10', 'TRANSMISSION_SUITE', { texte: 'Calme (fictif)', reevaluee: true })], '2026-12-22T09:30'), null);
  assert.equal(lire([a, ev('2026-12-22T09:20', 'ide', 'TRANSMISSION_CIBLE', Object.assign({ cible: 'Anxiété', etat: 'close' }, K))], '2026-12-22T09:30'), null);
});

test('Rectificatif : motif réglable, texte d’origine gardé, erreur de patient écartée', () => {
  const a = tr('2026-12-22T08:00'), k = { id: 'T1', saisie: a.id }, t = '2026-12-22T09:00';
  assert.throws(() => essai([a], t, 'TRANSMISSION_RECTIFICATIF', Object.assign({ texte: 'x' }, k)), /motif/);
  essai([a], t, 'TRANSMISSION_RECTIFICATIF', Object.assign({ texte: 'x' }, k), ['IDE'], Object.assign({ transmissions: { U1: { motifRectificatif: false } } }, ACTIF));
  assert.throws(() => essai([a], t, 'TRANSMISSION_RECTIFICATIF', Object.assign({ motif: 'Erreur de saisie' }, k)), /ce qu’il fallait lire/);
  assert.throws(() => essai([a], t, 'TRANSMISSION_RECTIFICATIF', { id: 'T1', saisie: 'autre', motif: T.PATIENT }), /introuvable/);
  essai([a], t, 'TRANSMISSION_RECTIFICATIF', Object.assign({ motif: T.PATIENT }, k));
  const r = T.reduire([a, sur(a, t, 'TRANSMISSION_RECTIFICATIF', { motif: 'Erreur de saisie', texte: 'Calme (fictif)' })]).transmissions.T1;
  assert.equal(r.d, 'Agité (fictif)'); assert.equal(r.rectificatifs.length, 1); assert.equal(r.ecartee, false);
  const ec = [a, sur(a, t, 'TRANSMISSION_RECTIFICATIF', { motif: T.PATIENT })], st = T.reduire(ec);
  assert.equal(st.transmissions.T1.ecartee, true); assert.equal(T.cibles(st, T.dePatient(st, 'P1'), ms(t)).length, 0);
  assert.throws(() => essai(ec, t, 'TRANSMISSION_SUITE', Object.assign({ texte: 'x', heure: t }, k)), /écartée/);
  // Une saisie qui vise la transmission sous un autre patient est ignorée
  assert.equal(T.reduire([a, sur(a, t, 'TRANSMISSION_SUITE', { texte: 'x', patientId: 'P2' })]).transmissions.T1.suites.length, 0);
});

test('Lu / non lu : les siennes et les anciennes sont lues, un complément d’un autre se relit', () => {
  const a = tr('2026-12-22T08:00'), o = T.options({}, 'U1'), t = ms('2026-12-22T12:00'), st = T.reduire([a]).transmissions.T1;
  assert.equal(T.nonLue(st, [], 'ide', t, o), false); assert.equal(T.nonLue(st, [], 'as', t, o), true);
  assert.equal(T.nonLue(st, [T.version(st)], 'as', t, o), false); assert.equal(T.nonLue(st, [], 'as', t + 8 * 864e5, o), false);
  const st2 = T.reduire([a, sur(a, '2026-12-22T10:00', 'TRANSMISSION_SUITE', { texte: 'Calme (fictif)' })]).transmissions.T1;
  assert.equal(T.nonLue(st2, [T.version(st)], 'cadre', t, o), true); assert.equal(T.nonLue(st2, [], 'ide', t, o), true);
});

test('Équipes : la nuit commence la veille, « depuis la dernière relève » remonte à l’équipe précédente', () => {
  const o = T.options({}, 'U1');
  assert.deepEqual([T.equipe('2026-12-22T03:00', o).code, T.equipe('2026-12-22T03:00', o).jour], ['nuit', '2026-12-21']);
  assert.equal(T.equipe('2026-12-22T06:30', o).code, 'matin'); assert.equal(T.equipe('2026-12-22T21:00', o).code, 'nuit');
  assert.equal(T.depuisReleve(ms('2026-12-22T07:00'), o), '2026-12-21T21:00'); assert.equal(T.depuisReleve(ms('2026-12-22T02:00'), o), '2026-12-21T13:30');
});

test('Confidentialité : réservée au pôle, donnée de tiers, rectificatif aussi protégé que l’original', () => {
  const t = T.reduire([tr('2026-12-22T08:00', { conf: { d: { pole: true }, a: { tiers: true } } })]).transmissions.T1;
  assert.equal(T.masque(t.conf.d, t, ACTIF, ['U2']), false); assert.equal(T.masque(t.conf.d, t, ACTIF, ['U3']), true); assert.equal(T.masque(t.conf.a, t, ACTIF, ['U3']), false);
  // Sans pôle réglé : lisible dans le seul service de rédaction
  assert.equal(T.masque(t.conf.d, Object.assign({}, t, { pole: '' }), ACTIF, ['U2']), true); assert.equal(T.masque(t.conf.d, Object.assign({}, t, { pole: '' }), ACTIF, ['U1']), false);
  assert.deepEqual(T.confRectificatif(t), { tiers: true, pole: true });
});

test('Réglages : valeurs proposées, service avant établissement, valeurs illisibles ignorées, cadre limité à ses services', () => {
  assert.ok(T.options({}, 'U1').cibles.length > 10);
  const c = { transmissions: { '*': { jours: 3, cibles: [{ libelle: 'Douleur' }, { libelle: 'douleur' }] }, U1: { jours: 0, debuts: { matin: '20:00', apresmidi: '10:00', nuit: '21:00' } } } }, o = T.options(c, 'U1');
  assert.equal(o.jours, 3); assert.equal(o.cibles.length, 1); assert.equal(o.debuts.matin, '06:30');
  const cadre = { services: ['U1'] };
  assert.equal(T.controlerReglage({}, { U1: { jours: 2 } }, cadre), true); assert.equal(T.controlerReglage({}, { U2: { jours: 2 } }, cadre), false); assert.equal(T.controlerReglage({}, { '*': { jours: 2 } }, cadre), false);
});

test('Plan de soins : repères sans contenu, soin rattaché à sa transmission, modules rangés sans dépendance circulaire', () => {
  const a = tr('2026-12-22T08:00', { lien: { type: 'prise', id: 'AD1', rx: 'R1', libelle: 'Lorazépam (fictif)' } }), l = T.liens(T.reduire([a]), { patients: ['P1'] });
  assert.equal(l[0].lien.rx, 'R1'); assert.equal('d' in l[0], false); assert.deepEqual(T.liens(T.reduire([a]), { patients: ['P2'] }), []);
  const rx = ev('2026-12-22T08:10', 'ide', 'PRESCRIPTION', { id: 'R2', patientId: 'P1', sejour: 'S1', service: 'U1', categorie: 'soin', libelle: 'Marche accompagnée (fictif)', origine: 'propre', rythme: { type: 'heures', heures: ['10:00'] }, debut: '2026-12-22T08:10', transmission: 'T1', nom: 'IDE (fictif)' });
  const p = SIC.modules.lire('prescriptions.deTransmission', P.reduire([rx]), { transmissions: ['T1'], maintenant: ms('2026-12-22T09:00') });
  assert.deepEqual(p.map((x) => [x.id, x.transmission]), [['R2', 'T1']]);
  assert.ok(SIC.modules.ordre().length >= 3);
});

test('Secours : transmissions à reporter après un incident, module réservé aux incidents', () => {
  const a = tr('2026-12-22T03:00', { conf: { d: { tiers: true } } }), b = tr('2026-12-21T20:00', { id: 'T2', cible: 'Chute' }), c = sur(b, '2026-12-22T04:00', 'TRANSMISSION_SUITE', { texte: 'Pas de douleur (fictif)' }), hors = tr('2026-12-21T19:00', { id: 'T4' });
  const l = SIC.modules.lire('transmissions.aReprendre', T.reduire([hors, b, a, c]), { service: 'U1', debut: '2026-12-22T02:00', fin: new Date('2026-12-22T06:00').toISOString() });
  assert.deepEqual(l.map((x) => x.id).sort(), ['tra:T1:0', 'tra:T2:1']);
  assert.match(l.filter((x) => x.id === 'tra:T1:0')[0].detail, /donnée de tiers/);
  assert.ok(S.MODULES.some((m) => m.id === 'transmissions' && m.defaut === 'incident'));
});

test('Actions en lignes : codes gardés, texte recomposé, ligne vide écartée, liste réglable', () => {
  const st = T.reduire([tr('2026-12-22T08:00', { d: '', a: 'autre texte', actions: [{ code: 'act-med', libelle: 'Médecin prévenu', precision: 'à 9 h (fictif)' }, { code: 'X', libelle: ' ' }, { code: '', libelle: 'Marche dans le parc' }] })]), t = st.transmissions.T1;
  assert.deepEqual(t.actions.map((x) => x.code), ['ACT-MED', '']);
  assert.equal(t.a, 'Médecin prévenu : à 9 h (fictif)\nMarche dans le parc');
  assert.equal(T.reduire([tr('2026-12-22T08:00', { a: 'Ancienne saisie' })]).transmissions.T1.a, 'Ancienne saisie');
  essai([], '2026-12-22T10:05', 'TRANSMISSION', { id: 'T9', heure: '2026-12-22T10:00', cible: 'Douleur', actions: [{ libelle: 'Écoute' }] });
  assert.equal(T.options({}, 'U1').actions.length, T.ACTIONS.length);
  assert.deepEqual(T.options({ transmissions: { '*': { actions: [{ libelle: 'A' }] }, U1: { actions: [{ code: 'b', libelle: 'B' }] } } }, 'U1').actions, [{ code: 'B', libelle: 'B' }]);
});

test('Transmission de groupe : reliée à un événement, résultat par patient selon le réglage, retrouvée par événement et par date', () => {
  const lien = { type: 'evenement', id: 'RD1', rx: '2026-12-22', libelle: 'Atelier (fictif)' }, d = { id: 'T9', heure: '2026-12-22T10:00', cible: 'Activité thérapeutique', groupe: 'TG1', d: 'Atelier (fictif)', lien }, t = '2026-12-22T10:05';
  essai([], t, 'TRANSMISSION', Object.assign({}, d, { r: 'A participé (fictif)' }));
  assert.throws(() => essai([], t, 'TRANSMISSION', d), /résultat/);
  essai([], t, 'TRANSMISSION', d, ['IDE'], Object.assign({}, ACTIF, { transmissions: { U1: { resultatGroupe: false } } }));
  assert.throws(() => essai([], t, 'TRANSMISSION', Object.assign({}, d, { r: 'x', lien: null })), /événement/);
  const g = (id, p, o) => tr('2026-12-22T10:00', Object.assign({ id, patientId: p, groupe: 'TG1', lien, r: 'x' }, o));
  const e = g('A3', 'P3'), st = T.reduire([g('A2', 'P2'), g('A1', 'P1'), g('A4', 'P1', { lien: Object.assign({}, lien, { rx: '2026-12-15' }) }), e, sur(e, '2026-12-22T11:00', 'TRANSMISSION_RECTIFICATIF', { motif: T.PATIENT, patientId: 'P3' })]);
  assert.deepEqual(T.deEvenement(st, 'RD1', '2026-12-22').map((x) => x.id), ['A1', 'A2']);
  assert.deepEqual(T.liens(st, { patients: ['P1'] }), []);   // pas de repère dans le plan de soins
});

test('Soins du rôle propre proposés comme actions ; soin fait dès sa prescription', () => {
  const PS = require('../app/js/plan-soins.js'), el = (code, libelle, qui) => ({ code, libelle, qui });
  const liste = ev('2026-12-22T07:00', 'adm', 'PRESCRIPTIONS_LISTE', { liste: 'soins', service: '*', elements: [el('S1', 'Pansement', 'ide'), el('S2', 'Pose de sonde', 'med'), el('S3', 'Aide à la toilette', 'as')] });
  const rx = (id, rythme) => ev('2026-12-22T09:00', 'ide', 'PRESCRIPTION', { id, patientId: 'P1', sejour: 'S1', service: 'U1', categorie: 'soin', liste: 'soins', element: 'S1', libelle: 'Pansement', origine: 'propre', debut: '2026-12-22T09:00', rythme });
  const st = P.reduire([liste, rx('R1', { type: 'une' }), rx('R2', { type: 'toutes', intervalle: 4 }), rx('R3', { type: 'heures', heures: ['20:00'] })]), now = '2026-12-22T09:02';
  assert.deepEqual(P.contrat.fournitures.find((f) => f.nom === 'prescriptions.soinsPropres').lire(st, { service: 'U1' }).map((x) => x.code).sort(), ['S1', 'S3']);
  assert.deepEqual(['R1', 'R2', 'R3'].map((k) => PS.prevuPour(st.prescriptions[k], [], now)), ['2026-12-22T09:00', '2026-12-22T09:00', '']);
  const valider = (rxid, prevu) => P.controler('ADMINISTRATION', { patientId: 'P1', service: 'U1', prises: [{ id: 'A' + rxid, rx: rxid, saisie: st.prescriptions[rxid].saisie, prevu, heure: now, etat: 'fait' }] }, { compte: { id: 'x', roles: ['IDE'], services: ['U1'] }, etat: st, config: ACTIF, maintenant: ms(now) });
  valider('R1', '2026-12-22T09:00'); valider('R2', '2026-12-22T09:00'); valider('R3', '');
  assert.throws(() => valider('R1', ''), /heure prévue/);
});
