// SPDX-License-Identifier: EUPL-1.2
// Secours du DPI : activation, arrêt, reprise, modules réservés aux incidents, plan imprimé (0.135.0). Données fictives ; npm test
'use strict';
process.env.TZ = 'Europe/Paris';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const PS = require('../app/js/plan-soins.js'), P = require('../app/js/module-prescriptions.js'), S = require('../app/js/module-secours.js'), IS = require('../app/js/impression-soins.js'), G = require('../app/js/groupes-barre.js');
const ETAT = { etat: 'accord', date: '2026-12-22', auteur: 'Directeur des soins (fictif)', dpoInforme: '2026-12-21' };
const ACTIF = { validations: { etats: { prescriptions: ETAT, 'secours-dpi': ETAT } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] };
let n = 0;
const ev = (le, by, type, data) => ({ v: 1, id: 'e' + (++n), at: new Date(le).toISOString(), by, type, data });
const T = (x) => new Date(x).getTime();
const activation = (o, le) => ev(le || '2026-12-22T02:20', 'ide', 'SECOURS_ACTIVATION', Object.assign({ id: 'I1', service: 'U1', motif: 'Panne du DPI', debut: '2026-12-22T02:00', nom: 'IDE (fictif)' }, o));
const arret = (o) => ev('2026-12-22T08:00', 'ide', 'SECOURS_ARRET', Object.assign({ incident: 'I1', service: 'U1', heure: '2026-12-22T07:50' }, o));
const essai = (evts, roles, le, type, data, config) => S.controler(type, Object.assign({ service: 'U1' }, data), { compte: { id: 'x', roles, services: ['U1'] }, etat: S.reduire(evts), config: config || ACTIF, maintenant: T(le) });
const K = { patientId: 'P1', sejour: 'S1', service: 'U1' };
const rx = (le, o) => ev(le, 'med', 'PRESCRIPTION', Object.assign({ id: 'R1', categorie: 'traitement', libelle: 'Lorazépam (fictif)', dosage: 'cp 1 mg', voie: 'PO', quantite: '1', unite: 'cp', origine: 'medicale', rythme: { type: 'heures', heures: ['04:00', '20:30'] }, debut: le, nom: 'Dr A (fictif)' }, K, o));

test('Activation : motif, date, service, rôle, une seule à la fois ; désactivée par défaut', () => {
  const d = { id: 'I9', motif: 'Panne du DPI', debut: '2026-12-22T02:00' }, t = '2026-12-22T02:20';
  essai([], ['IDE'], t, 'SECOURS_ACTIVATION', d); essai([], ['CADRE'], t, 'SECOURS_ACTIVATION', d); essai([], ['ADMIN'], t, 'SECOURS_ACTIVATION', d);
  assert.throws(() => essai([], ['AS'], t, 'SECOURS_ACTIVATION', d), /rôle/);
  assert.throws(() => essai([], ['MEDECIN'], t, 'SECOURS_ACTIVATION', d), /rôle/);
  assert.throws(() => essai([], ['IDE'], t, 'SECOURS_ACTIVATION', Object.assign({}, d, { service: 'U2' })), /affecté/);
  assert.throws(() => essai([], ['IDE'], t, 'SECOURS_ACTIVATION', Object.assign({}, d, { motif: ' ' })), /motif/);
  assert.throws(() => essai([], ['IDE'], t, 'SECOURS_ACTIVATION', Object.assign({}, d, { debut: '2026-12-22T03:00' })), /à venir/);
  assert.throws(() => essai([], ['IDE'], t, 'SECOURS_ACTIVATION', Object.assign({}, d, { debut: '2026-12-01T03:00' })), /7 jours/);
  assert.throws(() => essai([activation()], ['IDE'], t, 'SECOURS_ACTIVATION', d), /déjà activé/);
  assert.throws(() => essai([], ['IDE'], t, 'SECOURS_ACTIVATION', d, { services: ACTIF.services }), /désactivée/);
});

test('Deux postes activent en même temps : un seul incident, arrêté une fois', () => {
  const st = S.reduire([activation(), activation({ id: 'I2', debut: '2026-12-22T01:50' }, '2026-12-22T02:21'), ev('2026-12-22T08:00', 'ide', 'SECOURS_ARRET', { incident: 'I2', service: 'U1', heure: '2026-12-22T07:50' })]);
  assert.equal(S.incidents(st).length, 1);
  assert.equal(st.incidents.I1.debut, '2026-12-22T01:50');
  assert.equal(st.incidents.I1.doubles.length, 1);
  assert.ok(st.incidents.I1.arret);
});

test('Module réservé aux incidents : fermé, ouvert, lecture seule, fermé ; jamais fermé sans la clé du suivi', () => {
  const a = (evts, config, el) => S.acces(evts && S.reduire(evts), config || ACTIF, 'prescriptions', 'U1', () => el || [], T('2026-12-23T08:00'));
  const fin = ev('2026-12-22T10:00', 'cadre', 'SECOURS_FIN', { incident: 'I1', service: 'U1' }), act = activation();
  assert.equal(a([]), 'ferme'); assert.equal(a([act]), 'ouvert'); assert.equal(a([act, arret()]), 'lecture'); assert.equal(a([act, arret(), fin]), 'ferme');
  assert.equal(a([act, arret(), fin], null, [{ id: 'adm:1', patientId: 'P1', qui: 'soin', type: 'X', heure: '' }]), 'lecture', 'saisie arrivée après la validation');
  assert.equal(a([activation({ motif: 'Exercice' }), arret(), fin], null, [{ id: 'adm:1', patientId: 'P1', qui: 'soin', type: 'X', heure: '' }]), 'ferme', 'exercice clos');
  assert.equal(a(null), 'ouvert');
  assert.equal(a([], { services: ACTIF.services }), 'ouvert', 'fonction désactivée : réglage d’origine');
  assert.equal(a([], Object.assign({ secours: { modules: { '*': { prescriptions: 'toujours' } } } }, ACTIF)), 'ouvert');
  assert.equal(a([], Object.assign({ secours: { modules: { '*': { prescriptions: 'toujours' }, U1: { prescriptions: 'incident' } } } }, ACTIF)), 'ferme');
});

test('Reprise : ce qui a été saisi pendant l’incident, par le bon métier, avec les corrections', () => {
  const r2 = rx('2026-12-22T03:00', { id: 'R2', origine: 'propre', categorie: 'soin', libelle: 'Surveillance (fictif)', rythme: { type: 'une' } });
  const evts = [rx('2026-12-20T09:00'), r2, rx('2026-12-22T03:10', { id: 'R3', service: 'U2' }),
    ev('2026-12-22T03:30', 'med', 'PRESCRIPTION_ETAT', Object.assign({ id: 'R1', etat: 'suspendue', motif: 'fictif' }, K)),
    ev('2026-12-22T04:05', 'ide', 'ADMINISTRATION', Object.assign({ nom: 'IDE (fictif)', prises: [{ id: 'A1', rx: 'R1', prevu: '', heure: '2026-12-22T03:05', etat: 'fait', quantite: '1' }] }, K)),
    ev('2026-12-20T20:35', 'ide', 'ADMINISTRATION', Object.assign({ prises: [{ id: 'A0', rx: 'R1', prevu: '2026-12-20T20:30', heure: '2026-12-20T20:30', etat: 'fait', quantite: '1' }] }, K)),
    ev('2026-12-22T05:00', 'ide', 'MESURE', Object.assign({ id: 'M1', heure: '2026-12-22T05:00', valeurs: { temp: '38,2' } }, K)),
    ev('2026-12-22T05:10', 'ide', 'MESURE', Object.assign({ id: 'M2', heure: '2026-12-22T05:10', valeurs: { fc: '80' } }, K)),
    ev('2026-12-22T05:20', 'ide', 'MESURE_CORRECTION', Object.assign({ id: 'M2', retiree: true, raison: 'fictif' }, K))];
  const lire = (l) => SIC.modules.lire('prescriptions.aReprendre', P.reduire(l), { service: 'U1', debut: '2026-12-22T02:00', fin: new Date('2026-12-22T08:00').toISOString() });
  const el = lire(evts);
  assert.deepEqual(el.map((x) => [x.id.split(':').slice(0, 2).join(':'), x.qui]).sort(), [['adm:A1', 'soin'], ['mes:M1', 'soin'], ['rx:R1', 'med'], ['rx:R2', 'soin']]);
  assert.match(el.filter((x) => /rx:R1/.test(x.id))[0].libelle, /suspendue \(fictif\)/);
  assert.match(el.filter((x) => /mes/.test(x.id))[0].libelle, /Température 38,2/);
  // Marques : seulement pour les éléments cités et au titre du bon métier
  const adm = el.filter((x) => /adm/.test(x.id)), act = activation(), marque = (o, le) => ev(le || '2026-12-22T09:00', 'ide', 'SECOURS_REPRISE', Object.assign({ incident: 'I1', service: 'U1', qui: 'soin', etat: 'ressaisi' }, o));
  const inc = (l) => S.reduire([act, arret()].concat(l)).incidents.I1;
  assert.deepEqual([S.reprise(inc([]), el).reste, S.reprise(inc([]), el).total], [4, 4]);
  assert.equal(S.reprise(inc([marque({ ids: adm.map((x) => x.id) })]), el).reste, 3);
  assert.equal(S.reprise(inc([marque({ ids: el.map((x) => x.id) })]), el).reste, 1, 'l’IDE ne marque pas la prescription médicale');
  assert.equal(S.reprise(inc([marque({ ids: adm.map((x) => x.id) }), marque({ ids: adm.map((x) => x.id), etat: 'remis' }, '2026-12-22T09:05')]), el).reste, 4);
  // Correction ou saisie d'un autre poste arrivée ensuite : de nouveau à reprendre, sans toucher à ce qui est fait
  const tard = lire(evts.concat([ev('2026-12-22T06:00', 'ide2', 'ADMINISTRATION', Object.assign({ prises: [{ id: 'A2', rx: 'R1', prevu: '', heure: '2026-12-22T06:00', etat: 'fait', quantite: '1' }] }, K))]));
  const r = S.reprise(inc([marque({ ids: adm.map((x) => x.id) })]), tard).patients[0].lignes.filter((x) => /Admin/.test(x.type));
  assert.deepEqual(r.map((x) => !!x.marque).sort(), [false, true]);
});

test('Reprise : droits de chacun, validation finale, exercice', () => {
  const act = activation(), l = [act, arret()], t = '2026-12-22T09:00', d = (o) => Object.assign({ incident: 'I1', saisie: act.id, qui: 'soin', etat: 'ressaisi', ids: ['adm:1'] }, o);
  assert.throws(() => essai([act], ['IDE'], t, 'SECOURS_REPRISE', d()), /encore activé/);
  essai(l, ['IDE'], t, 'SECOURS_REPRISE', d()); essai(l, ['MEDECIN'], t, 'SECOURS_REPRISE', d({ qui: 'med' }));
  assert.throws(() => essai(l, ['IDE'], t, 'SECOURS_REPRISE', d({ qui: 'med' })), /médecin/);
  assert.throws(() => essai(l, ['ADMIN'], t, 'SECOURS_REPRISE', d({ qui: 'med' })), /médecin/);
  assert.throws(() => essai(l, ['AS'], t, 'SECOURS_REPRISE', d()), /rôle/);
  assert.throws(() => essai(l, ['IDE'], t, 'SECOURS_REPRISE', d({ etat: 'rien' })), /pourquoi/);
  essai(l, ['CADRE'], t, 'SECOURS_REPRISE', d({ qui: 'med', etat: 'remis' }));
  assert.throws(() => essai(l, ['CADRE'], t, 'SECOURS_REPRISE', d({ qui: 'med', etat: 'rien', motif: 'x' })), /médecin/);
  essai(l, ['CADRE'], t, 'SECOURS_FIN', d()); essai(l, ['ADMIN'], t, 'SECOURS_FIN', d());
  assert.throws(() => essai(l, ['IDE'], t, 'SECOURS_FIN', d()), /cadre/);
  assert.throws(() => essai(l, ['IDE'], t, 'SECOURS_REPRISE', d({ saisie: 'autre' })), /introuvable/);
  const exo = activation({ motif: 'Exercice' });
  essai([exo, arret()], ['CADRE'], t, 'SECOURS_REPRISE', d({ saisie: exo.id, qui: 'med', etat: 'rien', motif: 'Exercice' }));
  const trouver = (id) => l.filter((e) => e.id === id)[0];
  assert.equal(S.droitSaisie('SECOURS_REPRISE', d({ qui: 'med' }), ['IDE'], ACTIF, trouver), false);
  assert.equal(S.droitSaisie('SECOURS_REPRISE', d({ qui: 'med' }), ['MEDECIN'], ACTIF, trouver), true);
});

test('Barre par groupes : « Secours du DPI » en tête, jamais masqué, absent hors incident', () => {
  const b = (fs) => G.construire({ disposition: { ordre: ['unite'], masques: ['secours'], modules: {} }, fenetres: fs.map((id) => ({ id, libelle: id })), module: (id) => SIC.modules.obtenir(id) }).groupes;
  const l = b(['aujourdhui', 'prescriptions', 'secours', 'admin']);
  assert.deepEqual(l.map((g) => g.code), ['secours', 'aujourdhui', 'patient', 'admin']);
  assert.equal(l[0].masque, false);
  // Le groupe Secours ne décale pas les autres : un module à part reste juste après « Patient »
  assert.deepEqual(G.construire({ disposition: null, fenetres: [{ id: 'equipe', libelle: 'e' }, { id: 'xseul', libelle: 'x' }, { id: 'prescriptions', libelle: 'p' }], module: (id) => id === 'xseul' ? { id, groupes: [{ groupe: 'seul' }] } : id === 'equipe' ? { id, theme: 'equipe' } : SIC.modules.obtenir(id) }).groupes.map((g) => g.code), ['patient', 'seul:xseul', 'equipe']);
  assert.ok(!b(['aujourdhui', 'prescriptions']).some((g) => g.code === 'secours'));
});

test('Plan imprimé sur 24 h : fait, à faire, si besoin, ne plus donner, lignes vierges', () => {
  const st = P.reduire([rx('2026-12-20T09:00'), rx('2026-12-20T09:00', { id: 'R2', libelle: 'Paracétamol (fictif)', rythme: { type: 'besoin', indication: 'douleur' } }), rx('2026-12-20T09:00', { id: 'R3', libelle: 'Loxapine (fictif)' }), rx('2026-12-20T09:00', { id: 'R4', libelle: 'Quétiapine (fictif)' }),
    ev('2026-12-22T03:00', 'med', 'PRESCRIPTION_ETAT', Object.assign({ id: 'R3', etat: 'arretee' }, K)), ev('2026-12-22T03:00', 'med', 'PRESCRIPTION_ETAT', Object.assign({ id: 'R4', etat: 'suspendue' }, K)),
    ev('2026-12-22T04:05', 'ide', 'ADMINISTRATION', Object.assign({ prises: [{ id: 'A1', rx: 'R1', prevu: '2026-12-22T04:00', heure: '2026-12-22T04:05', etat: 'fait', quantite: '1' }, { id: 'A2', rx: 'R2', prevu: '', heure: '2026-12-22T03:40', etat: 'fait', quantite: '1' }] }, K))]);
  const t = T('2026-12-22T06:10'), page = (o) => IS.page(Object.assign({ plan: st.plan, ps: P.dePatient(st, 'P1', 'S1'), de: IS.depart('0', t), maintenant: t, o: PS.options({}, 'U1'), resume: P.resume, statut: (p) => P.statut(p, t), voie: (p) => p.voie, categories: P.CATEGORIES, mesures: ['Pouls'], vierges: 4 }, o));
  const p = page(), [trt] = p.sections;
  assert.equal(new Date(IS.depart('maintenant', t)).getHours(), 6);
  assert.deepEqual([p.heures.length, p.heures[0], p.sections.map((x) => x.lignes.length)], [24, '00', [2, 1, 4]]);
  const lor = trt.lignes.filter((x) => /Lorazépam/.test(x.nom))[0], par = trt.lignes.filter((x) => /Paracétamol/.test(x.nom))[0];
  assert.equal(lor.cases[4], '✓'); assert.equal(lor.cases[20], '☐:30');
  assert.match(par.detail, /déjà donné depuis 24 h : 03:40/);
  assert.equal(p.nePlus.length, 2); assert.match(p.nePlus.join(), /Loxapine.*arrêté/); assert.match(p.nePlus.join(), /Quétiapine.*suspendu/);
  assert.equal(page({ categories: [], mesures: [], vierges: 0 }).sections.length, 0);
});

test('Réglages lus et validés', () => {
  const o = S.options({ secours: { modules: { U1: { prescriptions: 'jamais', autre: 'incident' }, U2: { prescriptions: 'incident' } }, textes: { pourquoi: ['  Appeler le 0000 (fictif) ', ''] } } });
  assert.deepEqual(o.modules, { U2: { prescriptions: 'incident' } });
  assert.deepEqual(o.textes.pourquoi, ['Appeler le 0000 (fictif)']);
  assert.deepEqual(o.textes.effets, S.TEXTES.effets);
});

test('Exercice de panne : rappel réglable, bilan demandé puis gardé, vraie panne sans effet (0.157.0)', () => {
  const ex = (o, le) => activation(Object.assign({ motif: S.EXERCICE }, o), le);
  const fin = ev('2026-12-22T09:00', 'cadre', 'SECOURS_FIN', { incident: 'I1', service: 'U1', total: 0, nom: 'Cadre (fictif)' });
  const jours = (x) => T('2026-12-22T09:00') + x * 864e5;
  assert.equal(S.exercices(S.reduire([]), ACTIF, 'U1', jours(0)).aRefaire, true);                       // jamais fait
  assert.equal(S.exercices(S.reduire([]), Object.assign({ secours: { exercice: { rappel: 0 } } }, ACTIF), 'U1', jours(0)).aRefaire, false);
  assert.equal(S.exercices(S.reduire([ex()]), ACTIF, 'U1', jours(0)).aRefaire, false);                 // en cours
  const clos = [ex(), arret(), fin], x = S.exercices(S.reduire(clos), ACTIF, 'U1', jours(1));
  assert.equal(x.aRefaire, false); assert.equal(x.bilan.id, 'I1');
  assert.equal(S.exercices(S.reduire(clos), ACTIF, 'U1', jours(40)).bilan, null);                      // plus demandé après 30 jours
  assert.equal(S.exercices(S.reduire(clos), ACTIF, 'U1', jours(181)).aRefaire, true);
  assert.equal(S.exercices(S.reduire(clos), Object.assign({ secours: { exercice: { rappel: 365 } } }, ACTIF), 'U1', jours(181)).aRefaire, false);
  assert.equal(S.exercices(S.reduire([activation(), arret(), fin]), ACTIF, 'U1', jours(1)).dernier, null);
  const bilan = ev('2026-12-22T10:00', 'cadre', 'SECOURS_BILAN', { incident: 'I1', service: 'U1', difficultes: ['Poste ou réseau', ''], suites: 'À revoir', nom: 'Cadre (fictif)' });
  const st = S.reduire(clos.concat(bilan));
  assert.deepEqual(st.incidents.I1.bilan.difficultes, ['Poste ou réseau']);
  assert.equal(S.exercices(st, ACTIF, 'U1', jours(1)).bilan, null);
  assert.deepEqual(S.mesures(st.incidents.I1), { duree: 350, reprises: 0, sansReprise: 0 });
  // Droits et ordre : cadre ou administrateur, une fois l'exercice clos
  const d = { incident: 'I1', saisie: clos[0].id, difficultes: [] };
  essai(clos, ['CADRE'], '2026-12-22T10:00', 'SECOURS_BILAN', d); essai(clos, ['ADMIN'], '2026-12-22T10:00', 'SECOURS_BILAN', d);
  assert.throws(() => essai(clos, ['IDE'], '2026-12-22T10:00', 'SECOURS_BILAN', d), /cadre/);
  assert.throws(() => essai(clos.slice(0, 2), ['CADRE'], '2026-12-22T10:00', 'SECOURS_BILAN', d), /validée/);
});
