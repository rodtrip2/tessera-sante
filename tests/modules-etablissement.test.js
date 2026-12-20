// SPDX-License-Identifier: EUPL-1.2
// Modules ajoutés par l'établissement (0.115.0) : approbation par l'administrateur (fichiers et empreintes), règles de
// forme appliquées avant l'approbation, adresses de scripts permises, fonction soumise à avis livrée désactivée. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
globalThis.self = globalThis;
const ME = require('../app/js/modules-etablissement.js');
const Charte = require('../app/js/charte-modules.js');
const V = require('../app/js/validations.js');
const M = require('../app/js/model.js');
const registre = require('../app/js/modules.js');
require('../app/js/confiance.js');

const ex = (f) => path.join(__dirname, '..', 'exemples', 'module-pharmacie', f);
const lire = (f) => ({ nom: f, texte: fs.readFileSync(ex(f), 'utf8') });
const integ = (t) => 'sha256-' + crypto.createHash('sha256').update(t).digest('base64');

test('Analyse des fichiers choisis par l’administrateur : module d’exemple conforme, logique en premier', () => {
  const a = ME.analyser([lire('ui-pharmacie.js'), lire('module.json'), lire('module-pharmacie.js')], Charte);
  assert.equal(a.id, 'pharmacie');
  assert.deepEqual(a.erreurs, []);
  assert.deepEqual(a.fichiers.map((f) => f.nom), ['module-pharmacie.js', 'ui-pharmacie.js']);
  assert.deepEqual(a.declaration, { libelle: 'Commandes de pharmacie (exemple)', version: '1.4.0', auteur: 'Projet Tessera Santé (exemple fictif)', licence: 'EUPL-1.2' });
  assert.equal(a.fiche.identifiant, 'tessera-sante.exemples/pharmacie');
  assert.deepEqual(a.fiche.permissions.map((p) => p.id), ['notifier', 'encart-aujourdhui', 'encart-patient']);
});

test('Analyse : fichier de logique absent, nom inattendu, règle de forme, contrat 1, identifiant réservé', () => {
  assert.match(ME.analyser([lire('ui-pharmacie.js')], Charte).erreurs[0].texte, /module-<identifiant>\.js/);
  const mauvais = { nom: 'module-essai.js', texte: "// SPDX-License-Identifier: EUPL-1.2\nel.innerHTML = x;\nvar c = { contrat: 1 };" };
  const e = ME.analyser([mauvais, { nom: 'autre.js', texte: '// SPDX-License-Identifier: EUPL-1.2' }], Charte).erreurs.map((x) => x.texte).join(' | ');
  assert.match(e, /HTML interprété/); assert.match(e, /contrat 3 attendu/); assert.match(e, /nom de fichier attendu/); assert.match(e, /module\.json/);
  assert.match(ME.analyser([{ nom: 'module-admin.js', texte: '// SPDX-License-Identifier: EUPL-1.2\ncontrat: 3' }], Charte).erreurs[0].texte, /réservé/);
  // Fiche illisible, d'un autre module, ou permission inconnue
  const js = lire('module-pharmacie.js'), fiche = JSON.parse(lire('module.json').texte);
  const avecFiche = (f) => ME.analyser([js, { nom: 'module.json', texte: typeof f === 'string' ? f : JSON.stringify(f) }], Charte).erreurs.map((x) => x.texte).join(' | ');
  assert.match(avecFiche('{ pas du json'), /illisible/);
  assert.match(avecFiche(Object.assign({}, fiche, { id: 'autre', identifiant: 'x.fr/autre' })), /différent du fichier/);
  assert.match(avecFiche(Object.assign({}, fiche, { permissions: [{ id: 'reseau', raison: 'Envoyer', obligatoire: true }] })), /permission inconnue/);
  assert.match(avecFiche(Object.assign({}, fiche, { identifiant: 'pharmacie' })), /identifiant unique/);
});

test('Empreinte au format du contrôle d’intégrité des scripts', async () => {
  const t = fs.readFileSync(ex('module-pharmacie.js'));
  assert.equal(await ME.empreinte(t), integ(t));
});

test('Approbation : réglage validé, refus d’une approbation incomplète, retrait', () => {
  const f = [{ nom: 'module-pharmacie.js', integrite: integ('a') }, { nom: 'ui-pharmacie.js', integrite: integ('b') }];
  const fiche = JSON.parse(lire('module.json').texte);
  assert.throws(() => ME.approuver({}, 'pharmacie', { libelle: 'Commandes (fictif)', version: '1.0.0', fichiers: f }), /incomplète/, 'sans fiche');
  // Module isolé (par défaut, 0.121.0) : le code approuvé est gardé avec l'approbation, un texte par fichier
  assert.throws(() => ME.approuver({}, 'pharmacie', { libelle: 'Commandes (fictif)', version: '1.0.0', fiche: fiche, fichiers: f }), /incomplète/, 'isolé sans code');
  const code = [{ nom: 'module-pharmacie.js', texte: 'a' }, { nom: 'ui-pharmacie.js', texte: 'b' }];
  const vi = ME.approuver({}, 'pharmacie', { libelle: 'Commandes (fictif)', fiche: fiche, fichiers: f, code: code, le: '2026-12-15T10:00:00Z', par: 'Admin (fictif)' });
  assert.equal(vi.modules.pharmacie.isole, true);
  assert.deepEqual(vi.modules.pharmacie.code, code);
  assert.throws(() => ME.approuver({}, 'pharmacie', { fiche: fiche, fichiers: f, code: [code[0], { nom: 'autre.js', texte: 'c' }] }), /incomplète/, 'code d’un fichier non approuvé');
  // Réactivation après un incident : date gardée, les incidents antérieurs ne comptent plus
  assert.equal(ME.reactiver({ modulesEtablissement: vi }, 'pharmacie', '2026-12-20T10:00:00Z').modules.pharmacie.reactiveLe, '2026-12-20T10:00:00Z');
  assert.throws(() => ME.reactiver({}, 'pharmacie'), /non approuvé/);
  // Sans isolement (choix de l'administrateur) : chargé depuis le dossier de sa version, sans code gardé
  const v = ME.approuver({}, 'pharmacie', { isole: false, libelle: 'Commandes (fictif)', version: '1.0.0', fiche: fiche, fichiers: f, le: '2026-12-15T10:00:00Z', par: 'Admin (fictif)' });
  assert.equal(v.modules.pharmacie.isole, false);
  assert.equal(v.modules.pharmacie.code, null);
  assert.equal(ME.fiche({ modulesEtablissement: v }, 'pharmacie').identifiant, 'tessera-sante.exemples/pharmacie');
  assert.equal(ME.approuves({ modulesEtablissement: v }).pharmacie.version, '1.4.0', 'version (dossier chargé) tirée de la fiche approuvée');
  assert.deepEqual(Object.keys(v.modules), ['pharmacie']);
  assert.deepEqual(ME.approuves({ modulesEtablissement: v }).pharmacie.fichiers, f);
  assert.throws(() => ME.approuver({}, 'pharmacie', { isole: false, fiche: fiche, fichiers: [{ nom: 'module-pharmacie.js', integrite: 'sha256-court' }] }), /incomplète/);
  assert.throws(() => ME.approuver({}, 'journal', { fichiers: f }), /réservé/);
  assert.throws(() => ME.approuver({}, 'pharmacie', { isole: false, fiche: fiche, fichiers: [{ nom: '../index.js', integrite: integ('a') }] }), /incomplète/);
  assert.deepEqual(ME.retirer({ modulesEtablissement: v }, 'pharmacie').modules, {});
  // Réglage altéré : entrée écartée à la lecture
  assert.deepEqual(ME.approuves({ modulesEtablissement: { modules: { pharmacie: { fichiers: [{ nom: 'module-pharmacie.js', integrite: 'x' }] } } } }), {});
});

test('Socle : adresses de scripts permises, fonction soumise à avis désactivée, réglage non exporté, modules livrés jamais retirés', () => {
  const c = globalThis.SIC.confiance;
  // Un dossier par version (0.120.0) : la version approuvée est celle qui est chargée
  assert.equal(c.script('etablissement/pharmacie/1.1.0/module-pharmacie.js'), 'etablissement/pharmacie/1.1.0/module-pharmacie.js');
  assert.equal(ME.adresse('pharmacie', '1.1.0', 'ui-pharmacie.js'), 'etablissement/pharmacie/1.1.0/ui-pharmacie.js');
  for (const u of ['etablissement/pharmacie/module-pharmacie.js', 'etablissement/pharmacie/../1.1.0/x.js', 'etablissement/pharmacie/1.1/x.js', 'etablissement/../js/x.js', 'etablissement/pharmacie/x.html', 'https://exemple.invalid/x.js', 'etablissement/x/y/z.js']) assert.throws(() => c.script(u), /refusée/, u);
  assert.equal(V.etat({}, 'modules-etablissement').etat, 'desactive');
  assert.ok(V.catalogue().filter((f) => f.code === 'modules-etablissement')[0].interlocuteurs.includes('rssi'));
  assert.equal(M.REGLAGES_EXCLUS.modulesEtablissement, 1);
  assert.equal(M.REGLAGES_EXCLUS.permissionsModules, 1);
  const r = registre.nouveau();
  r.declarer({ id: 'livre', libelle: 'Livré (fictif)', version: '1.0.0', acces: [], reference: true, saisies: { types: ['LIVRE_X'], reduire: () => ({}) }, reglages: { defaut: {} }, vues: { onglets: [] } });
  r.obtenir('livre').livre = true;
  r.retirer('livre');
  assert.ok(r.obtenir('livre'), 'module livré jamais retiré');
});
