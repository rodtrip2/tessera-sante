// SPDX-License-Identifier: EUPL-1.2
// Information médicale : séquences, présence, isolement, dépendance, codage, fichier (0.160.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
require('../app/js/module-isocont.js');
const R = require('../app/js/module-recueil.js');
const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const CFG = { validations: { etats: { 'information-medicale': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }], recueil: { U1: { um: '1001' }, U2: { um: '1002' } } };
const ms = (x) => new Date(x).getTime(), iso = (x) => new Date(x).toISOString(), MAINTENANT = ms('2026-04-10T12:00');
let n = 0;
const parcours = (l) => l.map(([type, du, o]) => Object.assign({ type, du: iso(du), service: 'U1' }, o));
const sejour = (o) => Object.assign({ id: 'S1', entree: '2026-01-10', sortie: '', service: 'U1', iep: '7900001', parcours: parcours([['entree', '2026-01-10T00:00']]) }, o);
const fiche = (o) => Object.assign({ id: 'P1', ipp: '0001', naissance: '1980-02-03', sexe: 'F', modes: [{ mode: 'SL', date: ms('2026-01-10T00:00') }] }, o);
const seqs = (f, sj, c, t) => R.sequences(f, sj, { config: c || CFG, maintenant: t || MAINTENANT });
const bornes = (l) => l.map((x) => [x.du, x.au]);
const ev = (type, data, le) => ({ v: 1, id: 'e' + (++n), at: iso(le || '2026-02-01T10:00'), by: 'cad', type, data: Object.assign({ patientId: 'P1', sejour: 'S1', service: 'U1', nom: 'Cadre (fictif)' }, data) });
const AVQ = { habillage: 1, deplacement: 2, alimentation: 1, continence: 1, comportement: 3, communication: 2 };
const completer = (evts, f, sj, i, periodes) => { const o = { config: CFG, maintenant: MAINTENANT, ids: [f.id], periodes: periodes || [] }; return R.completer(R.reduire(evts), f, sj, seqs(f, sj)[i], o); };
const essai = (type, data, roles, config) => R.controler(type, Object.assign({ patientId: 'P1', sejour: 'S1', service: 'U1' }, data), { compte: { id: 'x', roles }, config: config || CFG, maintenant: MAINTENANT });

test('Séquences : coupure au dernier jour du mois, chacune commence le jour où la précédente finit', () => {
  assert.deepEqual(bornes(seqs(fiche(), sejour({ sortie: '2026-03-06' }))), [['2026-01-10', '2026-01-31'], ['2026-01-31', '2026-02-28'], ['2026-02-28', '2026-03-06']]);
  assert.deepEqual(bornes(seqs(fiche(), sejour({ entree: '2026-04-01' }))), [['2026-04-01', '']]);                       // en cours
  assert.deepEqual(bornes(seqs(fiche(), sejour({ entree: '2026-01-31', sortie: '2026-02-03' }))), [['2026-01-31', '2026-02-03']]);
  assert.deepEqual(bornes(seqs(fiche(), sejour({ entree: '2026-02-03', sortie: '2026-02-03' }))), [['2026-02-03', '2026-02-03']]);
  assert.deepEqual(seqs(fiche(), sejour({ entree: '2026-05-01' })), []); assert.deepEqual(seqs(fiche(), sejour({ entree: '' })), []);
});

test('Séquences : changement d’unité ou de mode légal, pas entre deux modes de même code ; patient détenu', () => {
  const sj = sejour({ sortie: '2026-01-25', service: 'U2', parcours: parcours([['entree', '2026-01-10T00:00'], ['mutation', '2026-01-15T14:00', { de: 'U1', service: 'U2' }]]) });
  let l = seqs(fiche({ modes: [{ mode: 'SDTU', date: ms('2026-01-10T09:00') }, { mode: 'SDT', date: ms('2026-01-12T09:00') }, { mode: 'SL', date: ms('2026-01-20T09:00') }] }), sj);
  assert.deepEqual(l.map((x) => [x.du, x.au, x.um, x.legal]), [['2026-01-10', '2026-01-15', '1001', '7'], ['2026-01-15', '2026-01-20', '1002', '7'], ['2026-01-20', '2026-01-25', '1002', '1']]);
  assert.deepEqual(l.map((x) => [x.premiere, x.derniere]), [[true, false], [false, false], [false, true]]);
  l = seqs(fiche({ detenu: true, modes: [{ mode: 'SDRE', date: ms('2026-01-10T09:00') }] }), sejour()); assert.equal(l[0].legal, '6');
  // Unité hors du champ de la psychiatrie : passage compté à part, sortie par mutation
  l = seqs(fiche(), sj, Object.assign({}, CFG, { recueil: { U1: { um: '1001' }, U2: { champ: 'aucun' } } }));
  assert.deepEqual(l.map((x) => [x.du, x.au, x.derniere, x.versAutreChamp]), [['2026-01-10', '2026-01-15', true, true]]);
});

test('Jours de présence : nuits passées dans l’unité, sans les permissions ; décès compté', () => {
  const p = parcours([['entree', '2026-01-10T00:00'], ['permission', '2026-01-12T14:00'], ['retourPermission', '2026-01-14T10:00'], ['permission', '2026-01-15T09:00'], ['retourPermission', '2026-01-15T18:00']]);
  assert.equal(seqs(fiche(), sejour({ sortie: '2026-01-20', parcours: p }))[0].jours, 8);
  const l = seqs(fiche(), sejour({ sortie: '2026-03-06' })); assert.equal(l.reduce((t, x) => t + x.jours, 0), R.ecart('2026-01-10', '2026-03-06'));   // aucun jour perdu ni compté deux fois
  assert.equal(completer([], fiche(), sejour({ sortie: '2026-01-20', modeSortie: 'Décès' }), 0).jours, 11);
});

test('Jours d’isolement : jours touchés par au moins deux heures continues, contention exclue, jour commun compté une fois', () => {
  const p = (d, f, o) => Object.assign({ mesure: 'M' + d, patientId: 'P1', nature: 'Isolement', dedie: true, debut: ms(d), fin: f ? ms(f) : null }, o), f = fiche(), sj = sejour({ sortie: '2026-02-10' });
  const jours = (l, i) => R.joursIsolement(l, seqs(f, sj)[i], MAINTENANT);
  assert.equal(jours([p('2026-01-12T10:00', '2026-01-12T11:59')], 0), 0); assert.equal(jours([p('2026-01-12T10:00', '2026-01-12T12:00')], 0), 1);
  assert.equal(jours([p('2026-01-12T23:00', '2026-01-13T01:30')], 0), 2);
  assert.equal(jours([p('2026-01-12T10:00', '2026-01-12T11:00'), p('2026-01-12T11:00', '2026-01-12T12:30', { dedie: false })], 0), 1);   // changement de lieu
  assert.equal(jours([p('2026-01-12T10:00', '2026-01-14T10:00', { nature: 'Contention' })], 0), 0);
  const long = [p('2026-01-30T08:00', '2026-02-02T08:00')]; assert.deepEqual([jours(long, 0), jours(long, 1)], [1, 3]);
  // Sans droit de lecture sur Isolement et contention : inconnu, jamais zéro
  const r = R.completer(R.reduire([]), f, sj, seqs(f, sj)[0], { config: CFG, maintenant: MAINTENANT, periodes: null });
  assert.equal(r.isolement, null); assert.ok(r.points.some((x) => x.quoi === 'isolement'));
});

test('Points à compléter : tout ce qui manque, puis séquence à relire, relue, modifiée', () => {
  const f = fiche(), sj = sejour({ sortie: '2026-01-20', modeSortie: 'Domicile' });
  const vide = completer([], fiche({ ipp: '', sexe: '', modes: [] }), sj, 0); assert.equal(R.etat(vide), 'completer');
  ['IPP', 'Sexe', 'Mode légal', 'Mode d’entrée', 'Dépendance à coter', 'Diagnostic'].forEach((x) => assert.ok(vide.points.some((y) => y.libelle.includes(x)), x));
  const e = [ev('RECUEIL_AVQ', { date: '2026-01-11', avq: AVQ }), ev('RECUEIL_SEJOUR', { du: '2026-01-10', entree: '8/5' }), ev('RECUEIL_SEQUENCE', { du: '2026-01-10', dp: { code: 'f20.0', libelle: 'x' }, da: [{ code: 'Z59.0' }] })];
  let r = completer(e, f, sj, 0); assert.deepEqual(r.points, []); assert.equal(R.etat(r), 'relire'); assert.equal(r.sortie.mode, '8');
  const relu = e.concat([ev('RECUEIL_RELECTURE', { du: '2026-01-10', empreinte: r.empreinte }, '2026-02-02T10:00')]);
  assert.equal(R.etat(completer(relu, f, sj, 0)), 'relue');
  assert.equal(R.etat(completer(relu, fiche({ sexe: 'M' }), sj, 0)), 'modifiee');
  assert.equal(completer(relu.concat([{ v: 1, id: 'f', at: iso('2026-02-03T10:00'), by: 'cad', type: 'RECUEIL_FICHIER', data: { service: 'U1', du: '2026-01', au: '2026-01', nombre: 1, incompletes: 0, sequences: [['S1', '2026-01-10', r.empreinte]] } }]), f, sj, 0).transmise.aJour, true);
  // Une correction de l'entrée d'un jour plus tôt garde le codage dans la séquence qui contient sa date
  assert.equal(completer(e, f, sejour({ entree: '2026-01-09', sortie: '2026-01-20' }), 0).dp.code, 'F20.0');
  assert.deepEqual(seqs(f, sj)[0].debutPassage, '2026-01-10');
});

test('Dépendance : redemandée à chaque séquence et après le délai ; l’évaluation précédente reste proposée', () => {
  const f = fiche(), sj = sejour({ entree: '2026-03-01' }), a = (d) => [ev('RECUEIL_AVQ', { date: d, avq: AVQ })], point = (l, i) => (completer(l, f, sj, i).points.filter((x) => x.quoi === 'dependance')[0] || {}).libelle;
  assert.equal(point(a('2026-03-02'), 0), undefined); assert.match(point(a('2026-03-02'), 1), /confirmer/); assert.equal(completer(a('2026-03-02'), f, sj, 1).dependance.evaluation.date, '2026-03-02');
  assert.equal(point(a('2026-04-02'), 1), undefined); assert.match(point(a('2026-04-02'), 0), /coter/);   // jamais une évaluation postérieure
  const q = seqs(f, sj)[1], x = { avq: [{ date: '2026-04-01', avq: AVQ }] }; assert.equal(R.dependance(x, q, 9).ancienne, true); assert.equal(R.dependance(x, q, 0).ancienne, false);
});

test('Droits et contrôles : livré désactivé ; infirmier cote, cadre et médecin codent, codes impossibles refusés', () => {
  const q = { du: '2026-01-10', dp: { code: 'F20.0' }, da: [] }, a = { date: '2026-01-11', avq: AVQ };
  essai('RECUEIL_AVQ', a, ['IDE']); essai('RECUEIL_SEQUENCE', q, ['MEDECIN']); essai('RECUEIL_SEQUENCE', q, ['CADRE']);
  assert.throws(() => essai('RECUEIL_AVQ', a, ['IDE'], {}), /désactivée/); assert.throws(() => essai('RECUEIL_SEQUENCE', q, ['IDE']), /rôle/);
  ['AS', 'SECRETAIRE', 'ADMIN'].forEach((r) => assert.throws(() => essai('RECUEIL_AVQ', a, [r]), /rôle/, r)); assert.throws(() => essai('RECUEIL_FICHIER', { du: '2026-01', au: '2026-01' }, ['MEDECIN']), /rôle/);
  assert.throws(() => essai('RECUEIL_AVQ', { date: '2026-01-11', avq: { habillage: 1 } }, ['IDE']), /six/); assert.throws(() => essai('RECUEIL_AVQ', { date: '2026-05-01', avq: AVQ }, ['IDE']), /à venir/);
  const refus = (o, r) => assert.throws(() => essai('RECUEIL_SEQUENCE', Object.assign({}, q, o), ['CADRE']), r);
  refus({ dp: { code: 'X84' } }, /cause externe/); refus({ dp: { code: 'bouffée' } }, /CIM-10/); refus({ dp: null, da: [{ code: 'F20.0' }] }, /principal/); refus({ da: [{ code: 'F20.0' }] }, /répété/); refus({ legal: '2' }, /inconnu/);
  essai('RECUEIL_SEJOUR', { du: '2026-01-10', entree: '6/1' }, ['CADRE']); assert.throws(() => essai('RECUEIL_SEJOUR', { du: '2026-01-10', entree: '6/9' }, ['CADRE']), /inconnus/);
  assert.deepEqual(SIC.validations.catalogue().filter((x) => x.module === 'recueil').map((x) => [x.code, x.existante]), [['information-medicale', false]]);
});

test('Réglages : service, puis établissement, puis proposés ; numéro d’unité jamais hérité ; valeurs inconnues ignorées', () => {
  const c = { recueil: { '*': { delaiAvq: 15, um: '9', forme: '99', legaux: { SDT: '', SDRE: '2' }, sorties: { 'Domicile': '8/7' } }, U1: { um: '1001', forme: '01P' } } };
  const o = R.options(c, 'U1'); assert.deepEqual([o.um, o.forme, o.delaiAvq, o.legaux.SDT, o.legaux.SDRE, o.sorties.Domicile], ['1001', '01P', 15, '', '3', '8/7']);
  assert.deepEqual([R.options(c, 'U2').um, R.options(c, 'U2').forme], ['', '01']);
});

test('Isolement et contention : périodes lues dans Isocont sans les pauses, type selon le lieu, suites de 48 heures', () => {
  const t = (x) => ms('2026-01-12T' + x), st = { mesures: { M1: { id: 'M1', patientId: 'P1', type: 'Isolement', service: 'U1', debut: t('08:00'), fin: t('20:00'), segments: [{ debut: t('08:00'), service: 'U1', csi: true }, { debut: t('14:00'), service: 'U1', csi: false }], pauses: [{ debut: t('10:00'), reprise: t('11:00') }] }, M2: { id: 'M2', patientId: 'P2', type: 'Contention', service: 'U1', debut: t('08:00'), annulee: true } } };
  const p = SIC.modules.lire('isocont.periodes', st, {});
  assert.deepEqual(p.map((x) => [x.debut, x.fin, x.dedie]), [[t('08:00'), t('10:00'), true], [t('11:00'), t('14:00'), true], [t('14:00'), t('20:00'), false]]);
  const f = fiche(), sj = sejour({ sortie: '2026-01-20' }), c = { mesure: 'C1', patientId: 'P1', nature: 'Contention', debut: t('09:00'), fin: t('12:00') };
  let r = completer([], f, sj, 0, p.concat([c])); assert.deepEqual(r.mesures.map((m) => m.type), ['A', 'A', 'B', '']); assert.ok(r.points.some((x) => /Type de contention/.test(x.libelle)));
  const detail = {}; R.DETAIL_MESURE.forEach((x) => { detail[x.code] = '0'; }); detail.violence = '2';
  r = completer([ev('RECUEIL_MESURE', { mesure: 'C1', typeMesure: 'C', detail }), ev('RECUEIL_MESURE', { mesure: 'M1', detail })], f, sj, 0, p.concat([c]));
  assert.ok(!r.points.some((x) => x.quoi === 'mesures')); const l = R.lignesMesures([{ f, sj, r }]); assert.equal(l.length, 5); assert.ok(l.every((x) => x.length === l[0].length));
  const H = 36e5, s = R.suites([{ mesure: 'a', debut: 0, fin: H }, { mesure: 'b', debut: 48 * H, fin: 49 * H }, { mesure: 'c', debut: 97 * H, fin: null }]); assert.deepEqual(Object.values(s), [1, 1, 2]);
});

test('Fichier : aucun nom ni prénom, une colonne par valeur, points à compléter visibles', () => {
  const f = fiche({ nom: 'NOMFICTIF', prenom: 'Prénomfictif' }), r = completer([], f, sejour({ sortie: '2026-01-20' }), 0), l = R.lignesSequences([r]);
  assert.equal(l[1].length, l[0].length); assert.doesNotMatch(JSON.stringify(l), /nomfictif/i); assert.equal(l[1][l[0].indexOf('IPP')], '0001'); assert.equal(l[1][l[0].indexOf('Sexe')], '2'); assert.match(l[1][l[1].length - 1], /Diagnostic/);
});

test('Jeu de démonstration : saisies acceptées, tous les états montrés', () => {
  const PT = SIC.modules.obtenir('patients'), IC = SIC.modules.obtenir('isocont'); SIC.recueil = R; require('../app/js/demo.js');
  const l = SIC.donneesFictives({}), cfg = {}; l.filter((e) => e.type === 'CONFIG').forEach((e) => { cfg[e.data.cle] = e.data.valeur; });
  const roles = { 'demo-a': ['IDE'], 'demo-d': ['CADRE'] }, maintenant = Date.now(), saisies = l.filter((e) => R.TYPES.includes(e.type)); assert.ok(saisies.length > 10);
  saisies.forEach((e) => R.controler(e.type, e.data, { compte: { id: e.by, roles: roles[e.by] }, config: cfg, maintenant }));
  const st = R.reduire(l), vus = {}, periodes = SIC.modules.lire('isocont.periodes', IC.saisies.reduire(l), {});
  Object.values(PT.saisies.reduire(l).fiches).forEach((f) => (f.sejours || []).forEach((sj) => R.sequences(f, sj, { config: cfg, maintenant }).forEach((q) => {
    const r = R.completer(st, f, sj, q, { config: cfg, maintenant, periodes: periodes.filter((x) => x.patientId === f.id) }); (vus[R.etat(r)] = vus[R.etat(r)] || []).push([f.id, r.du, r.au, r.jours, r.isolement].concat(r.points.map((p) => p.libelle)).join(' ; '));
  })));
  if (process.env.VOIR) console.log(JSON.stringify(vus, null, 1));
  assert.deepEqual(Object.keys(R.LIB_ETATS).filter((k) => !vus[k]), []);
});
