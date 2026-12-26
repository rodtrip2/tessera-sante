// SPDX-License-Identifier: EUPL-1.2
// Barre par groupes (0.130.0, décision du porteur du 20 décembre 2026) : réglage validé à la lecture, disposition retenue,
// construction de la barre selon les droits, écran affiché, compteurs, contrôle des changements. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
const R = globalThis.SIC.modules = require('../app/js/modules.js');
const G = require('../app/js/groupes-barre.js');
['patients', 'isocont', 'agenda', 'messagerie', 'suivi', 'vehicules', 'salles', 'retours'].forEach((m) => require('../app/js/module-' + m + '.js'));

const ids = ['aujourdhui', 'patients', 'isocont', 'agenda', 'messagerie', 'suivi', 'vehicules', 'salles', 'retours', 'admin'];
const fenetres = ids.map((id) => ({ id, libelle: (R.obtenir(id) || {}).libelle || id }));
const barre = (o) => G.construire(Object.assign({ disposition: G.retenue({}, '*', null), fenetres, module: (id) => R.obtenir(id) }, o));
const codes = (b) => b.groupes.map((g) => g.code);
const cles = (b, c) => b.groupes.filter((g) => g.code === c)[0].entrees.map((e) => e.cle);

test('Activée par défaut (0.167.0) ; l’établissement peut la désactiver, l’agent choisir pour lui', () => {
  assert.equal(G.active({}, null), true);
  assert.equal(G.active({ groupesBarre: { dispositions: {} } }, null), true);
  assert.equal(G.active({ groupesBarre: { active: false } }, null), false, 'choix de l’établissement gardé');
  assert.equal(G.active({ groupesBarre: { active: false } }, { mode: 'groupes' }), true);
  assert.equal(G.active({}, { mode: 'modules' }), false);
  assert.equal(G.active({ groupesBarre: { active: true } }, null), true);
  assert.equal(G.active({ groupesBarre: { active: true } }, { mode: 'modules' }), false);
  assert.equal(G.active({}, { mode: 'groupes' }), true);
  assert.equal(G.active({ groupesBarre: { active: false } }, { mode: 'autre' }), false, 'valeur inconnue écartée');
});

test('Réglage lu et validé : groupes et places connus, sans doublon', () => {
  const o = G.options({ groupesBarre: { active: false, dispositions: { '*': { ordre: ['equipe', 'equipe', 'inconnu', 'seul:isocont', 'seul:X y'], masques: ['qualite'], modules: { salles: ['agenda', 'cave'], 'Mauvais!': ['unite'], infos: [] } }, U1: { ordre: [] }, 'mauvais/service': { ordre: ['agenda'] } } } });
  assert.deepEqual(o, { active: false, dispositions: { '*': { ordre: ['equipe', 'seul:isocont'], masques: ['qualite'], modules: { salles: ['agenda'] } } } });
  assert.deepEqual(G.options({ groupesBarre: [] }), { active: true, dispositions: {} });
});

test('Barre de Tessera : groupes déclarés par les modules, Aujourd’hui en tête, administration en dernier, groupes vides absents', () => {
  const b = barre();
  assert.deepEqual(codes(b), ['aujourdhui', 'agenda', 'unite', 'seul:isocont', 'logistique', 'admin']);
  assert.deepEqual(cles(b, 'unite'), ['patients:fiches', 'patients:plan', 'suivi', 'isocont:tableau']);
  assert.deepEqual(cles(b, 'agenda'), ['agenda:agenda', 'agenda:mes-taches', 'agenda:mon-agenda']);
  assert.deepEqual([b.entete, b.menu], [['messagerie'], ['retours']]);
});

test('Droits : une partie sans onglet ouvert à l’agent n’apparaît pas ; onglets réduits à ceux qui lui sont ouverts', () => {
  const b = barre({ permis: (id, o) => !(id === 'isocont') && o !== 'plan' && o !== 'mouvements' && o !== 'journal' });
  assert.deepEqual(cles(b, 'unite'), ['patients:fiches', 'suivi']);
  assert.deepEqual(b.groupes.filter((g) => g.code === 'unite')[0].entrees[0].onglets, ['fiches']);
  assert.deepEqual(codes(barre({ fenetres: fenetres.filter((f) => f.id === 'agenda') })), ['agenda'], 'intervenant extérieur : son agenda seulement');
  const j = barre({ permis: (id, o) => o === 'journal' });
  assert.equal(j.groupes.some((g) => g.code === 'agenda'), false, 'le journal seul ne fait pas apparaître une partie de module');
});

test('Disposition : service avant établissement, agent avant service ; places des modules ajoutées ou déplacées', () => {
  const config = { groupesBarre: { active: true, dispositions: { '*': { ordre: ['logistique'], modules: { messagerie: ['equipe'] } }, U1: { ordre: ['unite', 'agenda'], masques: ['logistique'], modules: { salles: ['logistique', 'agenda'] } }, U2: { modules: { salles: ['autres'] } } } } };
  const de = G.retenue(config, '*', null), d1 = G.retenue(config, 'U1', null), d2 = G.retenue(config, 'U2', null), da = G.retenue(config, 'U1', { ordre: ['agenda'], masques: [] });
  assert.deepEqual([de.source, d1.source, da.source, G.retenue({}, 'U1', {}).source], ['etablissement', 'service', 'agent', 'tessera']);
  assert.deepEqual(d1.modules, { messagerie: ['equipe'], salles: ['logistique', 'agenda'] });
  assert.deepEqual(d2.ordre, ['logistique'], 'sans ordre propre, le service suit l’établissement');
  const b = barre({ disposition: d1 });
  assert.deepEqual(codes(b), ['aujourdhui', 'unite', 'agenda', 'seul:isocont', 'equipe', 'logistique', 'admin']);
  assert.equal(b.groupes.filter((g) => g.code === 'logistique')[0].masque, true);
  assert.deepEqual(cles(b, 'agenda').slice(-1), ['salles'], 'module ajouté à un groupe en entier');
  assert.deepEqual([cles(b, 'equipe'), b.entete], [['messagerie'], []]);
  assert.deepEqual(G.retenue(config, 'U1', { mode: 'groupes' }).source, 'service', 'choix de présentation sans ordre propre');
});

test('Module sans place déclarée : groupe de son thème, sinon « Autres modules »', () => {
  assert.deepEqual(G.declarees({ id: 'x', theme: 'equipe' }), [{ groupe: 'equipe' }]);
  assert.deepEqual(G.declarees({ id: 'x' }), [{ groupe: 'autres' }]);
});

test('Écran affiché : groupe déjà ouvert d’abord, puis groupe qui montre l’onglet, puis le module', () => {
  const b = barre(), t = (g, f, o) => { const r = G.trouver(b, g, f, o); return r && r.groupe.code + ' ' + r.entree.cle; };
  assert.equal(t('unite', 'isocont', 'tableau'), 'unite isocont:tableau');
  assert.equal(t('unite', 'isocont', 'registre'), 'seul:isocont isocont', 'onglet absent du groupe : bouton du module');
  assert.equal(t(null, 'patients', 'plan'), 'unite patients:plan');
  assert.equal(t('unite', 'messagerie', 'recus'), null, 'icône de l’en-tête : aucun groupe');
});

test('Compteurs : somme du groupe, chaque module compté une seule fois', () => {
  const n = { isocont: 2, patients: 1, agenda: 3, vehicules: 4, salles: 5 };
  const p = G.pastilles(barre(), (id) => n[id] || 0);
  assert.deepEqual([p.unite, p['seul:isocont'], p.agenda, p.logistique], [1, 2, 3, 9]);
  const m = barre({ disposition: { ordre: [], masques: ['seul:isocont'], modules: {} } });
  assert.equal(G.pastilles(m, (id) => n[id] || 0).unite, 3, 'bouton du module masqué : compté dans l’unité');
});

test('Changement du réglage : l’administrateur partout, le cadre pour ses seuls services', () => {
  const admin = { roles: ['ADMIN'] }, cadre = { roles: ['CADRE'], services: ['U1'] }, ide = { roles: ['IDE'], services: ['U1'] };
  const a = { active: true, dispositions: { '*': { ordre: ['equipe'] } } }, avec = (d) => ({ active: true, dispositions: Object.assign({}, a.dispositions, d) });
  assert.equal(G.controler(a, { active: false }, admin), true);
  assert.equal(G.controler(a, avec({ U1: { ordre: ['unite'] } }), cadre), true);
  assert.equal(G.controler({}, { dispositions: { U1: { ordre: ['unite'] } } }, cadre), true);
  assert.equal(G.controler(a, avec({ U2: { ordre: ['unite'] } }), cadre), false);
  assert.equal(G.controler(a, avec({ '*': { ordre: ['unite'] } }), cadre), false);
  assert.equal(G.controler(a, Object.assign(avec({}), { active: false }), cadre), false, 'activation : administrateur');
  assert.equal(G.controler(a, avec({ U1: { ordre: ['unite'] } }), ide), false);
  assert.equal(G.controler(a, [], admin), false);
});

test('Contrat : places vérifiées ; tous les modules livrés déclarent la leur', () => {
  assert.equal(G.refus([{ groupe: 'unite', onglets: ['a', 'journal'] }], ['a']), '');
  assert.match(G.refus([{ groupe: 'cave' }], []), /inconnu/);
  assert.match(G.refus([{ groupe: 'unite', onglets: ['b'] }], ['a']), /onglets/);
  assert.match(G.refus([{ groupe: 'unite', libelle: '' }], []), /libellé/);
  const dir = path.join(__dirname, '../app/js');
  fs.readdirSync(dir).filter((f) => /^module-/.test(f)).forEach((f) => assert.match(fs.readFileSync(path.join(dir, f), 'utf8'), /\n    groupes: \[/, f));
});

test('Journal : réglage décrit en clair', () => {
  assert.equal(G.decrire({ active: true, dispositions: { U1: { ordre: ['equipe', 'seul:isocont'], masques: ['qualite'], modules: { salles: ['agenda'] } } } }, (id) => id.toUpperCase()),
    'barre par groupes activée ; service U1 : ordre Équipe, ISOCONT ; masqués Qualité ; SALLES dans Agenda');
});
