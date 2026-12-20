// SPDX-License-Identifier: EUPL-1.2
// Disposition de la page « Aujourd'hui » (0.126.0, choix du porteur du 20 décembre 2026 : l'agent, ordre par défaut du
// cadre) : réglage validé à la lecture, disposition retenue, rangement des blocs, contrôle des changements. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../app/js/disposition.js');

test('Réglage lu et validé : codes connus, sans doublon, services bien nommés', () => {
  assert.deepEqual(D.lire({}), {});
  assert.deepEqual(D.lire({ aujourdhui: [] }), {});
  const l = D.lire({ aujourdhui: { '*': { ordre: ['attente', 'attente', 'inconnu', 'module:pharmacie', 'module:X'], masques: ['salles'] }, U1: { ordre: [] }, 'mauvais/service': { ordre: ['agenda'] } } });
  assert.deepEqual(l, { '*': { ordre: ['attente', 'module:pharmacie'], masques: ['salles'] } });
});

test('Disposition retenue : celle de l’agent, sinon du service, sinon de l’établissement, sinon Tessera', () => {
  const config = { aujourdhui: { '*': { ordre: ['taches'] }, U2: { ordre: ['attente'] } } };
  assert.equal(D.retenue(config, 'U2', { ordre: ['salles'] }).source, 'agent');
  assert.deepEqual(D.retenue(config, 'U2', null).disposition.ordre, ['attente']);
  assert.equal(D.retenue(config, 'U1', null).source, 'etablissement');
  assert.equal(D.retenue(config, '*', null).source, 'etablissement');
  assert.equal(D.retenue({}, 'U1', {}).source, 'tessera');
});

test('Rangement : blocs nommés d’abord, les autres à leur place, masqués à part', () => {
  const presents = ['agenda', 'taches', 'attente', 'module:pharmacie', 'salles'];
  assert.deepEqual(D.ordonner(presents, null), { visibles: presents, masques: [] });
  const o = D.ordonner(presents, { ordre: ['module:pharmacie', 'attente', 'absent'], masques: ['taches'] });
  assert.deepEqual(o.visibles, ['module:pharmacie', 'attente', 'agenda', 'salles']);
  assert.deepEqual(o.masques, ['taches']);
  assert.deepEqual(D.deplacer(['a', 'b', 'c'], 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(D.deplacer(['a', 'b', 'c'], 'c', 1), ['a', 'b', 'c']);
});

test('Changement du réglage : l’administrateur partout, le cadre pour ses seuls services', () => {
  const admin = { roles: ['ADMIN'] }, cadre = { roles: ['CADRE'], services: ['U1'] }, ide = { roles: ['IDE'], services: ['U1'] };
  const ancien = { '*': { ordre: ['taches'] } };
  assert.equal(D.controler(ancien, { '*': { ordre: ['attente'] } }, admin), true);
  assert.equal(D.controler(ancien, Object.assign({}, ancien, { U1: { ordre: ['attente'] } }), cadre), true);
  assert.equal(D.controler(ancien, Object.assign({}, ancien, { U2: { ordre: ['attente'] } }), cadre), false, 'service du cadre seulement');
  assert.equal(D.controler(ancien, { '*': { ordre: ['attente'] } }, cadre), false, 'disposition de l’établissement : administrateur');
  assert.equal(D.controler(ancien, { U1: { ordre: ['attente'] } }, ide), false);
  assert.equal(D.controler(ancien, [], admin), false);
  assert.match(D.decrire({ U1: { ordre: ['attente', 'module:pharmacie'], masques: ['salles'] } }, () => 'Pharmacie (fictif)'), /service U1 : Ce qui vous attend, Encart du module « Pharmacie \(fictif\) » \(masqués : Mes salles aujourd’hui\)/);
});
