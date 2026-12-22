// SPDX-License-Identifier: EUPL-1.2
// Mouvements d'un séjour, occupation passée, contrôles, réglages (0.137.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../app/js/mouvements.js'), K = require('../app/js/chambres.js'), P = require('../app/js/module-patients.js');
let n = 0;
const ev = (at, data, type) => ({ v: 1, id: 'e' + (++n), at: new Date(at).toISOString(), by: 'ide', type: type || 'SEJOUR', data: Object.assign({ patientId: 'P1', sejourId: 'S1' }, data) });
const fiche = (id) => ev('2026-12-01T08:00', { patientId: id || 'P1', nom: 'ALPHA (fictif)', service: 'U1' }, 'PATIENT');
const mv = (h, d, plus) => ev(h, Object.assign({ mvt: Object.assign({ heure: h }, plus) }, d));
const base = () => [fiche(), mv('2026-12-01T10:00', { entree: '2026-12-01', service: 'U1', chambre: '', lit: '' })];
const sj = (evts) => P.reduire(evts).fiches.P1.sejours[0];
const ms = (h) => new Date(h).getTime();

test('Parcours : installation, échange, attente, placement, permission, changement de service, sortie', () => {
  const evts = base().concat([mv('2026-12-01T14:00', { chambre: '12', lit: 'P' }), mv('2026-12-02T09:00', { chambre: '14', lit: '' }, { motif: 'Demande du patient', inversion: true }), mv('2026-12-02T10:00', { chambre: '', lit: '' }),
    mv('2026-12-02T11:00', { chambre: '16', lit: '' }), mv('2026-12-03T09:00', { placement: { piece: 'CSI 1' } }), mv('2026-12-03T18:00', { placement: null }), mv('2026-12-05T10:00', { permission: { depart: '2026-12-05T10:00', retourPrevu: '2026-12-05T18:00' } }),
    mv('2026-12-05T19:10', { permission: null }), mv('2026-12-06T08:00', { service: 'U2', chambre: '', lit: '' }), mv('2026-12-06T08:30', { chambre: 'A1', lit: '' }), mv('2026-12-10T14:00', { sortie: '2026-12-10', modeSortie: 'Domicile', destination: 'avec suivi (fictif)' })]);
  const s = sj(evts), l = V.parcours(s);
  assert.deepEqual(l.map((x) => x.type), ['entree', 'installation', 'chambre', 'attente', 'installation', 'placement', 'retourChambre', 'permission', 'retourPermission', 'mutation', 'installation', 'sortie']);
  assert.equal(V.detail(l[2]), 'chambre 12 P → 14 (échange) · Demande du patient');
  assert.equal(V.detail(l[9], (c) => 'Unité ' + c.slice(1)), 'Unité 1 → Unité 2');
  assert.equal(V.detail(l[11]), 'Domicile, avec suivi (fictif)');
  assert.equal(s.permission, undefined); assert.equal(s.modeSortie, 'Domicile');
  // Mouvement saisi après coup : son heure compte, pas celle de la saisie
  const tard = sj(base().concat([Object.assign(mv('2026-12-01T14:00', { chambre: '12', lit: 'P' }), { at: new Date('2026-12-01T20:00').toISOString() })]));
  assert.equal(V.local(ms(V.parcours(tard)[1].du)), '2026-12-01T14:00');
  assert.equal(V.local(ms(K.historique(tard)[0].du)), '2026-12-01T14:00');
});

test('Saisies antérieures et import : parcours reconstitué, sortie corrigée, chambre supposée', () => {
  const s = sj([fiche(), ev('2026-12-03T09:00', { entree: '2026-12-01', service: 'U1', chambre: '12', lit: 'P' }), ev('2026-12-08T09:00', { sortie: '2026-12-08' }), ev('2026-12-09T09:00', { sortie: '2026-12-07' })]), l = V.parcours(s);
  assert.deepEqual(l.map((x) => [x.type, V.local(ms(x.du)), !!x.sansHeure]), [['entree', '2026-12-01T00:00', true], ['sortie', '2026-12-07T23:59', true]]);
  assert.deepEqual([V.etatAu(s, ms('2026-11-30T12:00')), V.etatAu(s, ms('2026-12-08T12:00'))], [null, null]);
  assert.equal(V.etatAu(s, ms('2026-12-02T12:00')).suppose, true, 'chambre saisie le 3 seulement'); assert.equal(V.etatAu(s, ms('2026-12-04T12:00')).suppose, false);
});

test('Deux mouvements dans la même minute gardent l’ordre des saisies', () => {
  const s = sj(base().concat([ev('2026-12-02T09:00:40', { chambre: '12', lit: 'P' }), Object.assign(mv('2026-12-02T09:00', { chambre: '14', lit: '' }), { at: new Date('2026-12-02T09:00:50').toISOString() })]));
  assert.deepEqual(V.parcours(s).map((x) => x.chambre), ['', '12', '14']);
  assert.equal(V.etatAu(s, ms('2026-12-02T10:00')).chambre, '14');
});

test('Occupation à une date passée : lits, permission, patient sorti depuis', () => {
  const cfg = { chambres: { U1: { pieces: [{ nom: '12', lits: ['P', 'F'] }, { nom: '14' }] } } };
  const st = P.reduire(base().concat([mv('2026-12-01T14:00', { chambre: '12', lit: 'P' }), mv('2026-12-05T10:00', { permission: { depart: '2026-12-05T10:00', retourPrevu: '2026-12-05T18:00' } }), mv('2026-12-05T19:00', { permission: null }), mv('2026-12-06T09:00', { chambre: '14', lit: '' }), mv('2026-12-08T09:00', { sortie: '2026-12-08' })]));
  const vu = (h) => { const f = V.fichesAu(st.fiches, ms(h)); return [Object.keys(K.occupation(f, 'U1')), !!(f.P1 && f.P1.sejours[0].permission), V.aInstaller(f, 'U1').length]; };
  assert.deepEqual([vu('2026-12-01T12:00'), vu('2026-12-05T12:00'), vu('2026-12-07T12:00'), vu('2026-12-09T12:00')], [[[], false, 1], [['12|P'], true, 0], [['14|'], false, 0], [[], false, 0]]);
  assert.equal(K.plan(cfg, V.fichesAu(st.fiches, ms('2026-12-07T12:00')), 'U1').pieces[1].lits[0].occupants[0].patient, 'P1');
});

test('Listes : à installer, en permission (retour dépassé), mouvements vus des deux services', () => {
  const st = P.reduire(base().concat([fiche('P2'), ev('2026-12-01T09:00', { patientId: 'P2', sejourId: 'S2', entree: '2026-12-01', service: 'U1', chambre: '14', lit: '', mvt: { heure: '2026-12-01T09:00' } }), ev('2026-12-02T09:00', { patientId: 'P2', sejourId: 'S2', chambre: '', lit: '', mvt: { heure: '2026-12-02T09:00' } }), mv('2026-12-02T10:00', { permission: { depart: '2026-12-02T10:00', retourPrevu: '2026-12-02T18:00' } })]));
  assert.deepEqual(V.aInstaller(st.fiches, 'U1').map((x) => [x.patient, x.attente]), [['P1', false], ['P2', true]]);
  assert.deepEqual([V.enPermission(st.fiches, 'U1', ms('2026-12-02T12:00'))[0].depasse, V.enPermission(st.fiches, 'U1', ms('2026-12-02T18:01'))[0].depasse], [false, true]);
  const m = sj(base().concat([mv('2026-12-02T08:00', { service: 'U2', chambre: '', lit: '' })])), f = { P1: { sejours: [m] } }, d = ms('2026-12-01T00:00'), a = ms('2026-12-09T00:00');
  assert.deepEqual([V.liste(f, ['U1'], d, a).map((x) => x.m.type), V.liste(f, ['U2'], d, a).map((x) => x.m.type)], [['mutation', 'entree'], ['mutation']]);
});

test('Contrôles : heure, ordre, permission, séjour terminé ; saisie sans mouvement libre comme avant', () => {
  const evts = base().concat([mv('2026-12-02T09:00', { chambre: '12', lit: 'P' })]);
  const t = (d, plus) => P.controler('SEJOUR', Object.assign({ patientId: 'P1', sejourId: 'S1' }, d), { etat: P.reduire(evts.concat(plus || [])), config: {}, maintenant: ms('2026-12-03T12:00') });
  t({ chambre: '14', lit: '', mvt: { heure: '2026-12-03T12:00' } }); t({ chambre: '14' }); t({ sortie: '2026-12-01' });
  assert.throws(() => t({ chambre: '14', mvt: { heure: '2026-12-03T13:00' } }), /à venir/);
  assert.throws(() => t({ chambre: '14', mvt: { heure: '2026-12-02T08:00' } }), /mouvement plus récent existe déjà \(installation en chambre le 02\/12 à 09:00\)/);
  assert.throws(() => t({ chambre: '14', mvt: { heure: 'hier' } }), /date et l’heure/);
  assert.throws(() => t({ sortie: '2026-12-02', mvt: { heure: '2026-12-03T11:00' } }), /date de sortie/);
  assert.throws(() => t({ permission: { depart: '2026-12-03T10:00', retourPrevu: '2026-12-03T09:00' } }), /retour après le départ/);
  assert.throws(() => t({ permission: null }), /n’est pas en permission/);
  const perm = [mv('2026-12-03T09:00', { permission: { depart: '2026-12-03T09:00', retourPrevu: '2026-12-03T18:00' } })];
  t({ permission: null, mvt: { heure: '2026-12-03T11:00' } }, perm); assert.throws(() => t({ permission: { depart: '2026-12-03T10:00', retourPrevu: '2026-12-03T19:00' } }, perm), /déjà en permission/);
  assert.throws(() => t({ chambre: '14', mvt: { heure: '2026-12-03T12:00' } }, [mv('2026-12-03T09:00', { sortie: '2026-12-03' })]), /terminé/);
});

test('Réglages : service, établissement, valeurs proposées ; le cadre ne règle que ses services', () => {
  const c = { mouvements: { '*': { motifsChambre: ['A', 'a', ' B '], identiteComplete: false }, U1: { modesSortie: ['Domicile'] } } };
  assert.deepEqual([V.options(c, 'U1').motifsChambre, V.options(c, 'U1').modesSortie, V.options(c, 'U1').identiteComplete, V.options({}, 'U1').identiteComplete], [['A', 'B'], ['Domicile'], false, true]);
  const cadre = { roles: ['CADRE'], services: ['U1'] };
  assert.deepEqual([V.controlerReglage({}, { U1: {} }, cadre), V.controlerReglage({}, { U2: {} }, cadre), V.controlerReglage({}, { '*': {} }, cadre), V.controlerReglage({}, { '*': {} }, { roles: ['ADMIN'] }), V.controlerReglage({}, { U1: {} }, { roles: ['IDE'], services: ['U1'] })], [true, false, false, true, false]);
});
