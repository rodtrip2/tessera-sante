// SPDX-License-Identifier: EUPL-1.2
// Catalogue des modules (0.129.0, point 6 du porteur, 20 décembre 2026 : « uniquement pour des modules gratuits ») :
// liste contrôlée à la lecture, situation d'un module au regard du catalogue, catalogue du dépôt conforme. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CT = require('../app/js/catalogue.js');

const E1 = 'sha256-' + 'A'.repeat(43) + '=', E2 = 'sha256-' + 'B'.repeat(43) + '=', E3 = 'sha256-' + 'C'.repeat(43) + '=';
const fic = (nom, integrite) => ({ nom, chemin: 'catalogue/modules/exemple/' + nom, integrite });
const liste = () => ({ format: 1, nom: 'Catalogue (fictif)', modules: [
  { id: 'exemple', identifiant: 'editeur.fictif/exemple', libelle: 'Exemple (fictif)', gratuit: true, licence: 'EUPL-1.2', versions: [
    { version: '1.0.0', socle: '0.120.0', fichiers: [fic('module.json', E3), fic('module-exemple.js', E1)], etat: 'retire', motif: 'défaut corrigé en 1.1.0' },
    { version: '1.1.0', socle: '0.120.0', fichiers: [fic('module.json', E3), fic('module-exemple.js', E2)] }] },
  { id: 'payant', identifiant: 'editeur.fictif/payant', gratuit: false, versions: [{ version: '1.0.0', fichiers: [fic('module-payant.js', E1)] }] },
  { id: 'chemin', identifiant: 'editeur.fictif/chemin', gratuit: true, versions: [{ version: '1.0.0', fichiers: [{ nom: 'module-chemin.js', chemin: '../secret.js', integrite: E1 }] }] }] });

test('Liste lue : seuls les modules gratuits et bien formés sont gardés', () => {
  const c = CT.lire(JSON.stringify(liste()));
  assert.deepEqual(c.modules.map((m) => m.id), ['exemple']);
  assert.equal(c.ecartees, 2);
  assert.equal(c.modules[0].versions[0].etat, 'retire');
  assert.equal(c.modules[0].versions[1].etat, 'publie');
  assert.throws(() => CT.lire('{"format":2,"modules":[]}'), /catalogue\.json/);
  assert.throws(() => CT.lire('pas du JSON'), /illisible/);
});

test('Situation d’un module : référencé, retiré, différent, absent', () => {
  const c = CT.lire(liste());
  const ref = CT.situation(c, 'editeur.fictif/exemple', [{ nom: 'module-exemple.js', integrite: E2 }]);
  assert.equal(ref.etat, 'reference'); assert.match(ref.texte, /Référencé au catalogue : version 1\.1\.0/);
  const ret = CT.situation(c, 'editeur.fictif/exemple', [{ nom: 'module-exemple.js', integrite: E1 }, { nom: 'module.json', integrite: E2 }]);
  assert.equal(ret.etat, 'retire'); assert.match(ret.texte, /défaut corrigé/); assert.match(ret.texte, /Version publiée : 1\.1\.0/);
  assert.equal(CT.situation(c, 'editeur.fictif/exemple', [{ nom: 'module-exemple.js', integrite: E3 }]).etat, 'differente');
  assert.equal(CT.situation(c, 'editeur.fictif/exemple', [{ nom: 'module-exemple.js', integrite: E2 }, { nom: 'ui-exemple.js', integrite: E1 }]).etat, 'differente');
  assert.equal(CT.situation(c, 'editeur.fictif/autre', []).etat, 'absent');
  assert.equal(CT.situation(c, 'editeur.fictif/payant', [{ nom: 'module-payant.js', integrite: E1 }]).etat, 'absent');
});

test('Catalogue du dépôt conforme (gratuité, licence, empreintes, fiches, charte, page à jour)', async () => {
  const { verifier } = await import('../scripts/catalogue.mjs');
  assert.deepEqual(verifier(), []);
});
