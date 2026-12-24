// SPDX-License-Identifier: EUPL-1.2
// Gardien des postes (0.151.0) : réglages communs (app/js/gardien.js) et script des postes (kit/outils/gardien.ps1)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
globalThis.SIC = Object.assign(globalThis.SIC || {}, { rules: require('../app/js/rules.js'), model: require('../app/js/model.js') });
SIC.validations = SIC.validations || require('../app/js/validations.js');
SIC.crypto = SIC.crypto || require('../app/js/crypto.js'); SIC.sauvegardeDpi = require('../app/js/sauvegarde-dpi.js');
const G = require('../app/js/gardien.js');
const PS = fs.readFileSync(path.join(__dirname, '..', 'kit', 'outils', 'gardien.ps1'), 'utf8');

test('Réglages du gardien : désactivé par défaut, valeurs hors bornes remplacées', () => {
  const o = G.options({});
  assert.deepEqual(o, Object.assign({}, SIC.model.CONFIG_DEFAUT.gardien));
  const x = G.options({ gardien: { actif: 'oui', frequences: { locale: 1, secours: 9999, integrite: '60' }, secours: { chemin: '..\\x', seuil: 0 }, echanges: { relais: 'relais', navette: 1, delai: 99, frequence: 0, cles: 'x' } } });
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
  assert.deepEqual(f, { format: 'tessera-gardien', v: 1, enregistreLe: '2026-12-24T18:00:00.000Z', actif: true, frequences: { locale: 60, secours: 15, integrite: 60 }, secours: { chemin: 'D:\\Secours', seuil: 50 }, echanges: { relais: '', navette: false, delai: 2, frequence: 2, cles: [] }, usb: { actif: false, delai: 72, frequence: 240, chiffree: false, cles: [] }, dpi: { actif: false, frequence: 60, garde: 7, delai: 36, cle: null, sources: [] }, exports: 'sorties' });
});

test('Script du gardien : mêmes valeurs par défaut et mêmes bornes que Tessera', () => {
  const d = SIC.model.CONFIG_DEFAUT.gardien;
  ['locale', 'secours', 'integrite'].forEach((k) => assert.ok(PS.includes('(Nombre $f.' + k + ' ' + d.frequences[k] + ' 5 1440)'), k));
  assert.ok(PS.includes('(Nombre $s.seuil ' + d.secours.seuil + ' 1 1000)'));
  assert.ok(PS.includes('(Nombre $e.delai ' + d.echanges.delai + ' 0 60)') && PS.includes('(Nombre $e.frequence ' + d.echanges.frequence + ' 1 60)'));
  assert.ok(PS.includes(G.DOSSIER + '\\' + G.FICHIER) && PS.includes("'tessera-gardien'"));
});

test('Script du gardien : aucune connexion Internet, aucune clé, aucun effacement de données', () => {
  const code = PS.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.doesNotMatch(code, /Invoke-WebRequest|Invoke-RestMethod|Net\.WebClient|HttpClient|TcpListener|Invoke-Expression|\biex\b|-Verb RunAs|EncodedCommand/i);
  assert.doesNotMatch(code, /Decrypt|ImportPkcs|ExportParameters\(\$true/i);
  // Seuls ses propres fichiers sont supprimés (réglages reçus, résultat d'une action)
  assert.deepEqual([...code.matchAll(/Remove-Item -LiteralPath (\S+)/g)].map((m) => m[1]), ['$F_COMMUNS', '$f']);
  // Variables sans distinction de casse en PowerShell : une couleur ne doit pas porter le nom d'un paramètre
  assert.doesNotMatch(code, /\$(TEXTE|LARGEUR)\b/);
});

test('Échanges sans réseau : clés autorisées, dossier relais', () => {
  assert.deepEqual(G.options({ gardien: { echanges: { cles: ['a1b2-c3d4', 'A1B2C3D4', 'zz'] } } }).echanges.cles, ['A1B2C3D4']);
  const g = (e) => G.defaut({ secours: { chemin: 'D:\\Secours', seuil: 20 }, echanges: e });
  assert.equal(g({ relais: '\\\\poste-1\\relais', delai: 0, cles: ['A1B2C3D4'] }), '');
  assert.match(g({ relais: 'relais' }), /Dossier relais/);
  assert.match(g({ relais: 'd:\\secours\\' }), /différent/);
  assert.match(g({ delai: 61 }), /0 à 60/);
  assert.match(g({ cles: ['A1B2'] }), /huit caractères/);
});

test('Échanges sans réseau : mêmes formats que Tessera, dossier du gardien jamais copié ailleurs', () => {
  const st = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'store.js'), 'utf8');
  assert.match(st, /REPERE_ECHANGE = 'echange-tessera\.json', ECHANGE_JOURS = 62, SAISIE_MIN = 40, SAISIE_MAX = 64 \* 1048576/);
  assert.ok(PS.includes("$REPERE = 'echange-tessera.json'; $ECHANGE_JOURS = 62; $SAISIE_MIN = 40; $SAISIE_MAX = 64MB"));
  assert.match(st, /EXCLUS_MIROIR = [^;]*'echange-gardien'/);
  assert.match(st, /RESERVES = [^;]*'echange-gardien'/);
});

test('Copie sur clé USB : livrée désactivée, réglages et bornes communs au script', () => {
  assert.equal(G.usbActive({}), false);
  const oui = { validations: { etats: { 'copie-cle-usb': { etat: 'accord', date: '2026-12-24', auteur: 'Direction (fictif)' } } }, gardien: { usb: { delai: 48, frequence: 60, chiffree: false, cles: ['a1b2-c3d4'] } } };
  assert.deepEqual(JSON.parse(G.fichier(oui)).usb, { actif: true, delai: 48, frequence: 60, chiffree: false, cles: ['A1B2C3D4'] });
  assert.equal(JSON.parse(G.fichier({ gardien: { usbDepose: true, usb: { actif: true } } })).usb.actif, false);
  const d = SIC.model.CONFIG_DEFAUT.gardien.usb;
  assert.ok(PS.includes('(Nombre $u.delai ' + d.delai + ' 1 720)') && PS.includes('(Nombre $u.frequence ' + d.frequence + ' 30 1440)') && PS.includes('usb = ($u.actif -eq $true)') && PS.includes('usbChiffree = ($u.chiffree -eq $true)'));
  const g = (u, e) => G.defaut({ secours: { chemin: '', seuil: 20 }, echanges: e || {}, usb: u });
  assert.equal(g({ delai: 72, cles: ['A1B2C3D4'] }), '');
  assert.match(g({ delai: 0 }), /1 à 720/);
  assert.match(g({ cles: ['A1B2'] }), /huit caractères/);
  assert.match(g({ cles: ['A1B2C3D4'] }, { cles: ['A1B2-C3D4'] }), /à la fois/);
});

// ------------------------------------------------------------ Copie chiffrée de la sauvegarde du DPI (0.154.0)
const CLE_DPI = { g: 3, publique: 'B'.repeat(87) + '=' };

test('Sauvegarde du DPI : désactivée par défaut, ni poste ni clé dans le fichier des postes', () => {
  const src = [{ poste: 'POSTE-1', service: 'U1', dossier: 'C:\\SauvegardeDPI\\' }], g = { dpi: { sources: src, garde: 5 }, dpiDepose: CLE_DPI };
  assert.deepEqual(JSON.parse(G.fichier({ gardien: g })).dpi, { actif: false, frequence: 60, garde: 5, delai: 36, cle: null, sources: [] });
  const oui = { validations: { etats: { 'copie-sauvegarde-dpi': { etat: 'accord', date: '2026-12-24', auteur: 'Direction (fictif)', dpoInforme: '2026-12-23' } } } };
  assert.deepEqual(JSON.parse(G.fichier(Object.assign({ gardien: g }, oui))).dpi, { actif: true, frequence: 60, garde: 5, delai: 36, cle: CLE_DPI, sources: [{ poste: 'POSTE-1', service: 'U1', dossier: 'C:\\SauvegardeDPI', rangement: 'U1' }] });
  assert.equal(JSON.parse(G.fichier(Object.assign({ gardien: { dpi: { sources: src } } }, oui))).dpi.actif, false, 'sans clé enregistrée : rien');
});

test('Sauvegarde du DPI : saisies refusées, mêmes bornes que le script', () => {
  const g = (dpi) => G.defaut({ secours: { chemin: '', seuil: 20 }, dpi }), x = { poste: 'POSTE-1', service: 'U1', dossier: 'C:\\DPI' };
  assert.equal(g({ sources: [x] }), '');
  assert.match(g({ sources: [Object.assign({}, x, { poste: '' })] }), /nom Windows/);
  assert.match(g({ sources: [Object.assign({}, x, { dossier: 'C:\\' })] }), /chemin complet/);
  assert.match(g({ sources: [x, x] }), /deux fois/);
  assert.match(g({ garde: 0 }), /1 à 30/); assert.match(g({ delai: 721 }), /0 à 720/);
  const d = SIC.model.CONFIG_DEFAUT.gardien.dpi;
  assert.ok(PS.includes('(Nombre $d.frequence ' + d.frequence + ' 15 1440)') && PS.includes('(Nombre $d.garde ' + d.garde + ' 1 30)') && PS.includes('(Nombre $d.delai ' + d.delai + ' 0 720)'));
});

test('Sauvegarde du DPI : l’original n’est ouvert qu’en lecture par le gardien', () => {
  const bloc = PS.slice(PS.indexOf('# --- Copie chiffrée de la sauvegarde du DPI'), PS.indexOf('function Faire([string]'));
  assert.ok(bloc.length > 2000);
  assert.equal((bloc.match(/FileAccess\]::(\w+)/g) || []).join(), 'FileAccess]::Read');
  (bloc.match(/(Delete|Move|Create|WriteAll\w*|Copy)\([^)]*/g) || []).forEach((x) => assert.ok(!/\$de\b|s\.dossier/.test(x), x));
  assert.doesNotMatch(bloc, /Remove-Item|Move-Item|Set-Content|Set-Acl/);
});
