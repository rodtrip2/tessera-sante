// SPDX-License-Identifier: EUPL-1.2
// « Prêt pour le pilote » : points vérifiés par Tessera ou notés à la main (0.157.0). Données fictives ; npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/js/pilote.js');
const J = '2026-12-25';
const point = (e, code) => e.groupes.flatMap((g) => g.points).find((p) => p.code === code);

test('Pilote : chaque point a un groupe connu, un code unique et un libellé', () => {
  assert.equal(new Set(P.POINTS.map((p) => p.code)).size, P.POINTS.length);
  P.POINTS.forEach((p) => assert.ok(P.GROUPES.some((g) => g.code === p.groupe) && p.libelle, p.code));
});

test('Pilote : rien n’est coché par défaut ; un fait vérifié se coche seul, un fait illisible reste à faire', () => {
  const e = P.evaluer({}, {});
  assert.equal(e.faits, 0); assert.equal(e.total, P.POINTS.length); assert.equal(e.pret, false);
  assert.match(point(e, 'secours').detail, /non vérifiable/);
  const f = P.evaluer({}, { secours: { bon: true, texte: 'vérifiée' }, complete: { bon: false, texte: 'jamais faite' } });
  assert.equal(point(f, 'secours').etat, 'fait'); assert.equal(point(f, 'complete').etat, 'afaire'); assert.equal(f.faits, 1);
});

test('Pilote : noter un point à la main, le retirer, le dire sans objet', () => {
  let c = { pilote: P.noter({}, 'dpo', { etat: 'fait', date: '2026-12-20', note: ' Avis  écrit (fictif) ', nom: 'Admin (fictif)' }, J) };
  assert.equal(point(P.evaluer(c, {}), 'dpo').detail, 'le 20/12/2026, Avis écrit (fictif), Admin (fictif)');
  c = { pilote: P.noter(c, 'exercice', { etat: 'sansobjet', note: 'Module non utilisé', nom: 'Admin (fictif)' }, J) };
  assert.equal(P.evaluer(c, {}).total, P.POINTS.length - 1);
  assert.equal(P.evaluer(c, {}).faits, 1);
  c = { pilote: P.noter(c, 'dpo', { etat: 'afaire' }, J) };
  assert.deepEqual(Object.keys(c.pilote.points), ['exercice']);
});

test('Pilote : un point vérifié par Tessera ne se coche pas à la main ; date et motif contrôlés', () => {
  assert.throws(() => P.noter({}, 'secours', { etat: 'fait', date: J }, J), /tout seul/);
  assert.equal(point(P.evaluer({ pilote: { points: { secours: { etat: 'fait', date: J } } } }, {}), 'secours').etat, 'afaire');
  assert.throws(() => P.noter({}, 'dpo', { etat: 'fait', date: '2026-12-26' }, J), /à venir/);
  assert.throws(() => P.noter({}, 'dpo', { etat: 'fait', date: '2026-02-31' }, J), /date/);
  assert.throws(() => P.noter({}, 'dpo', { etat: 'sansobjet', note: ' ' }, J), /sans objet/);
  assert.deepEqual(P.notes({ pilote: { points: { inconnu: { etat: 'fait' }, dpo: 'x' } } }), {});
});

test('Pilote : prêt quand tout est fait ou sans objet', () => {
  let c = {};
  const faits = {};
  P.POINTS.forEach((p) => { if (p.auto) faits[p.code] = { bon: true, texte: '' }; else c = { pilote: P.noter(c, p.code, { etat: 'fait', date: J }, J) }; });
  assert.equal(P.evaluer(c, faits).pret, true);
});
