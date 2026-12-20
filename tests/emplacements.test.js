// SPDX-License-Identifier: EUPL-1.2
// Emplacements (0.125.0, point 3 du porteur, 20 décembre 2026) : encarts des modules dans « Aujourd'hui » et la fiche
// d'un patient ; contenu réduit par le socle, permission « encart-<lieu> », module suspendu ou fermé écarté. npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.self = globalThis;
const SIC = globalThis.SIC = { VERSION: /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'version.js'), 'utf8'))[1] };
SIC.rules = require('../app/js/rules.js');
SIC.noyauJournal = require('../app/js/noyau-journal.js');
SIC.model = require('../app/js/model.js');
SIC.droits = require('../app/js/droits.js');
SIC.permissions = require('../app/js/permissions.js');
SIC.validations = require('../app/js/validations.js');
SIC.modules = require('../app/js/modules.js');
const CI = require('../app/js/cadres-isoles.js');
require('../exemples/module-pharmacie/module-pharmacie.js');
const fiche = require('../exemples/module-pharmacie/module.json');
const R = SIC.modules;

test('Encart réduit par le socle : textes bornés, 20 lignes, niveaux connus, rien → null', () => {
  assert.equal(R.normaliserEncart(null), null);
  assert.equal(R.normaliserEncart('texte'), null);
  assert.equal(R.normaliserEncart({ lignes: [] }), null);
  const e = R.normaliserEncart({ titre: '  Titre   (fictif) ' + 'x'.repeat(200), vide: 'Rien',
    lignes: Array.from({ length: 30 }, (_, i) => ({ texte: 'Ligne ' + i, detail: 7, niveau: i === 0 ? 'alerte' : i === 1 ? 'danger' : 'info', autre: 'ignoré' })).concat([{ texte: '' }]) });
  assert.equal(e.titre.length, 80);
  assert.ok(e.titre.startsWith('Titre (fictif)'));
  assert.equal(e.lignes.length, 20);
  assert.deepEqual(e.lignes[0], { texte: 'Ligne 0', detail: '7', niveau: 'alerte' });
  assert.equal(e.lignes[1].niveau, '', 'niveau inconnu effacé');
  assert.equal(e.lignes[2].autre, undefined, 'champ non prévu écarté');
  assert.deepEqual(R.normaliserEncart({ vide: 'Aucune commande (fictif).' }), { titre: '', lignes: [], vide: 'Aucune commande (fictif).' });
});

test('Modules qui affichent un encart : fonction, permission accordée, non suspendu, ouvert à l’agent', () => {
  R.completerInterface('pharmacie', { encarts: { aujourdhui: () => ({ titre: 'A' }), patient: () => ({ titre: 'P' }) } });
  R.obtenir('pharmacie').etablissement = true;
  const ouvert = () => true;
  const ids = (lieu, config, o) => R.encartsPour(lieu, config, o || ouvert).map((m) => m.id);
  assert.ok(!ids('aujourdhui', {}).includes('pharmacie'), 'permission non accordée');
  const toutes = SIC.permissions.declarees(fiche).map((p) => p.id);
  const accord = (sauf) => ({ permissionsModules: SIC.permissions.ecrire({}, 'pharmacie', toutes.filter((p) => p !== sauf), [], 'Admin (fictif)') });
  assert.ok(ids('aujourdhui', accord()).includes('pharmacie'));
  assert.ok(ids('patient', accord()).includes('pharmacie'));
  assert.ok(!ids('patient', accord('encart-patient')).includes('pharmacie'), 'encart du patient refusé, module non suspendu (facultatif)');
  assert.ok(ids('aujourdhui', accord('encart-patient')).includes('pharmacie'));
  assert.ok(!ids('aujourdhui', accord(), () => false).includes('pharmacie'), 'module fermé à l’agent');
  assert.ok(!ids('ailleurs', accord()).includes('pharmacie'), 'lieu inconnu');
});

test('Cadre isolé : message « encarts » borné, lieux déclarés dans le descripteur', () => {
  assert.deepEqual(CI.lireMessage({ type: 'encarts', aujourdhui: { titre: 'T (fictif)', lignes: [{ texte: 'a' }] } }), { type: 'encarts', aujourdhui: { titre: 'T (fictif)', lignes: [{ texte: 'a' }] } });
  assert.deepEqual(CI.lireMessage({ type: 'encarts' }), { type: 'encarts', aujourdhui: null });
  assert.equal(CI.lireMessage({ type: 'encarts', aujourdhui: { t: 'x'.repeat(70 * 1024) } }).type, 'incident');
  const pharmacie = R.obtenir('pharmacie');
  const d = CI.descripteur(Object.assign({}, pharmacie, { interface: { encarts: { patient: () => null } } }), Object.keys(SIC.model.ROLES));
  assert.deepEqual(d.encarts, ['patient']);
});
