// SPDX-License-Identifier: EUPL-1.2
// Parcours des écrans découpé : chaque partie est lancée sur GitHub, et la tâche exigée « ecrans » dépend de toutes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const racine = path.join(__dirname, '..');

test('parcours des écrans : toutes les parties sont lancées sur GitHub', () => {
  const parties = fs.readdirSync(path.join(racine, 'tests/ecrans/parties')).filter(f => f.endsWith('.py')).sort();
  parties.forEach(f => assert.match(f, /^\d\d_[a-z0-9_]+\.py$/));
  const numeros = parties.map(f => Number(f.slice(0, 2)));
  assert.equal(new Set(numeros).size, numeros.length, 'deux parties portent le même numéro');
  const flux = fs.readFileSync(path.join(racine, '.github/workflows/ecrans.yml'), 'utf8');
  const matrice = /partie: \[([\d, ]+)\]/.exec(flux)[1].split(',').map(Number);
  assert.deepEqual(matrice, numeros);
  assert.match(flux, /\n  ecrans:\n    needs: partie\n    if: \$\{\{ always\(\) \}\}/);
});
