// SPDX-License-Identifier: EUPL-1.2
// Barre des modules : favoris épinglés et menu des autres modules (lot A, 14 novembre 2026) ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js') };
globalThis.SIC.model = require('../app/js/model.js');
globalThis.SIC.modules = require('../app/js/modules.js');
const B = require('../app/js/barre-modules.js');
// Favoris proposés déclarés par les modules (`epingle` du contrat, 0.113.0)
['isocont', 'patients', 'agenda', 'messagerie', 'suivi'].forEach((m) => require('../app/js/module-' + m + '.js'));

const dispo = ['aujourdhui', 'patients', 'isocont', 'agenda', 'vehicules', 'messagerie', 'equipe', 'admin'];

test('Option désactivée par défaut ; favoris proposés selon le rôle, remplaçables par l’établissement', () => {
  assert.equal(B.options({}).active, false);
  assert.deepEqual(B.options({}).defauts.IDE, ['aujourdhui', 'patients', 'agenda', 'isocont', 'messagerie']);
  const o = B.options({ barreModules: { active: true, defauts: { IDE: ['agenda', 'agenda', 'Mauvais!'], cadre: ['x'] } } });
  assert.deepEqual([o.active, o.defauts.IDE, o.defauts.cadre], [true, ['agenda'], undefined]);
});

test('Épinglés : choix de l’agent, sinon favoris de ses rôles, sinon tous ses modules ; limités aux fenêtres ouvertes à l’agent', () => {
  const actif = { barreModules: { active: true } };
  assert.deepEqual(B.epingles(actif, null, ['IDE'], dispo), ['aujourdhui', 'patients', 'agenda', 'isocont', 'messagerie']);
  assert.deepEqual(B.epingles(actif, null, ['IDE', 'SECRETAIRE'], dispo), ['aujourdhui', 'patients', 'agenda', 'isocont', 'messagerie'], 'union sans doublon, suivi absent des fenêtres');
  assert.deepEqual(B.epingles(actif, null, ['CADRE'], dispo), dispo, 'rôle sans favoris : toute la barre');
  assert.deepEqual(B.epingles({}, ['equipe', 'inconnu', 'agenda'], ['IDE'], dispo), ['equipe', 'agenda'], 'choix personnel, dans son ordre');
  assert.deepEqual(B.epingles({}, [], ['IDE'], dispo), [], 'liste personnelle vide : rien d’épinglé');
});

test('Barre : fenêtre ouverte non épinglée ajoutée tant qu’elle est ouverte', () => {
  assert.deepEqual(B.boutons(['agenda', 'patients'], 'vehicules'), [{ id: 'agenda', temporaire: false }, { id: 'patients', temporaire: false }, { id: 'vehicules', temporaire: true }]);
  assert.deepEqual(B.boutons(['agenda'], 'agenda'), [{ id: 'agenda', temporaire: false }]);
});

test('Épingler, désépingler, réordonner ; pastille du menu', () => {
  let l = B.epingler(['agenda'], 'patients', true);
  assert.deepEqual(l, ['agenda', 'patients']);
  assert.deepEqual(B.epingler(l, 'agenda', false), ['patients']);
  assert.deepEqual(B.deplacer(['a1', 'b1', 'c1'], 'c1', -1), ['a1', 'c1', 'b1']);
  assert.deepEqual(B.deplacer(['a1', 'b1'], 'a1', -1), ['a1', 'b1'], 'déjà en tête');
  assert.equal(B.pastilleMenu(['agenda'], { agenda: 3, vehicules: 2, messagerie: 4 }), 6);
});

test('0.96.0 : favoris par rôle seulement si l’établissement les propose ; épinglage personnel toujours possible', () => {
  assert.deepEqual(B.epingles({}, null, ['IDE'], dispo), dispo, 'option désactivée : tous les modules, comme avant');
  assert.deepEqual(B.epingles({}, ['agenda', 'patients'], ['IDE'], dispo), ['agenda', 'patients'], 'option désactivée : choix de l’agent respecté');
});

test('0.96.0 : disposition de la barre (en bas ou à gauche, rétractation automatique), validée à la lecture', () => {
  assert.deepEqual(B.presentation(), { position: 'bas', retractable: false }, 'par défaut : en bas, toujours visible');
  assert.deepEqual(B.presentation({ barre: 'gauche', retractable: true }), { position: 'gauche', retractable: true });
  assert.deepEqual(B.presentation({ barre: 'haut', retractable: 'oui' }), { position: 'bas', retractable: false }, 'valeurs inconnues écartées');
});
