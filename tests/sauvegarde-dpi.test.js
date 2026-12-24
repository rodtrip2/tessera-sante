// SPDX-License-Identifier: EUPL-1.2
// Copie chiffrée de la sauvegarde du DPI (0.154.0) : format, falsifications, périmées, lecture réservée à l'incident. Données fictives
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.self = globalThis;
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), crypto: require('../app/js/crypto.js'), validations: require('../app/js/validations.js') });
SIC.noyauJournal = require('../app/js/noyau-journal.js'); SIC.model = require('../app/js/model.js'); SIC.modules = require('../app/js/modules.js');
const D = require('../app/js/sauvegarde-dpi.js'), S = require('../app/js/module-secours.js');
const cle = new Uint8Array(32).fill(9), META = { nom: 'Plan (fictif).pdf', poste: 'POSTE-1', modifie: '2026-12-24T07:00:00Z', fait: '2026-12-24T07:10:00Z' };

test('Une copie se rouvre à l’identique, avec la seule clé de sa génération', async () => {
  const p = await D.paire(cle, 2), autre = await D.paire(cle, 3);
  for (const n of [0, 1, 100, D.BLOC, D.BLOC + 5]) {
    const o = new Uint8Array(n).map((x, i) => i % 251), c = await D.chiffrer(p.publique, 2, 'U1', META, o);
    assert.match(c.nom, D.NOM); assert.match(c.nom, /^20261224-070000-/);
    const r = await D.ouvrir(c.octets, p.privee);
    assert.equal(Buffer.compare(Buffer.from(r.octets), Buffer.from(o)), 0); assert.equal(r.nom, META.nom); assert.equal(r.service, 'U1');
    if (n === 100) { await assert.rejects(D.ouvrir(c.octets, autre.privee), /illisible/); assert.ok(!Buffer.from(c.octets).includes('Plan (fictif)'), 'nom du document chiffré'); }
  }
});

test('Copie abîmée, coupée, prolongée ou recomposée : refusée', async () => {
  const p = await D.paire(cle, 1), o = new Uint8Array(D.BLOC + 40).fill(4), c = (await D.chiffrer(p.publique, 1, 'U1', META, o)).octets, h = D.lireEntete(c);
  const lire = (x, titre) => D.ouvrir(x, p.privee, titre), refuse = (x) => assert.rejects(lire(x), /illisible/);
  for (const i of [20, h.suite + 3, h.suite + 30, c.length - 1, c.length - 60]) { const x = c.slice(); x[i] ^= 1; await refuse(x); }
  await refuse(c.slice(0, c.length - 1)); await refuse(Buffer.concat([c, Buffer.from([0])])); await refuse(new Uint8Array(3));
  // Dernier bloc retiré : le bloc précédent n'est pas marqué comme dernier
  await refuse(c.slice(0, c.length - (16 + 4 + 48 + 32)));
  // Service changé dans l'en-tête : la clé n'est plus la même
  const x = Buffer.from(c); x.write('U2', x.indexOf('"U1"') + 1); await refuse(new Uint8Array(x));
  assert.equal((await lire(c.slice(0, 16384), true)).nom, META.nom, 'titre lu sur le début du fichier');
});

test('Copies périmées : jamais retirées quand le dossier principal est vide, ni dans le délai de garde', () => {
  const n = (j, k) => '202612' + j + '-070000-' + String(k).repeat(32) + '.tdpi', t = Date.UTC(2026, 11, 24, 12);
  assert.deepEqual(D.perimees([], [n('01', 'a')], 7, t), []);
  assert.deepEqual(D.perimees([n('24', 'a')], [n('24', 'a'), n('18', 'b'), n('16', 'c'), 'autre.txt'], 7, t), [n('16', 'c')]);
  assert.deepEqual(D.perimees([n('24', 'a'), n('10', 'd')], [n('10', 'd')], 7, t), [], 'encore présente ici : gardée');
  assert.deepEqual(D.perimees(['20990101-000000-' + 'f'.repeat(32) + '.tdpi'], [n('16', 'c')], 7, t), [], 'date à venir : ignorée');
  assert.equal(D.dateNom('../coffre.json'), null);
  assert.equal(D.rangement('U1'), 'U1'); assert.match(D.rangement('Unité 1/..'), /^x-[0-9a-f]+$/); assert.match(D.rangement('CON'), /^x-/);
});

test('Lecture : rôle autorisé, mode secours activé dans le service, fonction activée', () => {
  const E = { etat: 'accord', date: '2026-12-22', auteur: 'Direction (fictif)', dpoInforme: '2026-12-21' };
  const cfg = { validations: { etats: { 'secours-dpi': E, 'copie-sauvegarde-dpi': E } }, services: [{ code: 'U1', libelle: 'U1' }, { code: 'U2', libelle: 'U2' }] };
  const act = [{ v: 1, id: 'e1', at: '2026-12-24T08:00:00.000Z', by: 'ide', type: 'SECOURS_ACTIVATION', data: { id: 'I1', service: 'U1', motif: 'Panne du DPI', debut: '2026-12-24T08:00' } }];
  const essai = (evts, roles, d, c) => S.controler('SECOURS_SAUVEGARDE', Object.assign({ service: 'U1', copie: '20261224-070000-' + 'a'.repeat(32) + '.tdpi', forme: 'lu' }, d), { compte: { id: 'x', roles, services: ['U1', 'U2'] }, etat: S.reduire(evts), config: c || cfg });
  essai(act, ['IDE']); essai(act, ['MEDECIN']); essai(act, ['CADRE']);
  assert.throws(() => essai([], ['IDE']), /mode secours est activé/);
  assert.throws(() => essai(act, ['IDE'], { service: 'U2' }), /mode secours est activé/);
  assert.throws(() => essai(act, ['AS']), /rôle autorisé/);
  // Ouverture aux aides-soignants par l'établissement (« Rôles et accès », demande du porteur du 24 décembre 2026)
  const avecAS = Object.assign({}, cfg, { roles: { AS: { accesModules: { secours: ['secours.consulter', 'secours.sauvegarde'] } } } });
  essai(act, ['AS'], {}, avecAS);
  assert.throws(() => essai([], ['AS'], {}, avecAS), /mode secours est activé/);
  assert.throws(() => essai(act, ['IDE'], { copie: '../coffre.json' }), /inconnue/);
  assert.throws(() => essai(act, ['IDE'], {}, Object.assign({}, cfg, { validations: { etats: { 'secours-dpi': E } } })), /désactivée/);
  essai([], ['IDE'], {}, Object.assign({}, cfg, { secours: { sauvegarde: 'toujours' } }));
});
