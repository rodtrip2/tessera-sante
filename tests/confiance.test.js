// SPDX-License-Identifier: EUPL-1.2
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
require('../app/js/confiance.js');
const T = globalThis.SIC.confiance;

test('Trusted Types : seules les adresses des scripts de l’application sont acceptées', () => {
  assert.equal(String(T.script('sw.js')), 'sw.js');
  assert.equal(String(T.script('js/version.js?verification=123')), 'js/version.js?verification=123');
  for (const u of ['https://exemple.invalid/x.js', '//exemple.invalid/sw.js', 'js/autre.js', 'data:text/javascript,1', 'sw.js?x', '../sw.js']) {
    assert.throws(() => T.script(u), /refusée/, u);
  }
  assert.equal(String(T.htmlAnalyse('<b>texte</b>')), '<b>texte</b>');
});

test('Trusted Types : règle exigée par la page et chargée avant les autres scripts', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/index.html'), 'utf8');
  assert.match(html, /require-trusted-types-for 'script'; trusted-types tessera/);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scripts.slice(0, 2), ['js/theme.js', 'js/confiance.js']);
});
