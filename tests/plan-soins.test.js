// SPDX-License-Identifier: EUPL-1.2
// Plan de soins : horaires prévus, administrations, lecture des changements (0.133.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const PS = require('../app/js/plan-soins.js'), P = require('../app/js/module-prescriptions.js');
const ACTIF = { validations: { etats: { prescriptions: { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' } } } };
let n = 0;
/** Saisie à une heure locale. */
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data });
const rx = (le, o) => { const e = ev(le, 'med', 'PRESCRIPTION', Object.assign({ id: 'R1', patientId: 'P1', sejour: 'S1', service: 'U1', categorie: 'traitement', libelle: 'Paracétamol (fictif)', dosage: 'cp 1 g', voie: 'PO', quantite: '1', unite: 'cp', origine: 'medicale', rythme: { type: 'heures', heures: ['08:00', '20:00'] }, debut: le }, o)); return e; };
const chg = (le, type, r, o) => ev(le, 'med', type, Object.assign({ id: r.data.id, saisie: r.id, patientId: 'P1', sejour: 'S1', service: 'U1' }, o));
const prise = (r, o) => Object.assign({ id: 'A' + (++n), rx: r.data.id, saisie: r.id, prevu: '', heure: '', etat: 'fait', quantite: '1' }, o);
const adm = (le, by, ...prises) => ev(le, by, 'ADMINISTRATION', { patientId: 'P1', sejour: 'S1', service: 'U1', nom: by, prises });
const IDE = { id: 'ide', roles: ['IDE'], services: ['U1'] }, AS = { id: 'as', roles: ['AS'], services: ['U1'] };
const essai = (evts, compte, maintenant, type, data, config) => P.controler(type, Object.assign({ patientId: 'P1', sejour: 'S1', service: 'U1' }, data), { compte, etat: P.reduire(evts), config: Object.assign({}, ACTIF, config), maintenant: PS.ms(maintenant) });
const heures = (evts, de, a, id) => { const st = P.reduire(evts); return PS.horaires(st.prescriptions[id || 'R1'], st.plan.parRx[id || 'R1'], de, a).map((x) => x.slice(5).replace('T', ' ')); };

test('Horaires prévus : heures fixes, toutes les X heures, tous les X jours, une fois ; changement d’heure', () => {
  assert.deepEqual(heures([rx('2026-12-21T10:00')], '2026-12-21T00:00', '2026-12-23T00:00'), ['12-21 20:00', '12-22 08:00', '12-22 20:00']);
  assert.deepEqual(heures([rx('2026-12-21T10:00', { fin: '2026-12-22T20:00' })], '2026-12-21T00:00', '2026-12-24T00:00'), ['12-21 20:00', '12-22 08:00']);
  assert.deepEqual(heures([rx('2026-12-21T10:00', { rythme: { type: 'toutes', intervalle: 6 } })], '2026-12-22T00:00', '2026-12-23T00:00'), ['12-22 04:00', '12-22 10:00', '12-22 16:00', '12-22 22:00']);
  assert.deepEqual(heures([rx('2026-12-21T10:00', { rythme: { type: 'jours', intervalle: 2, heures: ['10:30'] } })], '2026-12-20T00:00', '2026-12-26T00:00'), ['12-21 10:30', '12-23 10:30', '12-25 10:30']);
  assert.deepEqual(heures([rx('2026-03-27T10:00', { rythme: { type: 'jours', intervalle: 2, heures: ['10:30'] } })], '2026-03-28T00:00', '2026-04-03T00:00'), ['03-29 10:30', '03-31 10:30', '04-02 10:30']);
  assert.deepEqual(heures([rx('2026-10-24T08:00', { rythme: { type: 'heures', heures: ['08:00'] } })], '2026-10-24T00:00', '2026-10-27T00:00'), ['10-24 08:00', '10-25 08:00', '10-26 08:00']);
  assert.deepEqual(heures([rx('2026-12-21T10:00', { rythme: { type: 'une' } })], '2026-12-20T00:00', '2026-12-26T00:00'), ['12-21 10:00']);
  assert.deepEqual(heures([rx('2026-12-21T10:00', { rythme: { type: 'besoin', indication: 'douleur' } })], '2026-12-20T00:00', '2026-12-26T00:00'), []);
});

test('Horaires prévus : l’ancien rythme vaut jusqu’à la modification ; suspension, reprise, arrêt', () => {
  const r = rx('2026-12-20T07:00'), m = chg('2026-12-21T12:00', 'PRESCRIPTION_MODIFICATION', r, Object.assign({}, r.data, { rythme: { type: 'heures', heures: ['12:00', '22:00'] } }));
  assert.deepEqual(heures([r, m], '2026-12-21T00:00', '2026-12-23T00:00'), ['12-21 08:00', '12-21 12:00', '12-21 22:00', '12-22 12:00', '12-22 22:00']);
  const s = [r, chg('2026-12-20T12:00', 'PRESCRIPTION_ETAT', r, { etat: 'suspendue' }), chg('2026-12-21T12:00', 'PRESCRIPTION_ETAT', r, { etat: 'reprise' }), chg('2026-12-22T09:00', 'PRESCRIPTION_ETAT', r, { etat: 'arretee' })];
  assert.deepEqual(heures(s, '2026-12-20T00:00', '2026-12-25T00:00'), ['12-20 08:00', '12-21 20:00', '12-22 08:00']);
});

test('Perfusion : poche suivante à la fin calculée de la dernière poche posée', () => {
  const r = rx('2026-12-22T08:00', { voie: 'IV', quantite: '', unite: '', rythme: { type: 'continu' }, perfusion: { poche: 500, mode: '24h', valeur: 1500, materiel: 'gravite', gouttes: 20 } });
  assert.deepEqual(heures([r], '2026-12-22T00:00', '2026-12-24T00:00'), ['12-22 08:00']);
  const a = adm('2026-12-22T08:20', 'ide', prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:15', quantite: '' }));
  assert.deepEqual(heures([r, a], '2026-12-22T00:00', '2026-12-24T00:00'), ['12-22 16:15']);
  essai([r, a], IDE, '2026-12-22T16:30', 'ADMINISTRATION', { prises: [prise(r, { prevu: '2026-12-22T16:15', heure: '2026-12-22T16:30', quantite: '' })] });
});

test('Validation : jamais en avance, une seule fois, motif et justification demandés, rôle', () => {
  const r = rx('2026-12-22T07:00'), v = (h, o, c, evts, cfg) => essai(evts || [r], c || IDE, h, 'ADMINISTRATION', { prises: [prise(r, Object.assign({ prevu: '2026-12-22T08:00', heure: h }, o))] }, cfg);
  v('2026-12-22T07:00'); v('2026-12-22T11:00');
  assert.throws(() => v('2026-12-22T07:00', {}, IDE, null, { planSoins: { '*': { avance: 30 } } }), /impossible avant le 22\/12 à 07:30/);
  v('2026-12-22T07:00', {}, IDE, null, { planSoins: { '*': { avance: 30 }, U1: { avance: 90 } } });
  assert.throws(() => v('2026-12-22T08:00', { heure: '2026-12-22T09:00' }), /jamais à l’avance/);
  assert.throws(() => v('2026-12-22T08:00', { prevu: '2026-12-22T09:00' }), /aucune prise prévue/);
  assert.throws(() => v('2026-12-22T08:00', { etat: 'nonfait' }), /motif/); v('2026-12-22T08:00', { etat: 'nonfait', motif: 'Refus du patient' });
  v('2026-12-22T08:00', { etat: 'nonfait' }, IDE, null, { prescriptions: { obligatoires: { motifNonAdm: false } } });
  assert.throws(() => v('2026-12-22T08:00', { quantite: '2' }), /diffère/); v('2026-12-22T08:00', { quantite: '0,5', justification: 'avis du médecin (fictif)' });
  assert.throws(() => v('2026-12-22T08:00', {}, AS), /rôle/); assert.throws(() => v('2026-12-22T08:00', {}, { id: 'med', roles: ['MEDECIN'], services: ['U1'] }), /rôle/);
  assert.throws(() => v('2026-12-22T08:30', {}, IDE, [r, adm('2026-12-22T08:10', 'autre', prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:10' }))]), /déjà validé par autre/);
  assert.throws(() => v('2026-12-22T08:30', {}, IDE, [r, chg('2026-12-22T07:30', 'PRESCRIPTION_ETAT', r, { etat: 'suspendue' })]), /aucune prise prévue/);
  const s = rx('2026-12-22T07:00', { id: 'R2', categorie: 'soin', libelle: 'Aide à la toilette', qui: 'as' });
  essai([s], AS, '2026-12-22T08:00', 'ADMINISTRATION', { prises: [prise(s, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:00', quantite: '' })] });
});

test('Si besoin : intervalle minimum et maximum prescrits, même traitement sur toutes les lignes ; jamais à l’avance', () => {
  const b = rx('2026-12-22T00:00', { id: 'B', rythme: { type: 'besoin', indication: 'douleur', minimum: '6', maximum: '3' } }), r = rx('2026-12-22T00:00', { id: 'R', libelle: 'PARACETAMOL (fictif)' });
  const don = (h, x) => adm(h, 'ide', prise(x || b, { heure: h, prevu: x ? h : '' })), v = (evts, h, o) => essai(evts, IDE, h, 'ADMINISTRATION', { prises: [prise(b, Object.assign({ heure: h }, o))] });
  v([b, r], '2026-12-22T06:00');
  assert.throws(() => v([b, r, don('2026-12-22T08:00', r)], '2026-12-22T12:00'), /6 h entre deux prises.*22\/12 à 14:00/);
  v([b, r, don('2026-12-22T08:00', r)], '2026-12-22T14:00');
  // Saisie après coup, trop proche d'une prise déjà tracée ensuite
  assert.throws(() => v([b, don('2026-12-22T12:00')], '2026-12-22T13:00', { heure: '2026-12-22T09:00' }), /entre deux prises/);
  const trois = ['2026-12-22T02:00', '2026-12-22T08:00', '2026-12-22T14:00'].map((h) => don(h));
  assert.throws(() => v([b].concat(trois), '2026-12-22T20:00'), /maximum prescrit de 3/); v([b].concat(trois), '2026-12-23T02:00');
  assert.throws(() => v([b], '2026-12-22T10:00', { etat: 'nonfait', motif: 'x' }), /rien n’était prévu/);
  // Deux lignes du même envoi
  assert.throws(() => essai([b], IDE, '2026-12-22T10:00', 'ADMINISTRATION', { prises: [prise(b, { heure: '2026-12-22T09:00' }), prise(b, { heure: '2026-12-22T10:00' })] }), /entre deux prises/);
  // Une prise non administrée ne compte pas
  v([b, r, adm('2026-12-22T08:00', 'ide', prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:00', etat: 'nonfait', motif: 'Refus' }))], '2026-12-22T09:00');
});

test('Correction par l’auteur seul, problème signalé, déplacement, plan du jour', () => {
  const r = rx('2026-12-22T07:00'), x = prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:05' }), a = adm('2026-12-22T08:05', 'ide', x), c = { id: x.id, rx: 'R1', saisie: r.id };
  assert.throws(() => essai([r, a], { id: 'autre', roles: ['IDE'], services: ['U1'] }, '2026-12-22T09:00', 'ADMINISTRATION_CORRECTION', Object.assign({ etat: 'nonfait', motif: 'x', heure: '2026-12-22T08:05', raison: 'erreur' }, c)), /Seul l’agent/);
  assert.throws(() => essai([r, a], IDE, '2026-12-22T09:00', 'ADMINISTRATION_CORRECTION', Object.assign({ etat: 'nonfait', motif: 'x', heure: '2026-12-22T08:05' }, c)), /raison/);
  const cor = (by) => ev('2026-12-22T09:00', by, 'ADMINISTRATION_CORRECTION', Object.assign({ patientId: 'P1', etat: 'nonfait', motif: 'Refus du patient', heure: '2026-12-22T08:05', raison: 'mauvaise ligne (fictif)' }, c));
  assert.equal(P.reduire([r, a, cor('autre')]).plan.prises[x.id].etat, 'fait');   // écrite par un poste modifié : ignorée
  const p2 = P.reduire([r, a, cor('ide')]).plan.prises[x.id]; assert.equal(p2.etat, 'nonfait'); assert.equal(p2.corrections[0].etat, 'fait');
  const sig = (pb) => ev('2026-12-22T08:30', 'autre', 'ADMINISTRATION_SIGNALEMENT', Object.assign({ patientId: 'P1', probleme: pb }, c));
  assert.equal(PS.etatDe(P.reduire([r, a, sig('vomie')]).plan.prises[x.id]), 'partiel'); assert.equal(PS.etatDe(P.reduire([r, a, sig('retrouvee')]).plan.prises[x.id]), 'nonfait');
  assert.throws(() => essai([r, a], IDE, '2026-12-22T09:00', 'ADMINISTRATION_SIGNALEMENT', Object.assign({ probleme: 'autre' }, c)), /précisez/);
  // Déplacement
  const dep = { rx: 'R1', saisie: r.id, prevu: '2026-12-22T20:00', vers: '2026-12-22T18:30', motif: 'permission (fictif)' };
  essai([r, a], IDE, '2026-12-22T17:30', 'ADMINISTRATION_DEPLACEMENT', dep);
  assert.throws(() => essai([r, a], IDE, '2026-12-22T17:30', 'ADMINISTRATION_DEPLACEMENT', Object.assign({}, dep, { motif: '' })), /motif/);
  assert.throws(() => essai([r, a], IDE, '2026-12-22T17:30', 'ADMINISTRATION_DEPLACEMENT', Object.assign({}, dep, { prevu: '2026-12-22T08:00' })), /déjà validée/);
  const evts = [r, a, ev('2026-12-22T17:30', 'ide', 'ADMINISTRATION_DEPLACEMENT', Object.assign({ patientId: 'P1' }, dep))], st = P.reduire(evts), ps = [st.prescriptions.R1], o = PS.options({}, 'U1');
  essai(evts, IDE, '2026-12-22T17:35', 'ADMINISTRATION', { prises: [prise(r, { prevu: '2026-12-22T20:00', heure: '2026-12-22T17:35' })] });
  const plan = (h) => PS.plan(st.plan, ps, '2026-12-22T00:00', '2026-12-23T12:00', PS.ms(h), o).map((y) => y.place.slice(11) + ' ' + y.statut);
  assert.deepEqual(plan('2026-12-22T17:35'), ['08:00 fait', '18:30 afaire', '08:00 avenir']); assert.deepEqual(plan('2026-12-22T19:31')[1], '18:30 retard');
  assert.equal(PS.attendues(st.plan, ps, PS.ms('2026-12-22T19:31'), o).length, 1);
});

test('Même prise validée sur deux postes : les deux restent, le doublon est signalé ; une seule fois : terminée une fois faite', () => {
  const r = rx('2026-12-22T07:00'), f = (by) => adm('2026-12-22T08:05', by, prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:05' })), st = P.reduire([r, f('a'), f('b')]);
  const y = PS.plan(st.plan, [st.prescriptions.R1], '2026-12-22T00:00', '2026-12-22T12:00', PS.ms('2026-12-22T09:00'), PS.options({}, 'U1'));
  assert.equal(y.length, 1); assert.equal(y[0].doubles.length, 1);
  const u = rx('2026-12-22T07:00', { rythme: { type: 'une' } }), fait = P.reduire([u, adm('2026-12-22T07:10', 'a', prise(u, { prevu: '2026-12-22T07:00', heure: '2026-12-22T07:10' }))]).prescriptions.R1;
  assert.equal(P.statut(P.reduire([u]).prescriptions.R1, PS.ms('2026-12-23T07:00')), 'cours'); assert.equal(P.statut(fait, PS.ms('2026-12-23T07:00')), 'terminee');
});

test('Lecture des changements : chaque infirmier, sans bloquer par défaut ; équipe, blocage, durée', () => {
  const r = rx('2026-12-22T07:00'), st0 = P.reduire([r]), lire = (st, a, cfg, h) => PS.aLire(st.plan, Object.values(st.prescriptions), a, PS.ms(h || '2026-12-22T09:00'), PS.options(cfg || {}, 'U1')).map((x) => x.changement.type);
  assert.deepEqual(lire(st0, 'ide'), ['nouvelle']); assert.deepEqual(lire(st0, 'med'), []); assert.deepEqual(lire(st0, 'ide', null, '2026-12-30T09:00'), []);
  const lu = (by) => ev('2026-12-22T08:00', by, 'PRESCRIPTION_LECTURE', { patientId: 'P1', lectures: [{ id: 'R1', jusqua: r.at }] }), st1 = P.reduire([r, lu('ide')]);
  assert.deepEqual(lire(st1, 'ide'), []); assert.deepEqual(lire(st1, 'ide2'), ['nouvelle']); assert.deepEqual(lire(st1, 'ide2', { planSoins: { U1: { lecture: { qui: 'equipe' } } } }), []);
  const arret = chg('2026-12-22T08:30', 'PRESCRIPTION_ETAT', r, { etat: 'arretee' }); assert.deepEqual(lire(P.reduire([r, lu('ide'), arret]), 'ide'), ['arretee']);
  const v = (evts, cfg) => essai(evts, IDE, '2026-12-22T08:10', 'ADMINISTRATION', { prises: [prise(r, { prevu: '2026-12-22T08:00', heure: '2026-12-22T08:10' })] }, cfg), bloquant = { planSoins: { '*': { lecture: { bloquant: true } } } };
  v([r]); assert.throws(() => v([r], bloquant), /J’ai lu/); v([r, lu('ide')], bloquant);
  assert.throws(() => essai([r, arret], IDE, '2026-12-22T09:00', 'PRESCRIPTION_LECTURE', { lectures: [{ id: 'R1', jusqua: r.at }] }), /vient de changer/);
  assert.throws(() => essai([r], AS, '2026-12-22T09:00', 'PRESCRIPTION_LECTURE', { lectures: [{ id: 'R1', jusqua: r.at }] }), /administrent/);
});

test('Droits : le cadre règle ses services ; lecture du journal selon la ligne validée', () => {
  const c = P.contrat.reglages.cadre.planSoins, cadre = { roles: ['CADRE'], services: ['U1'] };
  assert.equal(c({}, { U1: { avance: 30 } }, cadre), true); assert.equal(c({}, { '*': { avance: 30 } }, cadre), false); assert.equal(c({ U2: { avance: 5 } }, {}, cadre), false);
  const o = PS.options({ planSoins: { '*': { avance: 5000, motifs: ['A', 'A', ''] }, U1: { lecture: { jours: 3 } } } }, 'U1'); assert.equal(o.avance, 60); assert.deepEqual(o.motifs, ['A']); assert.equal(o.lecture.jours, 3); assert.equal(o.lecture.qui, 'chaque');
  const r = rx('2026-12-22T07:00'), s = rx('2026-12-22T07:00', { id: 'R2', categorie: 'soin', qui: 'as' }), t = (id) => [r, s].find((x) => x.id === id);
  const d = (x, role) => P.droitSaisie('ADMINISTRATION', { prises: [].concat(x).map((y) => prise(y)) }, [role], ACTIF, t);
  assert.equal(d(r, 'IDE'), true); assert.equal(d(r, 'AS'), false); assert.equal(d(s, 'AS'), true); assert.equal(d([s, r], 'AS'), false); assert.equal(d(r, 'CADRE'), false);
});
