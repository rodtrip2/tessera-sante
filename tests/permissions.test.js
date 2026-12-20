// SPDX-License-Identifier: EUPL-1.2
// Permissions et dépendances des modules (0.120.0) : catalogue, déclaration (contrat ou fiche module.json), accord ou
// refus par l'administrateur, module suspendu, lecture des données d'un autre module soumise à permission. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
const P = require('../app/js/permissions.js');
const registre = require('../app/js/modules.js');
const fiche = require('../exemples/module-pharmacie/module.json');

/** Contrat minimal au format 3 (fictif), sans droits propres (module de référence). */
function contrat(id, x) {
  return Object.assign({ id: id, libelle: 'Essai ' + id + ' (fictif)', version: '1.0.0', acces: [], reference: true, contrat: 3, identifiant: 'exemple.invalid/' + id,
    auteur: 'Éditeur (fictif)', licence: 'EUPL-1.2', dessin: ['M4 4h16v16H4z'], formation: { generer: () => [] },
    saisies: { types: [id.toUpperCase().replace(/-/g, '_') + '_X'], reduire: () => ({}) }, reglages: { defaut: {} }, vues: { onglets: [] },
    permissions: [{ id: 'exporter', raison: 'Exporter la liste (fictif).', obligatoire: true }, { id: 'notifier', raison: 'Pastille (fictif).', obligatoire: false }],
    dependances: { socle: '0.1.0', modules: [], donnees: [] } }, x || {});
}

test('Catalogue : niveaux, libellés, ce qu’aucune permission ne permet', () => {
  assert.deepEqual(Object.keys(P.NIVEAUX), ['ordinaire', 'sensible', 'clinique']);
  for (const k of Object.keys(P.CATALOGUE)) assert.ok(P.NIVEAUX[P.CATALOGUE[k].niveau], k);
  assert.equal(P.niveau('donnees-cliniques'), 'clinique');
  assert.equal(P.niveau('lire:inconnu.donnee'), 'sensible', 'donnée d’un module absent : sensible par défaut');
  assert.ok(P.IMPOSSIBLES.some((t) => /réseau/.test(t)));
  assert.ok(P.IMPOSSIBLES.some((t) => /clés/.test(t)));
});

test('Fiche de déclaration du module d’exemple conforme ; erreurs signalées', () => {
  assert.deepEqual(P.verifierFiche(fiche, 'pharmacie'), []);
  const e = (x) => P.verifierFiche(Object.assign({}, fiche, x), 'pharmacie').join(' | ');
  assert.match(e({ fiche: 2 }), /format de fiche/);
  assert.match(e({ version: '1.0' }), /version/);
  assert.match(e({ licence: '' }), /licence/);
  assert.match(e({ permissions: [{ id: 'notifier', raison: 'x', obligatoire: true }, { id: 'notifier', raison: 'x', obligatoire: true }] }), /en double/);
  assert.match(e({ permissions: [{ id: 'notifier', raison: 'x' }] }), /obligatoire/);
  assert.match(e({ dependances: { socle: '0.120.0', modules: [], donnees: [], reseau: [] } }), /rubrique inconnue/);
  assert.match(e({ dependances: { socle: '0.120.0', modules: [{ id: 'equipe', version: '1', obligatoire: true, raison: 'x' }], donnees: [] } }), /version minimale/);
  assert.match(e({ dependances: { socle: '0.120.0', modules: [], donnees: [{ fourniture: 'pharmacie.liste', version: 1, obligatoire: true, raison: 'x' }] } }), /lui-même/);
  assert.match(e({ fournit: [{ nom: 'autre.liste', version: 1 }] }), /fournit/);
  assert.match(e({ signature: 12 }), /signature/);
  assert.deepEqual(P.verifierFiche([], 'pharmacie'), ['fiche de déclaration illisible (objet JSON attendu)']);
});

test('Permissions demandées : déclarées, puis lecture des données d’un autre module ; comparaison fiche / contrat', () => {
  const d = P.declarees(fiche);
  assert.deepEqual(d.map((p) => [p.id, p.obligatoire]), [['notifier', false], ['encart-aujourdhui', false], ['encart-patient', false], ['lire:equipe.referents', false], ['proposer:travaux.demande', false]]);
  assert.equal(d[4].niveau, 'ordinaire', 'proposer un formulaire : ordinaire par défaut (l’agent valide)');
  assert.match(d[4].libelle, /formulaire prérempli/);
  assert.ok(d.every((p) => p.raison && p.libelle && p.niveau));
  assert.deepEqual(P.comparer(fiche, fiche), []);
  assert.deepEqual(P.comparer(fiche, Object.assign({}, fiche, { version: '9.9.9' })), ['version']);
  assert.deepEqual(P.comparer(fiche, Object.assign({}, fiche, { permissions: [{ id: 'notifier', raison: 'autre raison', obligatoire: true }] })), ['permissions']);
  assert.deepEqual(P.comparer(fiche, Object.assign({}, fiche, { fournit: [] })), ['fournit']);
});

test('Accords de l’administrateur : à décider, accordée, refusée, nouvelle permission après une mise à jour', () => {
  const c = contrat('essai-p');
  // Module de l'établissement : rien n'est accordé d'office ; une permission obligatoire à décider suspend le module
  let s = P.situation({}, c, 'essai-p', false);
  assert.deepEqual(s.permissions.map((p) => p.etat), ['a-decider', 'a-decider']);
  assert.equal(s.suspendu, true); assert.equal(s.aDecider, 2);
  // Module officiel : tout est accordé tant que l'administrateur n'a rien décidé
  assert.equal(P.situation({}, c, 'essai-p', true).suspendu, false);
  // Décision : obligatoire accordée, facultative refusée
  let cfg = { permissionsModules: P.ecrire({}, 'essai-p', ['exporter'], ['notifier'], 'Admin (fictif)', '2026-12-16T08:00:00Z') };
  s = P.situation(cfg, c, 'essai-p', false);
  assert.deepEqual(s.permissions.map((p) => p.etat), ['accordee', 'refusee']);
  assert.equal(s.suspendu, false);
  assert.equal(s.decision.par, 'Admin (fictif)');
  // Mise à jour du module : une permission nouvelle est « à décider » ; obligatoire, elle suspend le module
  const c2 = contrat('essai-p', { permissions: c.permissions.concat([{ id: 'agents', raison: 'Noms des agents (fictif).', obligatoire: true }]) });
  s = P.situation(cfg, c2, 'essai-p', false);
  assert.equal(s.permissions[2].etat, 'a-decider');
  assert.equal(s.suspendu, true);
  assert.deepEqual(s.bloquantes.map((p) => p.id), ['agents']);
  // Obligatoire retirée : suspendu ; réglage altéré : nettoyé à la lecture
  cfg = { permissionsModules: P.ecrire(cfg, 'essai-p', [], ['exporter', 'notifier'], 'Admin (fictif)') };
  assert.equal(P.situation(cfg, c, 'essai-p', false).suspendu, true);
  assert.deepEqual(P.normaliser({ 'Pas bon': {}, ok: { accordees: ['exporter', 'exporter', 3, '<x>'], refusees: ['exporter', 'notifier'] } }),
    { ok: { accordees: ['exporter'], refusees: ['notifier'], le: '', par: '' } });
  assert.deepEqual(P.oublier(cfg, 'essai-p'), {});
});

test('Registre : format 3 déclaré, module suspendu hors service, permission vérifiée, lecture soumise à permission', () => {
  const r = registre.nouveau();
  r.declarer(contrat('fournisseur', { contrat: 1, identifiant: undefined, permissions: undefined, dependances: undefined,
    fournitures: [{ nom: 'fournisseur.liste', version: 1, libelle: 'la liste (fictive)', niveau: 'ordinaire', champs: ['a'], lire: () => ['donnée (fictive)'] }] }));
  const lecteur = r.declarer(contrat('lecteur', { dependances: { socle: '0.1.0', modules: [{ id: 'fournisseur', version: '1.0.0', obligatoire: true, raison: 'Lire sa liste (fictif).' }],
    donnees: [{ fourniture: 'fournisseur.liste', version: 1, obligatoire: false, raison: 'Afficher la liste (fictif).' }] } }));
  assert.equal(lecteur.socle, '0.1.0');
  assert.deepEqual(lecteur.besoins, [{ fourniture: 'fournisseur.liste', version: 1, obligatoire: false }]);
  lecteur.etablissement = true;
  // Rien d'accordé : suspendu (obligatoire à décider), hors service, lecture refusée
  assert.equal(r.suspendu('lecteur', {}), true);
  assert.equal(r.enService('lecteur', {}), false);
  assert.equal(r.lirePour('lecteur', 'fournisseur.liste', {}, {}, {}), null);
  // Accordé : en service, lecture permise ; une fourniture non déclarée reste refusée
  const cfg = { permissionsModules: P.ecrire({}, 'lecteur', ['exporter', 'lire:fournisseur.liste'], ['notifier'], 'Admin (fictif)') };
  assert.equal(r.suspendu('lecteur', cfg), false);
  assert.equal(r.permis('lecteur', 'exporter', cfg), true);
  assert.equal(r.permis('lecteur', 'notifier', cfg), false);
  assert.deepEqual(r.lirePour('lecteur', 'fournisseur.liste', {}, {}, cfg), ['donnée (fictive)']);
  assert.equal(r.lirePour('lecteur', 'autre.liste', {}, {}, cfg), null);
  // Formats 1 et 2 : pas de permission déclarée, toujours permis
  assert.equal(r.permis('fournisseur', 'notifier', {}), true);
  assert.equal(r.suspendu('fournisseur', {}), false);
  // Module requis absent ou trop ancien : suspendu
  const r2 = registre.nouveau();
  const seul = r2.declarer(contrat('seul', { dependances: { socle: '0.1.0', modules: [{ id: 'absent', version: '2.0.0', obligatoire: true, raison: 'Requis (fictif).' }], donnees: [] } }));
  assert.deepEqual(r2.modulesManquants(), [{ module: 'seul', requis: 'absent', version: '2.0.0', obligatoire: true }]);
  assert.equal(r2.suspendu('seul', { permissionsModules: P.ecrire({}, 'seul', ['exporter', 'notifier'], [], 'Admin (fictif)') }), true);
  assert.ok(seul);
  // Libellé de la lecture : celui que donne la fourniture
  globalThis.SIC = { modules: r };
  assert.equal(P.libelle('lire:fournisseur.liste'), 'Lire la liste (fictive) (module Essai fournisseur (fictif))');
  assert.equal(P.niveau('lire:fournisseur.liste'), 'ordinaire');
  delete globalThis.SIC;
});

test('Avertissement à l’approbation : clés par service et fiches des patients (0.123.1)', () => {
  const f = (perms, donnees) => ({ permissions: perms.map((id) => ({ id, raison: 'r', obligatoire: false })), dependances: { socle: '0.123.0', modules: [], donnees: donnees.map((x) => ({ fourniture: x, version: 1, obligatoire: false, raison: 'r' })) } });
  assert.equal(P.avertissements(f(['cles-propres'], ['patients.fiches'])).length, 1);
  assert.deepEqual(P.avertissements(f(['cles-propres'], ['equipe.referents'])), []);
  assert.deepEqual(P.avertissements(f(['notifier'], ['patients.fiches'])), []);
});
