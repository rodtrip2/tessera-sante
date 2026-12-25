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
const R = require('../app/js/module-recueil.js'), RA = require('../app/js/recueil-actes.js'), RV = require('../app/js/recueil-venues.js');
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
  refus({ dp: { code: 'X84' } }, /cause externe/); refus({ dp: { code: 'bouffée' } }, /CIM-10/); refus({ dp: null, da: [{ code: 'F20.0' }] }, /principal/); refus({ da: [{ code: 'F20.0' }] }, /répété/); refus({ legal: '2' }, /inconnu/); assert.equal(R.options({}, 'U1').sorties['Sortie contre avis médical'], '4');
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
  const H = 36e5, s = R.chaines([{ mesure: 'a', nature: 'Isolement', debut: 0, fin: H }, { mesure: 'b', nature: 'Isolement', debut: 48 * H, fin: 49 * H }, { mesure: 'c', nature: 'Isolement', debut: 97 * H, fin: null }, { mesure: 'd', nature: 'Contention', type: 'C', debut: 0, fin: H }, { mesure: 'e', nature: 'Contention', type: 'E', debut: H, fin: 2 * H }]);
  assert.deepEqual(['a|0', 'b|' + 48 * H, 'c|' + 97 * H, 'd|0', 'e|' + H].map((k) => [s[k].debut / H, s[k].fin === null ? null : s[k].fin / H]), [[0, 49], [0, 49], [97, null], [0, 1], [1, 2]]);
});

test('Fichier : aucun nom ni prénom, une colonne par valeur, points à compléter visibles', () => {
  const f = fiche({ nom: 'NOMFICTIF', prenom: 'Prénomfictif' }), r = completer([], f, sejour({ sortie: '2026-01-20' }), 0), l = R.lignesSequences([r]);
  assert.equal(l[1].length, l[0].length); assert.doesNotMatch(JSON.stringify(l), /nomfictif/i); assert.equal(l[1][l[0].indexOf('IPP')], '0001'); assert.equal(l[1][l[0].indexOf('Sexe')], '2'); assert.match(l[1][l[1].length - 1], /Diagnostic/);
});

test('Format officiel : positions de l’ATIH (RPS P12, FICHCOMP 19), séquences incomplètes et mesures en cours écartées', () => {
  const cfg = Object.assign({}, CFG, { recueil: { '*': { finess: '999999999' }, U1: { um: '1001', secteur: '99G01', finessGeo: '999999998' } } }), f = fiche(), sj = sejour({ sortie: '2026-01-20', modeSortie: 'Domicile' }), t = (x) => ms('2026-01-12T' + x), detail = {}; R.DETAIL_MESURE.forEach((x) => { detail[x.code] = '0'; }); detail.violence = '2'; detail.connu = '1';
  const periodes = [{ mesure: 'M1', patientId: 'P1', nature: 'Isolement', dedie: true, debut: t('08:00'), fin: t('10:30') }, { mesure: 'M1', patientId: 'P1', nature: 'Isolement', dedie: false, debut: t('10:30'), fin: t('12:00') }];
  const e = [ev('RECUEIL_AVQ', { date: '2026-01-11', avq: AVQ }), ev('RECUEIL_SEQUENCE', { du: '2026-01-10', dp: { code: 'F20.0' }, da: [{ code: 'Z59.0' }] }), ev('RECUEIL_MESURE', { mesure: 'M1', detail })], bord = ev('RECUEIL_SEJOUR', { du: '2026-01-10', entree: '8/5', codePostal: '75001' });
  const lire = (evts, p) => { const o = { config: cfg, maintenant: MAINTENANT, ids: ['P1'], periodes: p }; return { f, sj, r: R.completer(R.reduire(evts), f, sj, seqs(f, sj, cfg)[0], o) }; };
  const manque = lire(e.concat([ev('RECUEIL_SEJOUR', { du: '2026-01-10', entree: '8/5' })]), periodes); assert.deepEqual(manque.r.points.map((x) => x.libelle), ['Code postal de résidence à saisir']); assert.equal(R.officiels([manque]).ecartees, 1);
  const o = R.officiels([lire(e.concat([bord]), periodes)]), l = o.rps[0], pos = (x, a, b) => x.slice(a - 1, b);
  assert.equal(l.length, 154 + 8);
  assert.deepEqual([[1, 9], [10, 18], [19, 21], [22, 41], [42, 49], [50, 50], [51, 55], [56, 59], [60, 79], [80, 87], [88, 89], [90, 97], [98, 99], [100, 103], [104, 108], [109, 109], [111, 118], [119, 126], [127, 135], [136, 141], [143, 150], [151, 154], [155, 162]].map((x) => pos(l, x[0], x[1]).trimEnd()),
    ['999999999', '999999998', 'P12', '0001', '03021980', '2', '75001', '01', '7900001', '10012026', '85', '20012026', '8', '1001', '99G01', '1', '10012026', '20012026', '010000001', '121132', 'F200', '0100', 'Z590']);
  assert.equal(o.fichcomp.length, 2); o.fichcomp.forEach((x) => assert.equal(x.length, 113)); const m = o.fichcomp[1];
  assert.deepEqual([[10, 11], [12, 31], [39, 39], [40, 51], [52, 63], [71, 71], [72, 83], [84, 95], [96, 113]].map((x) => pos(m, x[0], x[1]).trimEnd()), ['19', '7900001', 'B', '120120261030', '120120261200', '1', '120120260800', '120120261200', '20000000000000001A']);
  assert.equal(pos(m, 64, 70), pos(o.fichcomp[0], 64, 70)); assert.notEqual(pos(m, 32, 38), pos(o.fichcomp[0], 32, 38));
  const cours = R.officiels([lire(e.concat([bord]), [Object.assign({}, periodes[0], { fin: null })])]); assert.deepEqual([cours.fichcomp.length, cours.enCours], [0, 1]);
  assert.throws(() => essai('RECUEIL_SEJOUR', { du: '2026-01-10', codePostal: '750' }, ['CADRE']), /Code postal/); assert.equal(R.options({ recueil: { '*': { finess: '12' } } }, 'U1').finess, '');
});

test('Isolement et contention seulement : rien d’autre à compléter, fichier officiel de ces seules mesures', () => {
  const cfg = (o) => Object.assign({}, CFG, { recueil: { '*': Object.assign({ finess: '999999999' }, o), U1: { um: '1001', ambulatoire: true, partiel: true } } }), seul = cfg({ mesuresSeules: true });
  const f = fiche(), sj = sejour({ sortie: '2026-01-20' }), t = (x) => ms('2026-01-12T' + x), detail = {}; R.DETAIL_MESURE.forEach((x) => { detail[x.code] = '0'; });
  const p = [{ mesure: 'C1', patientId: 'P1', nature: 'Contention', debut: t('08:00'), fin: t('10:30') }], e = [ev('RECUEIL_MESURE', { mesure: 'C1', typeMesure: 'C', detail })];
  const lire = (evts, periodes, c, s) => { const o = { config: c || seul, maintenant: MAINTENANT, ids: ['P1'], periodes }; return { f, sj: s || sj, r: R.completer(R.reduire(evts), f, s || sj, seqs(f, s || sj, o.config)[0], o) }; };
  assert.equal(R.options(CFG, 'U1').mesuresSeules, false); assert.deepEqual([R.options(cfg(), 'U1').ambulatoire, R.options(seul, 'U1').ambulatoire, R.options(seul, 'U1').partiel], [true, false, false]);
  assert.deepEqual(lire([], [], seul).r.points, []);                                                                     // aucune mesure : rien à demander
  assert.deepEqual(lire([], p, seul).r.points.map((x) => x.libelle), ['Type de contention à préciser']);
  assert.deepEqual(lire(e, p, seul, sejour({ sortie: '2026-01-20', iep: '' })).r.points.map((x) => x.libelle), ['Numéro du séjour manquant']);
  assert.deepEqual(lire([], null, seul).r.points.map((x) => x.quoi), ['isolement']);
  const complet = R.officiels([lire(e, p, cfg())]), o = R.officiels([lire(e, p, seul)]);
  assert.deepEqual([complet.fichcomp.length, complet.ecartees], [0, 1]); assert.deepEqual([o.rps.length, o.fichcomp.length, o.ecartees], [0, 1, 0]); assert.equal(o.fichcomp[0].length, 113);
  // Une saisie étrangère à ces mesures ne remet pas la relecture en cause
  assert.equal(lire(e, p, seul).r.empreinte, lire(e.concat([ev('RECUEIL_AVQ', { date: '2026-01-11', avq: AVQ })]), p, seul).r.empreinte);
  const onglet = R.contrat.vues.onglets.find((x) => x.code === 'dependance'); assert.deepEqual([onglet.visible(cfg()), onglet.visible(seul), onglet.visible(Object.assign({}, seul, { recueil: { U1: { mesuresSeules: true } } }))], [true, false, true]);
});

const VENUES = ['RECUEIL_PRISE', 'RECUEIL_PRISE_RETRAIT', 'RECUEIL_VENUE', 'RECUEIL_VENUE_RETRAIT'];
const AMBU = Object.assign({}, CFG, { recueil: { '*': { finess: '999999999' }, U1: { um: '1001' }, U2: { champ: 'aucun', ambulatoire: true, umAmbu: '2001', formeAmbu: '30', secteur: '99G01' } } });
const acte = (o) => Object.assign({ id: 'A1', patientId: 'P1', service: 'U2', date: '2026-02-10', nature: 'E', lieu: 'L01', modalite: 'P', categorie: 'I', nombre: 1, liberal: false }, o);
const evA = (type, data, le) => ({ v: 1, id: 'a' + (++n), at: iso(le || '2026-02-11T10:00'), by: 'ide', type, data });
const lireActes = (evts, f) => { const st = R.reduire(evts); return Object.values(st.actes).map((a) => ({ f, r: R.actes.completer(st, f, a, { config: AMBU, maintenant: MAINTENANT, ids: [f.id] }) })); };

test('Acte ambulatoire : règles de la grille EDGARX, droits, service concerné seulement', () => {
  const ok = (o) => assert.equal(RA.defaut(acte(o)), ''), ko = (o, r) => assert.match(RA.defaut(acte(o)), r);
  ok({}); ok({ nature: 'D', lieu: 'LNA', modalite: 'A', categorie: 'A' }); ok({ categorie: 'X', nombre: 2, liberal: true }); ok({ modalite: 'M', nombre: 2 });
  ko({ nature: '' }, /nature/); ko({ nature: 'R' }, /sans lieu/); ko({ lieu: 'LNA' }, /lieu/); ko({ categorie: 'Y' }, /deux/); ko({ modalite: 'M' }, /deux/); ko({ nombre: 10 }, /1 à 9/); ko({ liberal: true }, /médecins/);
  ['IDE', 'CADRE', 'MEDECIN', 'SECRETAIRE'].forEach((r) => essai('RECUEIL_ACTE', acte(), [r], AMBU)); ['AS', 'ADMIN'].forEach((r) => assert.throws(() => essai('RECUEIL_ACTE', acte(), [r], AMBU), /rôle/));
  assert.throws(() => essai('RECUEIL_ACTE', acte({ service: 'U1' }), ['IDE'], AMBU), /ne relève pas/); assert.throws(() => essai('RECUEIL_ACTE', acte({ date: '2026-05-01' }), ['IDE'], AMBU), /à venir/);
  const s = { patientId: 'P1', service: 'U2', du: '2026-02-01', dp: { code: 'F20.0' }, da: [], legal: '1', codePostal: '75001' }; essai('RECUEIL_SUIVI', s, ['MEDECIN'], AMBU); essai('RECUEIL_SUIVI', s, ['SECRETAIRE'], AMBU);
  // La secrétaire code les actes et leur suivi, jamais les séquences d'hospitalisation (0.161.1)
  R.TYPES.forEach((t) => assert.equal(R.peut(t, ['SECRETAIRE'], AMBU), ['RECUEIL_ACTE', 'RECUEIL_ACTE_RETRAIT', 'RECUEIL_SUIVI'].concat(VENUES).includes(t), t));
  assert.equal(R.peut('RECUEIL_SUIVI', ['IDE'], AMBU), false);
  assert.throws(() => essai('RECUEIL_SUIVI', s, ['IDE'], AMBU), /rôle/); assert.throws(() => essai('RECUEIL_SUIVI', Object.assign({}, s, { codePostal: '75' }), ['CADRE'], AMBU), /Code postal/); assert.throws(() => essai('RECUEIL_SUIVI', Object.assign({}, s, { dp: { code: 'Y49.3' } }), ['CADRE'], AMBU), /cause externe/);
  assert.deepEqual([R.options(CFG, 'U1').ambulatoire, R.options(AMBU, 'U2').umAmbu], [false, '2001']);
});

test('Acte ambulatoire : codage du suivi selon la date, correction, retrait, agenda, patient hospitalisé', () => {
  const f = fiche(), suivi = (du, code) => evA('RECUEIL_SUIVI', { patientId: 'P1', service: 'U2', du, dp: { code }, da: [], legal: '1', codePostal: '75001' });
  const s = [suivi('2026-02-05', 'F20.0'), suivi('2026-03-01', 'F31.1')], a = (o) => evA('RECUEIL_ACTE', acte(o));
  const dps = lireActes(s.concat([a({ id: 'A0', date: '2026-01-20' }), a({}), a({ id: 'A2', date: '2026-03-01' })]), f).map((y) => y.r.dp.code); assert.deepEqual(dps, ['F20.0', 'F20.0', 'F31.1']);
  let st = R.reduire([a({ agenda: 'P1|1|entretien' }), a({ nombre: 2, agenda: 'P1|1|entretien' })]); assert.deepEqual([st.actes.A1.nombre, st.actes.A1.modifie, !!st.agenda['P1|1|entretien']], [2, true, true]);
  st = R.reduire([a({ agenda: 'P1|1|entretien' }), evA('RECUEIL_ACTE_RETRAIT', { id: 'A1', motif: 'Déjà relevé' })]); assert.deepEqual([st.actes, st.agenda], [{}, {}]);
  assert.ok(R.reduire([evA('RECUEIL_ACTE_RETRAIT', { agenda: 'P1|2|activite', motif: 'Acte non réalisé' })]).agenda['P1|2|activite']);
  assert.throws(() => essai('RECUEIL_ACTE_RETRAIT', { id: 'A1' }, ['IDE'], AMBU), /motif/);
  // Séjour du 1er au 20 février dans l'unité 1 : jamais d'acte pendant, permis le jour d'entrée et le jour de sortie
  const h = fiche({ sejours: [sejour({ entree: '2026-02-01', sortie: '2026-02-20' })] }), o = { config: AMBU, maintenant: MAINTENANT };
  assert.deepEqual(['2026-01-31', '2026-02-01', '2026-02-02', '2026-02-19', '2026-02-20'].map((j) => R.actes.hospitalise(h, j, o)), [false, false, true, true, false]);
  const lg = fiche({ sejours: [sejour({ entree: '2026-01-10', sortie: '2026-02-20' })] }); assert.equal(R.actes.hospitalise(lg, '2026-01-31', o), true);   // coupure de fin de mois
  assert.ok(lireActes(s.concat([a({})]), h)[0].r.points.some((p) => p.quoi === 'acte'));
  // Accueil familial thérapeutique : les actes restent permis
  assert.equal(R.actes.hospitalise(h, '2026-02-10', { config: { recueil: { U1: { forme: '04' } } }, maintenant: MAINTENANT }), false);
});

test('Acte ambulatoire : fichier au format officiel P14, tableau sans nom, actes incomplets écartés', () => {
  const f = fiche({ nom: 'NOMFICTIF' }), s = evA('RECUEIL_SUIVI', { patientId: 'P1', service: 'U2', du: '2026-02-01', dp: { code: 'F20.0' }, da: [{ code: 'Z59.0' }], legal: '1', codePostal: '75001' });
  const l = lireActes([s, evA('RECUEIL_ACTE', acte({ nature: 'D', lieu: 'LNA', modalite: 'A', categorie: 'A' }))], f), o = R.actes.officiels(l), x = o.raa[0], pos = (a, b) => x.slice(a - 1, b).trimEnd();
  assert.equal(x.length, 96 + 8);
  assert.deepEqual([[1, 9], [10, 18], [19, 21], [22, 41], [42, 49], [50, 50], [51, 55], [56, 59], [60, 63], [64, 68], [69, 69], [70, 77], [78, 79], [80, 82], [83, 83], [84, 84], [85, 85], [86, 86], [87, 94], [95, 96], [97, 104]].map((p) => pos(p[0], p[1])),
    ['999999999', '999999999', 'P14', '0001', '03021980', '2', '75001', '30', '2001', '99G01', '1', '10022026', 'D', 'LNA', 'A', 'A', '1', '', 'F200', '01', 'Z590']);
  assert.deepEqual(R.actes.officiels(lireActes([evA('RECUEIL_ACTE', acte())], f)), { raa: [], ecartes: 1 });
  const t = R.actes.lignes(l); assert.equal(t[0].length, t[1].length); assert.doesNotMatch(JSON.stringify(t), /nomfictif/i);
});

const HDJ = Object.assign({}, CFG, { recueil: { '*': { finess: '999999999' }, U1: { um: '1001' }, U2: { champ: 'aucun', partiel: true, umPartiel: '3001', formePartiel: '20', secteur: '99G01' } } });
const prise = (o) => Object.assign({ id: 'T1', patientId: 'P1', service: 'U2', iep: 'HDJ1', entree: '2026-01-08', modeEntree: '8', sortie: '', modeSortie: '', scolaire: false, jours: [1, 4] }, o);
const venue = (o) => Object.assign({ prise: 'T1', patientId: 'P1', service: 'U2', date: '2026-01-08', typeVenue: '1', modalite: '4' }, o);
const suiviHdj = (o) => evA('RECUEIL_SUIVI', Object.assign({ patientId: 'P1', service: 'U2', du: '2026-01-08', dp: { code: 'F20.0' }, da: [], legal: '1', codePostal: '75001' }, o));
const seqHdj = (evts, f, cfg) => { const st = R.reduire(evts); return R.venues.sequences(st, f || fiche(), Object.values(st.prises)[0], { config: cfg || HDJ, maintenant: MAINTENANT, ids: ['P1'] }); };

test('Temps partiel : séquences par mois et par mode légal, journées et demi-journées comptées une seule fois', () => {
  const v = (date, typeVenue) => evA('RECUEIL_VENUE', venue({ date, typeVenue: typeVenue || '1' }));
  const evts = [evA('RECUEIL_PRISE', prise({ sortie: '2026-02-26', modeSortie: '8' })), suiviHdj({})].concat(['2026-01-08', '2026-01-12', '2026-01-31', '2026-02-02', '2026-02-26'].map((d, i) => v(d, i % 2 ? '2' : '1')));
  assert.deepEqual(seqHdj(evts).map((q) => [q.du, q.au, q.jours, q.demi, q.derniere, q.points.length]), [['2026-01-08', '2026-01-31', 2, 1, false, 0], ['2026-01-31', '2026-02-26', 1, 1, true, 0]]);
  // Le mode légal change le 12 janvier : la venue de ce jour compte dans la nouvelle séquence
  const l = seqHdj(evts.concat([suiviHdj({ du: '2026-01-12', legal: '7' })])); assert.deepEqual(l.map((q) => [q.du, q.legal, q.jours + q.demi]), [['2026-01-08', '1', 1], ['2026-01-12', '7', 2], ['2026-01-31', '7', 2]]);
  // Première venue le dernier jour d'un mois : comptée dans la seule séquence qui la contient
  assert.deepEqual(seqHdj([evA('RECUEIL_PRISE', prise({ entree: '2026-01-31', sortie: '2026-02-05', modeSortie: '8' })), suiviHdj({}), v('2026-01-31')]).map((q) => [q.du, q.jours]), [['2026-01-31', 1]]);
  // Hôpital de nuit : des nuitées, jamais de demi-journées
  const nuit = JSON.parse(JSON.stringify(HDJ)); nuit.recueil.U2.formePartiel = '21'; assert.deepEqual(seqHdj(evts, null, nuit).map((q) => [q.jours, q.demi]), [[3, 0], [2, 0]]);
  // Prise en charge en cours : dernière séquence ouverte ; une venue retirée disparaît, puis l'absence est notée
  const st = R.reduire([evA('RECUEIL_PRISE', prise()), v('2026-01-08'), evA('RECUEIL_VENUE_RETRAIT', { prise: 'T1', date: '2026-01-08', motif: 'Erreur de saisie' })]); assert.deepEqual([R.venues.venuesDe(st, 'T1').length, !!st.absences['T1|2026-01-08']], [0, true]);
  const c = seqHdj([evA('RECUEIL_PRISE', prise())]).pop(); assert.deepEqual([c.au, c.close], ['', false]);
});

test('Temps partiel : droits, contrôles de saisie, points à compléter', () => {
  const st = R.reduire([evA('RECUEIL_PRISE', prise()), evA('RECUEIL_VENUE', venue({ date: '2026-01-12' }))]);
  const saisir = (type, d, r) => R.controler(type, d, { config: HDJ, compte: { roles: [r || 'IDE'] }, maintenant: MAINTENANT, etat: st }), ko = (type, d, re) => assert.throws(() => saisir(type, d), re);
  ['IDE', 'CADRE', 'MEDECIN', 'SECRETAIRE'].forEach((r) => saisir('RECUEIL_VENUE', venue(), r)); ['AS', 'ADMIN'].forEach((r) => assert.throws(() => saisir('RECUEIL_VENUE', venue(), r), /rôle/));
  ko('RECUEIL_VENUE', venue({ date: '2026-01-02' }), /en dehors/); ko('RECUEIL_VENUE', venue({ date: '2030-01-01' }), /à venir/); ko('RECUEIL_VENUE', venue({ typeVenue: '3' }), /journée/); ko('RECUEIL_VENUE', venue({ modalite: '' }), /modalité/); ko('RECUEIL_VENUE', venue({ prise: 'X' }), /introuvable/); ko('RECUEIL_VENUE', venue({ patientId: 'P2' }), /ne correspond pas/);
  ko('RECUEIL_PRISE', prise({ id: 'T2', entree: '2026-02-01' }), /déjà une prise en charge/); ko('RECUEIL_PRISE', prise({ entree: '2026-01-15' }), /en dehors de ces dates/); ko('RECUEIL_PRISE', prise({ sortie: '2026-01-01' }), /précéder/); ko('RECUEIL_PRISE', prise({ id: 'T3', patientId: 'P2', service: 'U1' }), /temps partiel/);
  ko('RECUEIL_PRISE_RETRAIT', { id: 'T1', patientId: 'P1', service: 'U2', motif: 'x' }, /venues/); ko('RECUEIL_VENUE_RETRAIT', { prise: 'T1', patientId: 'P1', service: 'U2', date: '2026-01-12' }, /motif/);
  assert.deepEqual(seqHdj([evA('RECUEIL_PRISE', prise({ iep: '' }))])[0].points.map((p) => p.quoi).filter((x, i, l) => l.indexOf(x) === i), ['prise', 'suivi']);
  // Hospitalisation à temps plein au même moment : venue signalée
  const h = fiche({ sejours: [sejour({ entree: '2026-01-10', sortie: '2026-01-20' })] }); assert.ok(seqHdj([evA('RECUEIL_PRISE', prise()), suiviHdj({}), evA('RECUEIL_VENUE', venue({ date: '2026-01-12' }))], h)[0].points.some((p) => p.quoi === 'venue'));
  assert.equal(R.options(CFG, 'U1').partiel, false);
});

test('Temps partiel : fichiers officiels RPS P12 et FICHCOMP 18, tableaux sans nom', () => {
  const f = fiche({ nom: 'NOMFICTIF' }), l = seqHdj([evA('RECUEIL_PRISE', prise({ sortie: '2026-01-15', modeSortie: '8', scolaire: true })), suiviHdj({ da: [{ code: 'Z59.0' }] }), evA('RECUEIL_VENUE', venue()), evA('RECUEIL_VENUE', venue({ date: '2026-01-15', typeVenue: '2', modalite: '1' }))], f).map((r) => ({ f, r }));
  const o = R.venues.officiels(l), x = o.rps[0], pos = (s, a, b) => s.slice(a - 1, b).trimEnd();
  assert.equal(x.length, 154 + 8);
  assert.deepEqual([[19, 21], [56, 59], [60, 79], [80, 87], [88, 88], [90, 97], [98, 98], [100, 103], [104, 108], [109, 109], [111, 118], [119, 126], [127, 129], [130, 132], [133, 135], [136, 141], [142, 142], [143, 150], [151, 152], [153, 154], [155, 162]].map((p) => pos(x, p[0], p[1])),
    ['P12', '20', 'HDJ1', '08012026', '8', '15012026', '8', '3001', '99G01', '1', '08012026', '15012026', '001', '001', '000', '', 'S', 'F200', '01', '00', 'Z590']);
  assert.deepEqual(o.venues, ['99999999918HDJ1                20  080120261' + '04 ', '99999999918HDJ1                20  150120262' + '01 ']); o.venues.forEach((y) => assert.equal(y.length, 47));
  assert.deepEqual(R.venues.officiels(seqHdj([evA('RECUEIL_PRISE', prise())], f).map((r) => ({ f, r }))).rps, []);
  const t = R.venues.lignes(l), tv = R.venues.lignesVenues(l); assert.equal(t[0].length, t[1].length); assert.deepEqual([tv.length, tv[1].length], [3, tv[0].length]); assert.doesNotMatch(JSON.stringify([t, tv]), /nomfictif/i);
});

test('Jeu de démonstration : saisies acceptées, tous les états montrés', () => {
  const PT = SIC.modules.obtenir('patients'), IC = SIC.modules.obtenir('isocont'); SIC.recueil = R; SIC.recueilActes = RA; SIC.recueilVenues = RV; require('../app/js/demo.js');
  const l = SIC.donneesFictives({}), cfg = {}; l.filter((e) => e.type === 'CONFIG').forEach((e) => { cfg[e.data.cle] = e.data.valeur; });
  const roles = { 'demo-a': ['IDE'], 'demo-d': ['CADRE'] }, maintenant = Date.now(), saisies = l.filter((e) => R.TYPES.includes(e.type)); assert.ok(saisies.length > 10);
  saisies.forEach((e, i) => R.controler(e.type, e.data, { compte: { id: e.by, roles: roles[e.by] }, config: cfg, maintenant, etat: R.reduire(saisies.slice(0, i)) }));
  const st = R.reduire(l), vus = {}, periodes = SIC.modules.lire('isocont.periodes', IC.saisies.reduire(l), {});
  Object.values(PT.saisies.reduire(l).fiches).forEach((f) => (f.sejours || []).forEach((sj) => R.sequences(f, sj, { config: cfg, maintenant }).forEach((q) => {
    const r = R.completer(st, f, sj, q, { config: cfg, maintenant, periodes: periodes.filter((x) => x.patientId === f.id) }); (vus[R.etat(r)] = vus[R.etat(r)] || []).push([f.id, r.du, r.au, r.jours, r.isolement].concat(r.points.map((p) => p.libelle)).join(' ; '));
  })));
  if (process.env.VOIR) console.log(JSON.stringify(vus, null, 1));
  assert.deepEqual(Object.keys(R.LIB_ETATS).filter((k) => !vus[k]), []);
  // Hôpital de jour : une prise en charge entièrement codée, une autre à compléter, un jour de l'agenda à relever
  const fs = PT.saisies.reduire(l).fiches, points = Object.values(st.prises).map((p) => R.venues.sequences(st, fs[p.patientId], p, { config: cfg, maintenant }).reduce((x, q) => x + q.points.length, 0)); assert.equal(points.length, 2); assert.equal(points[0], 0); assert.ok(points[1] > 0);
});
