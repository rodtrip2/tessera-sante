// SPDX-License-Identifier: EUPL-1.2
// Paramètres par groupes (0.131.0, décision du porteur du 20 décembre 2026) : rangement des rubriques, page affichée,
// recherche. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/js/parametres.js');
const { correspond } = require('../app/js/tri.js');

const place = (id) => ({ conges: 'equipe', equipe: 'equipe', isocont: 'seul:isocont', patients: 'unite' }[id] || 'autres');
const places = [{ code: 'unite', libelle: 'Unité' }, { code: 'seul:isocont', libelle: 'Isolement et contention' }, { code: 'equipe', libelle: 'Équipe' }, { code: 'autres', libelle: 'Autres modules' }];
const pages = [
  { groupe: 'perso', titre: 'Affichage', description: 'Taille du texte', action() {} },
  { onglet: 'admin-accueil', titre: 'Accueil' },
  { onglet: 'admin', sous: 'services', titre: 'Établissement et services', panneaux: ['Services', 'Modules activés par service'] },
  { onglet: 'admin', sous: 'securite', titre: 'Sécurité et clés', panneaux: ['Connexion : mots de passe et second facteur'] },
  { onglet: 'admin-patients', sous: 'fiche', titre: 'Fiche patient par service', panneaux: [] },
  { onglet: 'admin-patients', sous: 'conservation', titre: 'Conservation des données', panneaux: [] },
  { onglet: 'admin-isocont', sous: 'decompte', titre: 'Décompte', panneaux: [] },
  { onglet: 'cadre-conges', titre: 'Congés' },
  { onglet: 'cadre-aujourdhui', titre: 'Page « Aujourd’hui »' },
  { onglet: 'journal', titre: 'Journal' }
];
const gs = P.ranger(pages, places, place);
const codes = gs.map((g) => g.code);

test('Rangement : réglages communs d’abord, puis les modules dans l’ordre de la barre ; groupes vides absents', () => {
  assert.deepEqual(codes, ['accueil', 'perso', 'etablissement', 'securite', 'donnees', 'affichage', 'module:unite', 'module:seul:isocont', 'module:equipe']);
  assert.deepEqual(gs.filter((g) => g.code === 'donnees')[0].pages.map((p) => p.titre), ['Conservation des données', 'Journal']);
  assert.equal(gs.reduce((n, g) => n + g.pages.length, 0), pages.length, 'aucune rubrique perdue');
  assert.equal(P.groupeDe({ onglet: 'nouvel-onglet' }, place), 'etablissement', 'onglet du socle non rangé : jamais perdu');
});

test('Agent sans réglage à gérer : ses réglages seulement', () => {
  assert.deepEqual(P.ranger(pages.slice(0, 1), places, place).map((g) => g.code), ['perso']);
});

test('Page affichée : la rubrique demandée, sinon la première de l’onglet', () => {
  assert.equal(P.trouver(gs, 'admin', 'securite').page.titre, 'Sécurité et clés');
  assert.equal(P.trouver(gs, 'admin', 'inconnue').page.sous, 'services');
  assert.equal(P.trouver(gs, 'cadre-conges', 'securite').groupe.code, 'module:equipe');
  assert.equal(P.trouver(gs, 'parametres', ''), null);
});

test('Recherche : pages et panneaux, sans accents ni casse', () => {
  assert.deepEqual(P.chercher(gs, 'SECURITE', correspond).map((x) => x.page.titre + '|' + x.panneau), ['Sécurité et clés|']);
  assert.deepEqual(P.chercher(gs, 'mots de passe', correspond).map((x) => x.panneau), ['Connexion : mots de passe et second facteur']);
  assert.deepEqual(P.chercher(gs, 'taille du texte', correspond).map((x) => x.page.titre), ['Affichage']);
  assert.deepEqual(P.chercher(gs, 'zzz', correspond), []);
});
