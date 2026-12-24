// SPDX-License-Identifier: EUPL-1.2
// Gardien des postes (0.151.0) : réglages communs (app/js/gardien.js) et script des postes (kit/outils/gardien.ps1)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), model: require('../app/js/model.js') });
const G = require('../app/js/gardien.js');
const PS = fs.readFileSync(path.join(__dirname, '..', 'kit', 'outils', 'gardien.ps1'), 'utf8');

test('Réglages du gardien : désactivé par défaut, valeurs hors bornes remplacées', () => {
  const o = G.options({});
  assert.deepEqual(o, Object.assign({}, SIC.model.CONFIG_DEFAUT.gardien));
  const x = G.options({ gardien: { actif: 'oui', frequences: { locale: 1, secours: 9999, integrite: '60' }, secours: { chemin: '..\\x', seuil: 0 } } });
  assert.deepEqual(x, o);
});

test('Réglages du gardien : chemins du dossier de secours', () => {
  ['\\\\serveur-b\\secours\\Tessera', '\\\\serveur-b\\secours$\\Copie de Tessera', 'D:\\Secours'].forEach((c) => assert.ok(G.cheminValide(c), c));
  ['', 'secours', 'D:\\', '\\\\serveur-b\\', '\\\\serveur-b\\a\\..\\b', 'D:\\a"b', 'http://exemple/x', '/mnt/x', 'D:\\a -Exports C:'].forEach((c) => assert.ok(!G.cheminValide(c), c));
  assert.match(G.defaut({ secours: { chemin: 'secours', seuil: 20 } }), /chemin complet/);
  assert.match(G.defaut({ secours: { chemin: '', seuil: 0 } }), /1 à 1000/);
  assert.equal(G.defaut({ secours: { chemin: '', seuil: 20 } }), '');
});

test('Fichier des postes : contenu attendu, sans rien d’autre du paramétrage', () => {
  const f = JSON.parse(G.fichier({ etablissement: 'CH (fictif)', exports: { dossier: 'sorties' }, gardien: { actif: true, frequences: { locale: 60 }, secours: { chemin: 'D:\\Secours\\', seuil: 50 }, enregistreLe: '2026-12-24T18:00:00.000Z' } }));
  assert.deepEqual(f, { format: 'tessera-gardien', v: 1, enregistreLe: '2026-12-24T18:00:00.000Z', actif: true, frequences: { locale: 60, secours: 15, integrite: 60 }, secours: { chemin: 'D:\\Secours', seuil: 50 }, exports: 'sorties' });
});

test('Script du gardien : mêmes valeurs par défaut et mêmes bornes que Tessera', () => {
  const d = SIC.model.CONFIG_DEFAUT.gardien;
  ['locale', 'secours', 'integrite'].forEach((k) => assert.ok(PS.includes('(Nombre $f.' + k + ' ' + d.frequences[k] + ' 5 1440)'), k));
  assert.ok(PS.includes('(Nombre $s.seuil ' + d.secours.seuil + ' 1 1000)'));
  assert.ok(PS.includes(G.DOSSIER + '\\' + G.FICHIER) && PS.includes("'tessera-gardien'"));
});

test('Script du gardien : aucune connexion Internet, aucune clé, aucun effacement de données', () => {
  const code = PS.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.doesNotMatch(code, /Invoke-WebRequest|Invoke-RestMethod|Net\.WebClient|HttpClient|TcpListener|Invoke-Expression|\biex\b|-Verb RunAs|EncodedCommand/i);
  assert.doesNotMatch(code, /Decrypt|Cryptography\.Aes/i);
  // Seuls ses propres fichiers sont supprimés (réglages reçus, résultat d'une action)
  assert.deepEqual([...code.matchAll(/Remove-Item -LiteralPath (\S+)/g)].map((m) => m[1]), ['$F_COMMUNS', '$f']);
  // Variables sans distinction de casse en PowerShell : une couleur ne doit pas porter le nom d'un paramètre
  assert.doesNotMatch(code, /\$(TEXTE|LARGEUR)\b/);
});
