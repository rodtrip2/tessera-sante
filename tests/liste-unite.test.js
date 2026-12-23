// SPDX-License-Identifier: EUPL-1.2
// Lot « Unité », seconde partie (0.138.0) : liste des patients (jours, colonnes renommées, sortis, date passée,
// affichages du cadre) et mesures d'un patient dans le temps ; npm test. Données inventées.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/js/liste-patients.js');
const MV = require('../app/js/mouvements.js');
const P = require('../app/js/module-patients.js');
const G = require('../app/js/mesures-patient.js');

const H = 36e5, le = (...x) => new Date(...x).getTime();
const ids = (ls) => ls.map((l) => l.p.id);
const ev = (id, at, type, data) => ({ id, at: new Date(at).toISOString(), by: 'u', type, data });
const etat = P.reduire([
  ev('1', le(2026, 11, 1, 9), 'PATIENT', { patientId: 'A', nom: 'ALPHA (fictif)', prenom: 'Lou', service: 'U1' }),
  ev('2', le(2026, 11, 1, 10), 'SEJOUR', { patientId: 'A', sejourId: 'a1', entree: '2026-12-01', service: 'U1', chambre: '2', lit: '', mvt: { heure: '2026-12-01T10:00' } }),
  ev('3', le(2026, 11, 5, 10), 'SEJOUR', { patientId: 'A', sejourId: 'a1', chambre: '10', lit: '', mvt: { heure: '2026-12-05T10:00' } }),
  ev('4', le(2026, 11, 1, 9), 'PATIENT', { patientId: 'B', nom: 'BRAVO (fictif)', prenom: 'Sam', service: 'U1' }),
  ev('5', le(2026, 11, 1, 11), 'SEJOUR', { patientId: 'B', sejourId: 'b1', entree: '2026-12-01', service: 'U1', chambre: '3', lit: '', mvt: { heure: '2026-12-01T11:00' } }),
  ev('6', le(2026, 11, 8, 15), 'SEJOUR', { patientId: 'B', sejourId: 'b1', sortie: '2026-12-08', modeSortie: 'Domicile', mvt: { heure: '2026-12-08T15:00' } }),
  ev('7', le(2026, 11, 15, 9), 'SEJOUR', { patientId: 'B', sejourId: 'b2', entree: '2026-12-15', service: 'U2', chambre: '1', lit: '', mvt: { heure: '2026-12-15T09:00' } })
]);
const F = etat.fiches, maintenant = le(2026, 11, 20, 12);

test('Jours d’hospitalisation : J0 le jour de l’entrée, arrêtés à la sortie', () => {
  assert.equal(L.joursDepuis('2026-12-20', '2026-12-20'), 0); assert.equal(L.joursDepuis('2026-03-28', '2026-03-30'), 2); assert.equal(L.joursDepuis('', '2026-12-20'), null); assert.equal(L.joursDepuis('2026-12-21', '2026-12-20'), null);
  const l = L.lignes(F, { colonnes: ['nom', 'jours'], tri: 'jours', sens: -1 }, { maintenant });
  assert.deepEqual(l.map((x) => [x.p.id, x.jours]), [['A', 19], ['B', 5]]);
});

test('Colonnes : « Nom » suffit à identifier le patient ; titres choisis gardés avec l’affichage', () => {
  assert.deepEqual(L.reglage({ colonnes: ['chambre', 'nom'] }).colonnes, ['chambre', 'nom']);
  assert.deepEqual(L.reglage({ colonnes: ['chambre'] }).colonnes, ['patient', 'chambre']);
  assert.deepEqual(L.reglage({ libelles: { chambre: '  Ch. ', nom: '', inconnue: 'x', jours: 'J'.repeat(60) } }).libelles, { chambre: 'Ch.', jours: 'J'.repeat(40) });
  assert.equal(L.options({}).vues[0].id, 'service');
});

test('Patients sortis : une ligne par séjour terminé, avec sa chambre, son service et sa durée ; tri par colonne', () => {
  const l = L.sortis(F, '2026-12-01', '2026-12-31', {});
  assert.deepEqual(l.map((x) => [x.p.id, x.sortie, x.modeSortie, x.chambre, x.service, x.jours]), [['B', '2026-12-08', 'Domicile', '3', 'U1', 7]]);
  assert.equal(L.sortis(F, '2026-12-09', '2026-12-31', {}).length, 0); assert.equal(L.sortis(F, '2026-12-01', '2026-12-31', { services: ['U2'] }).length, 0);
  const deux = { X: { id: 'X', nom: 'X', sejours: [{ id: '1', entree: '2026-01-01', sortie: '2026-01-10', chambre: '10' }, { id: '2', entree: '2026-02-01', sortie: '2026-02-03', chambre: '2' }] } };
  assert.deepEqual(L.sortis(deux, '2026-01-01', '2026-12-31', {}).map((x) => x.sortie), ['2026-02-03', '2026-01-10']);
  assert.deepEqual(L.sortis(deux, '2026-01-01', '2026-12-31', { tri: 'chambre', sens: 1 }).map((x) => x.chambre), ['2', '10']);
});

test('Liste à une date passée : patients présents ce jour-là, dans leur chambre d’alors', () => {
  const au = (t) => L.lignes(F, { tri: 'nom' }, { maintenant: t, fichesAu: MV.fichesAu(F, t), services: ['U1'] }).map((x) => [x.p.id, x.chambre, x.jours]);
  assert.deepEqual(au(le(2026, 11, 3, 12)), [['A', '2', 2], ['B', '3', 2]]);
  assert.deepEqual(au(le(2026, 11, 9, 12)), [['A', '10', 8]]);
  assert.deepEqual(au(le(2026, 10, 30, 12)), []);
});

test('Affichages du service : proposés en premier à ses agents ; le cadre ne change que ceux de ses services', () => {
  const v = { id: 's1', nom: 'Staff', reglage: { colonnes: ['nom'] } }, c = { patientsListe: { vuesServices: { U1: [v] } } };
  assert.deepEqual(L.vuesPour(c, ['U1'], ['IDE']).map((x) => x.id).slice(0, 2), ['s1', 'service']); assert.equal(L.vuesPour(c, ['U2'], ['IDE'])[0].id, 'service');
  const cadre = { roles: ['CADRE'], services: ['U1'] };
  assert.ok(L.controlerCadre({}, { vuesServices: { U1: [v] } }, cadre)); assert.ok(L.controlerCadre({ joursRecents: 5, vuesServices: { U1: [v] } }, { joursRecents: 5 }, cadre));
  assert.ok(!L.controlerCadre({}, { vuesServices: { U2: [v] } }, cadre)); assert.ok(!L.controlerCadre({}, { joursRecents: 30 }, cadre)); assert.ok(!L.controlerCadre({}, { vuesServices: { U1: [v] } }, { roles: ['IDE'], services: ['U1'] }));
});

const liste = [
  { debut: le(2026, 11, 10, 22), fin: le(2026, 11, 11, 4), contention: false },
  { debut: le(2026, 11, 11, 4), fin: le(2026, 11, 11, 6), contention: true },
  { debut: le(2026, 11, 20, 10), fin: null, contention: false }];
test('Mesures d’un patient : répartition par heure, jour, mois ; mesure en cours jusqu’à maintenant', () => {
  const r = G.repartir(liste, le(2026, 11, 10), maintenant, 'jour', maintenant), b = (j) => r.barres.filter((x) => new Date(x.du).getDate() === j)[0];
  assert.equal(r.barres.length, 11); assert.deepEqual([b(10).iso, b(11).iso, b(11).cont, b(20).iso], [2, 4, 2, 2]);
  const h = G.repartir(liste, le(2026, 11, 11), le(2026, 11, 12), 'heure', maintenant);
  assert.equal(h.barres.length, 24); assert.equal(h.barres.filter((x) => x.cont).length, 2);
  assert.equal(G.repartir(liste, le(2026, 0, 1), maintenant, 'mois', maintenant).barres[11].iso, 8);
  const bi = G.bilan(liste, le(2026, 11, 11), maintenant, maintenant);
  assert.deepEqual([bi.entrees, bi.iso, bi.cont, bi.total, bi.jours, bi.plusLongue], [3, 6, 2, 8, 2, 4]);
});

test('Résolution : élargie au-delà de 400 barres, proposée selon la période ; jours justes aux changements d’heure', () => {
  assert.equal(G.possible(0, 400 * H, 'heure'), 'heure'); assert.equal(G.possible(0, 401 * H, 'heure'), 'jour'); assert.ok(G.repartir([], le(2025, 0, 1), maintenant, 'heure', maintenant).elargie);
  assert.equal(G.proposee(0, 48 * H), 'heure'); assert.equal(G.proposee(0, 30 * 24 * H), 'jour'); assert.equal(G.proposee(0, 365 * 24 * H), 'semaine');
  const j = G.repartir([], le(2026, 2, 28), le(2026, 3, 1), 'jour', maintenant).barres;
  assert.equal(j.length, 4); assert.ok(j.every((x) => new Date(x.du).getHours() === 0));
});

test('Période : séjour en cours ou dernier, tous les séjours, 12 mois, dates choisies', () => {
  const p = { sejours: [{ entree: '2026-01-05', sortie: '2026-01-10' }, { entree: '2026-12-01' }] };
  assert.deepEqual(G.periode(p, 'sejour', maintenant), { de: le(2026, 11, 1), a: maintenant });
  assert.deepEqual(G.periode({ sejours: [p.sejours[0]] }, 'sejour', maintenant), { de: le(2026, 0, 5), a: le(2026, 0, 11) });
  assert.equal(G.periode(p, 'sejours', maintenant).de, le(2026, 0, 5)); assert.equal(G.periode({}, 'sejour', maintenant).de, le(2025, 11, 20));
  assert.deepEqual(G.periode(p, 'dates', maintenant, '2026-11-01', '2026-11-02'), { de: le(2026, 10, 1), a: le(2026, 10, 3) });
});
