// SPDX-License-Identifier: EUPL-1.2
// « Ce qui a changé » après une mise à jour (0.155.0) ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const N = require('../app/js/nouveautes.js'), M = require('../app/js/model.js'), V = require('../app/js/validations.js');
require('../app/js/module-secours.js');   // déclare ses fonctions soumises à avis
require('../app/js/module-recueil.js');
require('../app/js/module-legaux.js');
const VERSION = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'version.js'), 'utf8'))[1];

test('Nouveautés : textes bien formés, version la plus récente en tête, rôles, modules et fonctions connus', () => {
  const js = path.join(__dirname, '..', 'app', 'js');
  N.LISTE.forEach((v, i) => {
    assert.ok(N.comparer(v.version, VERSION) <= 0, v.version + ' : version pas encore publiée');
    if (i) assert.ok(N.comparer(N.LISTE[i - 1].version, v.version) > 0, v.version + ' : ordre');
    assert.ok(!isNaN(Date.parse(v.date)) && v.lignes.length);
    v.lignes.forEach((l) => {
      assert.ok(l.texte && l.texte.length <= 220 && /\.$/.test(l.texte), l.texte);
      assert.doesNotMatch(l.texte, /\b(DSI|DPO|RSSI|JSON|commit|robocopy)\b/);
      (l.roles || []).forEach((r) => assert.ok(M.droits.ROLES[r], r));
      if (l.module && l.module !== 'admin') assert.ok(fs.existsSync(path.join(js, 'module-' + l.module + '.js')), l.module);
      if (l.fonction) assert.ok(V.fonction(l.fonction), l.fonction);
    });
  });
});

test('Nouveautés : depuis la dernière version vue, selon le rôle, les modules et les fonctions activées', () => {
  const liste = [
    { version: '0.10.0', date: '2026-01-03', lignes: [{ texte: 'tous' }, { texte: 'cadre', roles: ['CADRE'] }] },
    { version: '0.9.0', date: '2026-01-02', lignes: [{ texte: 'secours', module: 'secours' }, { texte: 'avis', module: 'secours', fonction: 'f' }] },
    { version: '0.8.0', date: '2026-01-01', lignes: [{ texte: 'ancien' }] }];
  const textes = (o) => N.pour(Object.assign({ version: '0.10.0', roles: ['IDE'], modules: ['patients'] }, o), liste).map((v) => [v.version].concat(v.lignes.map((l) => l.texte)));
  assert.deepEqual(textes({ depuis: '0.8.0' }), [['0.10.0', 'tous']]);                    // 0.10 après 0.9 ; version vide retirée
  assert.deepEqual(textes({ depuis: '0.9.0', roles: ['IDE', 'CADRE'] }), [['0.10.0', 'tous', 'cadre']]);
  assert.deepEqual(textes({ depuis: '0.8.5', modules: ['secours'], active: () => false }), [['0.10.0', 'tous'], ['0.9.0', 'secours']]);
  assert.deepEqual(textes({ depuis: '0.8.5', modules: ['secours'], active: () => true })[1], ['0.9.0', 'secours', 'avis']);
  assert.deepEqual(textes({ depuis: '0.10.0' }), []);
  assert.deepEqual(textes({ version: '0.8.0' }), [['0.8.0', 'ancien']]);
});

test('Nouveautés : réglage activé par défaut, dans l’export des réglages', () => {
  assert.equal(M.CONFIG_DEFAUT.nouveautes, true);
});
