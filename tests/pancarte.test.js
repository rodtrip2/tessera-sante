// SPDX-License-Identifier: EUPL-1.2
// Pancarte : mesures, seuils prescrits, lien avec les soins du plan (0.134.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const PS = require('../app/js/plan-soins.js'), PA = require('../app/js/pancarte.js'), L = require('../app/js/listes-soins.js'), P = require('../app/js/module-prescriptions.js');
const ACTIF = { validations: { etats: { prescriptions: { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' } } } };
let n = 0;
const K = { patientId: 'P1', sejour: 'S1', service: 'U1' };
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data: Object.assign({}, K, data) });
const surv = (o) => ev('2026-12-21T07:00', 'med', 'PRESCRIPTION', Object.assign({ id: 'R1', categorie: 'soin', liste: 'surveillances', element: 'SUR-PAR', libelle: 'Paramètres vitaux', qui: 'as', origine: 'medicale', mesures: ['pas', 'pad', 'fc', 'temp'], seuils: { pas: { bas: '90', haut: '160' }, temp: { haut: '38,5' }, gly: { bas: '1' } }, rythme: { type: 'heures', heures: ['08:00', '18:00'] }, debut: '2026-12-21T07:00' }, o));
const mes = (le, by, valeurs, o) => ev(le, by, 'MESURE', Object.assign({ id: 'M' + (++n), heure: le, valeurs, nom: by }, o));
const essai = (evts, roles, maintenant, type, data, config) => P.controler(type, Object.assign({}, K, data), { compte: { id: 'ide', roles, services: ['U1'] }, etat: P.reduire(evts), config: Object.assign({}, ACTIF, config), maintenant: PS.ms(maintenant) });
const M = (valeurs, o) => Object.assign({ id: 'N1', heure: '2026-12-22T08:10', valeurs }, o);

test('Saisie : bornes, heure, pression artérielle, douleur, droits', () => {
  const t = '2026-12-22T08:15', ok = (v, o, c) => essai([], ['AS'], t, 'MESURE', M(v, o), c);
  ok({ pas: '120', pad: '80', temp: '37,2' }); ok({ pas: '90' });
  assert.throws(() => ok({}), /au moins une mesure/);
  assert.throws(() => ok({ temp: '372' }), /entre 25 et 45/);
  assert.throws(() => ok({ fc: 'abc' }), /Pouls/);
  assert.throws(() => ok({ fc: '72,5' }), /nombre entier/);
  assert.throws(() => ok({ pad: '80' }), /systolique/);
  assert.throws(() => ok({ pas: '80', pad: '120' }), /diastolique est inférieure/);
  assert.throws(() => ok({ fc: '80' }, { heure: '2026-12-22T09:00' }), /jamais à l’avance/);
  assert.throws(() => ok({ dou: '6' }, { douleur: { echelle: 'EVS' } }), /entre 0 et 4/);
  assert.throws(() => ok({ dou: '6' }), /échelle/);
  assert.throws(() => ok({ pas: '120' }, {}, { prescriptions: { obligatoires: { lieuPa: true } } }), /lieu de prise/);
  assert.throws(() => essai([], ['CADRE'], t, 'MESURE', M({ fc: '80' })), /rôle/);
});

test('Correction par l’auteur seulement, première saisie gardée ; retrait', () => {
  const m = mes('2026-12-22T08:00', 'ide', { fc: '80' }), c = { id: m.data.id, saisie: m.id, heure: '2026-12-22T08:00', valeurs: { fc: '88' }, raison: 'erreur' };
  essai([m], ['IDE'], '2026-12-22T09:00', 'MESURE_CORRECTION', c);
  assert.throws(() => essai([m], ['IDE'], '2026-12-22T09:00', 'MESURE_CORRECTION', Object.assign({}, c, { raison: '' })), /raison/);
  assert.throws(() => essai([mes('2026-12-22T08:00', 'autre', { fc: '80' }, { id: 'X' })], ['IDE'], '2026-12-22T09:00', 'MESURE_CORRECTION', Object.assign({}, c, { id: 'X', saisie: 'e' + n })), /Seul l’agent/);
  let st = P.reduire([m, ev('2026-12-22T09:00', 'autre', 'MESURE_CORRECTION', c)]);
  assert.equal(st.mesures[m.data.id].valeurs.fc, 80);
  st = P.reduire([m, ev('2026-12-22T09:00', 'ide', 'MESURE_CORRECTION', c)]);
  assert.equal(st.mesures[m.data.id].valeurs.fc, 88); assert.equal(st.mesures[m.data.id].corrections[0].valeurs.fc, 80);
  st = P.reduire([m, ev('2026-12-22T09:00', 'ide', 'MESURE_CORRECTION', { id: m.data.id, saisie: m.id, retiree: true, raison: 'mauvais patient' })]);
  assert.equal(PA.dePatient(st.mesures, 'P1', 'S1').length, 0); assert.equal(PA.dePatient(st.mesures, 'P1', 'S1', true).length, 1);
});

test('Seuils écrits par le prescripteur : signalés, seulement pour les mesures reliées et une prescription en vigueur', () => {
  const r = surv(), st = P.reduire([r, mes('2026-12-21T08:00', 'ide', { pas: '85', pad: '50', gly: '0,5' }, { id: 'A' }), mes('2026-12-21T18:00', 'ide', { temp: '38,5' }, { id: 'B' }), mes('2026-12-21T19:00', 'ide', { temp: '38,6' }, { id: 'C' }), ev('2026-12-21T20:00', 'med', 'PRESCRIPTION_ETAT', { id: 'R1', saisie: r.id, etat: 'arretee' }), mes('2026-12-21T21:00', 'ide', { temp: '39' }, { id: 'D' })]);
  assert.deepEqual(st.prescriptions.R1.seuils, { pas: { bas: 90, haut: 160 }, temp: { haut: 38.5 } });
  assert.deepEqual(['A', 'B', 'C', 'D'].map((k) => st.mesures[k].hors.map((x) => x.code + ' ' + x.sens).join()), ['pas bas', '', 'temp haut', '']);
  assert.match(P.resume(st.prescriptions.R1), /appeler le médecin si pression artérielle systolique moins de 90 mmHg ou plus de 160 mmHg ; température plus de 38,5 °C/);
});

test('Température corrigée selon le lieu : seulement si l’établissement l’active, valeur mesurée gardée', () => {
  const c = { pancarte: { '*': { correction: { active: true, valeurs: { Axillaire: 0.5 } } } } }, t = '2026-12-22T08:15';
  assert.equal(PA.correctionDe(PA.options({}, 'U1'), 'Axillaire'), 0);
  essai([], ['IDE'], t, 'MESURE', M({ temp: '37,2' }, { lieux: { temp: 'Axillaire' }, correction: 0.5 }), c);
  assert.throws(() => essai([], ['IDE'], t, 'MESURE', M({ temp: '37,2' }, { lieux: { temp: 'Axillaire' }, correction: 0.5 })), /correction/);
  assert.throws(() => essai([], ['IDE'], t, 'MESURE', M({ temp: '37,2' }, { lieux: { temp: 'Axillaire' } }), c), /correction/);
  const m = P.reduire([mes('2026-12-22T08:00', 'ide', { temp: '37,2' }, { id: 'A', correction: 0.5 })]).mesures.A;
  assert.equal(PA.valeur(m, 'temp'), 37.7); assert.equal(m.valeurs.temp, 37.2);
});

test('Une mesure valide le soin prévu le plus proche, jamais à l’avance ni deux fois', () => {
  const r = surv(), st = P.reduire([r]), ps = P.dePatient(st, 'P1', 'S1'), o = PA.options({}, 'U1'), op = PS.options({}, 'U1');
  const lies = (heure, codes, etat) => PA.soinsLies((etat || st).plan, etat ? P.dePatient(etat, 'P1', 'S1') : ps, codes || ['fc'], heure, PS.ms(heure), o, op).map((x) => x.prevu);
  assert.deepEqual(lies('2026-12-22T08:30'), ['2026-12-22T08:00']);
  assert.deepEqual(lies('2026-12-22T07:10'), ['2026-12-22T08:00']);
  assert.deepEqual(lies('2026-12-22T06:30'), []);   // plus d'une heure avant
  assert.deepEqual(lies('2026-12-22T10:30'), []);   // plus de deux heures après
  assert.deepEqual(lies('2026-12-22T08:30', ['poids']), []);
  const prise = { id: 'A1', rx: 'R1', saisie: r.id, prevu: '2026-12-22T08:00', heure: '2026-12-22T08:10', etat: 'fait', quantite: '' };
  essai([r], ['AS'], '2026-12-22T08:15', 'MESURE', M({ fc: '80' }, { prises: [prise] }));
  assert.throws(() => essai([r], ['AS'], '2026-12-22T08:15', 'MESURE', M({ poids: '80' }, { prises: [prise] })), /ne correspond pas/);
  const m = mes('2026-12-22T08:10', 'ide', { fc: '80' }, { prises: [prise] }), st2 = P.reduire([r, m]);
  assert.equal(st2.plan.prises.A1.etat, 'fait'); assert.deepEqual(lies('2026-12-22T08:30', null, st2), []);
  assert.throws(() => essai([r, m], ['AS'], '2026-12-22T08:15', 'MESURE', M({ fc: '80' }, { prises: [Object.assign({}, prise, { id: 'A2' })] })), /déjà validé/);
  // À la lecture du journal : un soin réservé à l'IDE n'est pas validé par un aide-soignant au moyen d'une mesure
  const ide = surv({ qui: 'ide' }), trouver = () => ide;
  assert.equal(P.droitSaisie('MESURE', { prises: [Object.assign({}, prise, { saisie: ide.id })] }, ['AS'], ACTIF, trouver), false);
  assert.equal(P.droitSaisie('MESURE', { valeurs: {} }, ['AS'], ACTIF, trouver), true);
});

test('Listes : mesures reliées, aller-retour en tableur ; réglages agent, service, établissement', () => {
  assert.deepEqual(L.lireElement('surveillances', { code: 'x', libelle: 'y', mesures: 'Pression artérielle, Pouls ; Température' }).element.mesures, ['pas', 'pad', 'fc', 'temp']);
  assert.equal(L.lireElement('surveillances', { code: 'x', libelle: 'y', mesures: 'inconnue' }).erreurs.length, 1);
  const l = L.versLignes('surveillances', L.DEPART.surveillances), i = l[0].indexOf('Mesures de la pancarte');
  l.slice(1).forEach((x, k) => assert.deepEqual(PA.lireCodes(x[i]).codes, L.DEPART.surveillances[k].mesures));
  assert.deepEqual(PA.mesuresDe({ categorie: 'soin', element: 'SUR-POI' }), ['poids']);
  const c = { pancarte: { '*': { lignes: ['pa', 'fc'] }, U1: { lignes: ['temp', 'zzz'] } } };
  assert.deepEqual([PA.options(c, 'U2').lignes, PA.options(c, 'U1').lignes, PA.options(c, 'U1', { lignes: ['poids'] }).lignes], [['pa', 'fc'], ['temp'], ['poids']]);
  const st = P.reduire([mes('2026-12-21T08:00', 'ide', { poids: '80', taille: '180' }), mes('2026-12-21T09:00', 'ide', { ent: '200' }), mes('2026-12-21T19:00', 'ide', { ent: '300' })]), ms = PA.dePatient(st.mesures, 'P1');
  assert.equal(PA.imc(ms), 24.7); assert.deepEqual(PA.parJour(ms, 'ent'), { '2026-12-21': 500 });
});

test('Glycémie : unité réglable, mesures et seuils convertis à l’affichage sans être modifiés (0.137.0)', () => {
  const c = { pancarte: { '*': { unites: { gly: 'mmol/l' } }, U1: { unites: { gly: 'mg/dl' } }, U3: { unites: { gly: 'onces' } } } }, u = s => PA.unite('gly', PA.options(c, s).unites);
  assert.deepEqual([PA.unite('gly', PA.options({}, 'U1').unites), u('U2'), u('U1'), u('U3')], ['g/l', 'mmol/l', 'mg/dl', 'mmol/l']);
  const st = P.reduire([surv({ mesures: ['gly'], seuils: { gly: { bas: PA.interne('gly', 4, { gly: 'mmol/l' }) } } }), mes('2026-12-21T09:00', 'ide', { gly: '0,95' }), mes('2026-12-21T10:00', 'ide', { gly: '3,9' }, { unites: { gly: 'mmol/l' } }), mes('2026-12-21T11:00', 'ide', { gly: '4' }, { unites: { gly: 'mmol/l' } }), mes('2026-12-21T12:00', 'ide', { gly: '95' }, { unites: { gly: 'mg/dl' } })]);
  const ms = PA.dePatient(st.mesures, 'P1'), vues = x => ms.map(m => PA.libValeur(m, 'gly', { gly: x }));
  assert.deepEqual([vues('g/l'), vues('mmol/l'), vues('mg/dl')], [['0,95', '0,7', '0,72', '0,95'], ['5,3', '3,9', '4', '5,3'], ['95', '70', '72', '95']]);
  assert.deepEqual(ms.map(m => m.hors.length), [0, 1, 0, 0], 'seuil prescrit comparé dans la même unité');
  assert.equal(PA.libValeurs(ms[1]), 'Glycémie capillaire 3,9 mmol/l', 'sans réglage : l’unité de la saisie');
  assert.match(P.resume(st.prescriptions.R1, { gly: 'mmol/l' }), /glycémie capillaire moins de 4 mmol\/l/);
  // Toute valeur saisie se relit à l'identique dans son unité
  for (let i = 6; i <= 555; i++) assert.equal(PA.affiche('gly', PA.interne('gly', i / 10, { gly: 'mmol/l' }), { gly: 'mmol/l' }), i / 10);
  const t = (v, x) => essai([], ['IDE'], '2026-12-22T08:15', 'MESURE', M({ gly: v }, x && { unites: { gly: x } }));
  t('12,4', 'mmol/l'); t('110', 'mg/dl'); t('1,1');
  assert.throws(() => t('110'), /entre 0,1 et 9,99 g\/l/); assert.throws(() => t('110', 'mmol/l'), /entre 0,6 et 55,5 mmol\/l/); assert.throws(() => t('5,25', 'mmol/l'), /1 chiffre au plus/); assert.throws(() => t('5', 'onces'), /Unité de mesure inconnue/);
});
