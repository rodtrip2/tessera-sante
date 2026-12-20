// SPDX-License-Identifier: EUPL-1.2
// Actions croisées (0.124.0, point 4 du porteur, 20 décembre 2026) : un module propose à un autre un formulaire
// prérempli, que l'agent complète et valide ; déclaration, permission « proposer: », champs filtrés. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
const SIC = globalThis.SIC = { rules: require('../app/js/rules.js') };
SIC.model = require('../app/js/model.js');
SIC.droits = require('../app/js/droits.js');
SIC.permissions = require('../app/js/permissions.js');
SIC.validations = require('../app/js/validations.js');
SIC.modules = require('../app/js/modules.js');
SIC.noyauJournal = require('../app/js/noyau-journal.js');
require('../app/js/module-travaux.js');
const pharmacie = require('../exemples/module-pharmacie/module-pharmacie.js').contrat;
const fiche = require('../exemples/module-pharmacie/module.json');
const R = SIC.modules;

test('Formulaire déclaré par le module visé : données seulement, contrôlées à la déclaration', () => {
  const f = R.formulaire('travaux.demande');
  assert.equal(f.module.id, 'travaux');
  assert.deepEqual(f.def.champs.map((c) => c.cle), ['service', 'lieu', 'chambre', 'precisionLieu', 'description']);
  const base = (formulaires) => ({ id: 'essaif', libelle: 'Essai (fictif)', version: '1.0.0', acces: [], droits: SIC.droits.creer({ roles: SIC.model.ROLES, rolesDeService: SIC.model.ROLES_DE_SERVICE, acces: [], typesAdmin: [], droits: {} }),
    saisies: { types: [], reduire: () => ({}) }, reglages: { defaut: {} }, vues: { onglets: [{ code: 'a', libelle: 'A' }] }, formation: { generer: () => [] }, formulaires });
  assert.throws(() => R.nouveau().declarer(base([{ nom: 'travaux.autre', version: 1, libelle: 'X', champs: [{ cle: 'a', libelle: 'A' }] }])), /essaif\.nom/);
  assert.throws(() => R.nouveau().declarer(base([{ nom: 'essaif.f', version: 1, libelle: 'X', champs: [] }])), /champs/);
});

test('Proposer : déclaré, permis, module visé ouvert ; seuls les champs déclarés sont transmis', () => {
  let recu = null;
  R.completerInterface('travaux', { formulaires: { 'travaux.demande': (v, ctx) => { recu = { v, ctx }; return true; } } });
  const ouvert = () => true, config = {};
  R.obtenir('pharmacie').etablissement = true;   // module de l'établissement : permissions décidées par l'administrateur
  assert.equal(R.peutProposer('pharmacie', 'travaux.demande', config, ouvert), false, 'module d’exemple : permission à décider par l’administrateur');
  const accord = { permissionsModules: SIC.permissions.ecrire({}, 'pharmacie', SIC.permissions.declarees(fiche).map((p) => p.id), [], 'Admin (fictif)') };
  assert.equal(R.peutProposer('pharmacie', 'travaux.demande', accord, ouvert), true);
  assert.equal(R.peutProposer('pharmacie', 'travaux.demande', accord, () => false), false, 'module visé fermé à l’agent');
  assert.equal(R.peutProposer('pharmacie', 'equipe.inconnu', accord, ouvert), false);
  assert.equal(R.peutProposer('travaux', 'travaux.demande', accord, ouvert), false, 'pas à soi-même');
  R.proposer('pharmacie', 'travaux.demande', { service: 'U1', description: 'Panne (fictif)', motDePasse: 'x', lieu: { piege: 1 }, chambre: 'y'.repeat(5000) }, accord, ouvert);
  assert.deepEqual(Object.keys(recu.v).sort(), ['chambre', 'description', 'service']);
  assert.equal(recu.v.chambre.length, 2000);
  assert.equal(recu.ctx.source, 'pharmacie');
  assert.throws(() => R.proposer('pharmacie', 'travaux.demande', {}, config, ouvert), /non permise/);
  assert.ok(pharmacie.actions.some((a) => a.formulaire === 'travaux.demande'));
});

test('Permission « proposer: » : niveau du formulaire (ordinaire), libellé, déclaration vérifiée', () => {
  assert.equal(SIC.permissions.niveau('proposer:travaux.demande'), 'ordinaire');
  assert.match(SIC.permissions.libelle('proposer:travaux.demande'), /Demande de travaux \(module Demandes de travaux\)/);
  const d = JSON.parse(JSON.stringify(fiche));
  d.dependances.actions = [{ formulaire: 'pharmacie.xy', version: 1, obligatoire: false, raison: 'r' }, { formulaire: 'travaux.demande', version: 1, raison: '' }];
  const err = SIC.permissions.verifierFiche(d, 'pharmacie').join(' ; ');
  assert.match(err, /à lui-même/);
  assert.match(err, /obligatoire/);
  assert.match(err, /raison obligatoire/);
});

test('Fiche approuvée : les actions et les formulaires déclarés sont gardés (comparaison avec le module chargé)', () => {
  const ME = require('../app/js/modules-etablissement.js');
  const nette = ME.ficheNette(fiche, 'pharmacie');
  assert.deepEqual(nette.dependances.actions.map((a) => a.formulaire), ['travaux.demande']);
  assert.deepEqual(SIC.permissions.comparer(nette, pharmacie), []);
});
