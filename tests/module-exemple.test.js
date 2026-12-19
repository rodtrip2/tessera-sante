// SPDX-License-Identifier: EUPL-1.2
// Modules d'autres développeurs, étape 2 (0.114.0) : contrôle automatique d'un module et module d'exemple fictif
// « Commandes de pharmacie » (exemples/module-pharmacie). Données fictives : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');

const ex = (f) => join(__dirname, '..', 'exemples', 'module-pharmacie', f);
let V;
test.before(async () => { V = await import('../scripts/verifier-module.mjs'); });

test('Module d’exemple conforme au contrôle automatique (logique et interface)', () => {
  const r = V.verifierModule([ex('module-pharmacie.js'), ex('ui-pharmacie.js')]);
  assert.deepEqual(r.erreurs, []);
  assert.equal(r.contrat.id, 'pharmacie');
  assert.equal(r.contrat.contrat, 3);
});

test('Contrôle de forme : chaque règle de la charte vérifiable est signalée', () => {
  const mauvais = [
    'var a = 1;',
    "el.innerHTML = x;",
    "el.setAttribute('style', 'color: red');",
    "if (confirm('Sûr ?')) go();",
    "eval(code);",
    "fetch('/donnees');",
    "var u = 'https://exemple.invalid/script.js';",
    "var k = session.trousseau;",
    "var x = require('./droits.js');",
    "localStorage.setItem('a', 1);"
  ].join('\n');
  const e = V.verifierSource(mauvais, 'mauvais.js');
  assert.ok(e.some((x) => /en-tête de licence/.test(x.texte)));
  for (let ligne = 2; ligne <= 10; ligne++) assert.ok(e.some((x) => x.ligne === ligne), 'ligne ' + ligne + ' signalée');
  // Les commentaires ne comptent pas ; SIC.ui.confirmer reste permis
  assert.deepEqual(V.verifierSource("// SPDX-License-Identifier: EUPL-1.2\n// innerHTML interdit, voir https://exemple.invalid\nawait U.confirmer('Sûr ?');", 'bon.js'), []);
});

test('Module d’exemple : commandes, retard, fourniture lue par d’autres modules, fonction soumise à avis', () => {
  const P = globalThis.SIC.pharmacie;   // chargé par le contrôle (premier test), comme dans la page
  const SIC = globalThis.SIC;
  const jeu = P.contrat.formation.generer({ services: [{ code: 'U1' }] }).map((x, i) => Object.assign({ id: 'F' + i, by: 'demo', n: i }, x));
  const st = P.reduire(jeu);
  assert.deepEqual(P.commandes(st, ['U1']).map((c) => c.etat).sort(), ['attente', 'attente', 'livree']);
  assert.deepEqual(P.enRetard(st, ['U1'], {}).map((c) => c.id), ['PH-F1'], 'en attente depuis plus de 2 jours');
  assert.deepEqual(SIC.modules.lire('pharmacie.enAttente', st, { services: ['U1'] }).map((c) => c.id).sort(), ['PH-F1', 'PH-F3']);
  const d = { id: 'PH-X', service: 'U1', produit: 'Produit (fictif)', quantite: 1, patient: 'P1' };
  assert.throws(() => P.controler('PHARMACIE_COMMANDE', d, { etat: st, config: {} }), /au nom d’un patient/);
  const active = { validations: { etats: { 'pharmacie-nominative': { etat: 'avis', date: '2026-12-15', auteur: 'Admin (fictif)', reference: 'Avis fictif' } } } };
  P.controler('PHARMACIE_COMMANDE', d, { etat: st, config: active });
  assert.equal(SIC.validations.etat({}, 'pharmacie-nominative').etat, 'desactive');
  assert.ok(SIC.conservation.categories().some((c) => c.code === 'pharmacie'));
});

test('Formats 2 et 3 du contrat : auteur, licence, socle, types préfixés, icône et jeu de démonstration exigés', () => {
  const r = globalThis.SIC.modules.nouveau(), P = globalThis.SIC.pharmacie;
  const base = () => Object.assign({}, P.contrat, { id: 'pharma-b', identifiant: 'editeur.fr/pharma-b', saisies: Object.assign({}, P.contrat.saisies, { types: ['PHARMA_B_X'] }), avis: [], cles: undefined, fournitures: [] });
  r.declarer(base());
  const r2 = () => globalThis.SIC.modules.nouveau();
  assert.throws(() => r2().declarer(Object.assign(base(), { auteur: '' })), /auteur/);
  assert.throws(() => r2().declarer(Object.assign(base(), { licence: 'Propriétaire' })), /licence/);
  const dep = (x) => Object.assign({}, P.contrat.dependances, x);
  assert.throws(() => r2().declarer(Object.assign(base(), { socle: undefined, dependances: dep({ socle: '99.0.0' }) })), /socle 99\.0\.0/);
  assert.throws(() => r2().declarer(Object.assign(base(), { saisies: Object.assign({}, P.contrat.saisies, { types: ['COMMANDE'] }) })), /PHARMA_B_/);
  assert.throws(() => r2().declarer(Object.assign(base(), { formation: undefined })), /démonstration/);
  assert.throws(() => r2().declarer(Object.assign(base(), { contrat: 4 })), /format de contrat/);
  // Format 3 : identifiant unique, permissions du catalogue avec raison, dépendances complètes
  assert.throws(() => r2().declarer(Object.assign(base(), { identifiant: 'pharma-b' })), /identifiant unique/);
  assert.throws(() => r2().declarer(Object.assign(base(), { identifiant: 'editeur.fr/autre' })), /identifiant unique/);
  assert.throws(() => r2().declarer(Object.assign(base(), { permissions: [{ id: 'reseau', raison: 'x', obligatoire: true }] })), /permission inconnue/);
  assert.throws(() => r2().declarer(Object.assign(base(), { permissions: [{ id: 'exporter', raison: '', obligatoire: true }] })), /raison obligatoire/);
  assert.throws(() => r2().declarer(Object.assign(base(), { socle: undefined, besoins: undefined, dependances: dep({ donnees: [{ fourniture: 'equipe.referents', version: 1, obligatoire: false }] }) })), /raison obligatoire/);
  assert.throws(() => r2().declarer(Object.assign(base(), { besoins: [{ fourniture: 'equipe.contact', version: 1 }] })), /dependances/);
  assert.throws(() => r2().declarer(Object.assign(base(), { cles: { prefixes: ['zz-'], noms: () => [] } })), /cles-propres/);
  // Format 2 : permissions et dépendances refusées (format 3 attendu)
  assert.throws(() => r2().declarer(Object.assign(base(), { contrat: 2, dependances: undefined, besoins: [], socle: '0.114.0' })), /format de contrat 3/);
});
