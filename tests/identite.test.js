// SPDX-License-Identifier: EUPL-1.2
// Identité des patients (lot ANS-4 de l'audit, 0.102.0). Données entièrement fictives : npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ID = require('../app/js/identite.js');
const P = require('../app/js/module-patients.js');
const IP = require('../app/js/import-patients.js');

let n = 0;
const evt = (type, data) => ({ id: 'e' + String(++n).padStart(5, '0'), at: new Date(Date.UTC(2026, 11, 1) + n * 1000).toISOString(), by: 'u1', type, data });

test('Réglages : affichage habituel et création libre par défaut, valeurs inconnues écartées', () => {
  assert.deepEqual(ID.options({}), { affichageRniv: false, creation: 'libre' });
  assert.deepEqual(ID.options({ identitePatients: { affichageRniv: 'oui', creation: 'nimporte' } }), { affichageRniv: false, creation: 'libre' });
  assert.deepEqual(ID.normaliser({ affichageRniv: true, creation: 'ipp' }), { affichageRniv: true, creation: 'ipp' });
  assert.deepEqual(ID.normaliser({ affichageRniv: false, creation: 'libre' }), {});
  assert.match(ID.resume({ creation: 'import' }), /import de la liste du dpi/i);
});

test('Libellé : habituel par défaut, RNIV sur réglage (nom de naissance, date, sexe, puis noms utilisés)', () => {
  const f = { nom: 'MARTIN (fictif)', nomNaissance: 'DURAND (fictif)', prenom: 'Alice', prenomUtilise: 'Lily', naissance: '1980-04-03', sexe: 'F' };
  assert.equal(ID.libelle(f, {}), 'MARTIN (fictif) Alice');
  const cfg = { identitePatients: { affichageRniv: true } };
  assert.equal(ID.libelle(f, { config: cfg }), 'DURAND (FICTIF) Alice, né(e) le 03/04/1980, féminin — utilisé : MARTIN (FICTIF) Lily');
  assert.equal(ID.libelle(f, { config: cfg, court: true }), 'DURAND (FICTIF) Alice — utilisé : MARTIN (FICTIF) Lily');
  // Sans nom de naissance : le nom tient lieu de nom de naissance ; prénom utilisé identique : non répété
  assert.equal(ID.libelle({ nom: 'LEROY (fictif)', prenom: 'Jean', prenomUtilise: 'jean' }, { rniv: true }), 'LEROY (FICTIF) Jean');
});

test('Statut lu dans un export du DPI', () => {
  assert.equal(ID.lireStatut('Identité qualifiée'), 'qualifiee');
  assert.equal(ID.lireStatut('VALI'), 'validee');
  assert.equal(ID.lireStatut('Provisoire'), 'provisoire');
  assert.equal(ID.lireStatut('récupérée'), 'recuperee');
  assert.equal(ID.lireStatut(''), '');
  assert.equal(ID.lireStatut('SDT'), null);
});

test('Création d’une fiche selon le réglage (libre, IPP obligatoire, import seulement)', () => {
  assert.doesNotThrow(() => ID.controlerCreation({ nom: 'X' }, {}));
  assert.throws(() => ID.controlerCreation({ nom: 'X' }, { identitePatients: { creation: 'ipp' } }), /IPP/);
  assert.doesNotThrow(() => ID.controlerCreation({ nom: 'X', ipp: '900' }, { identitePatients: { creation: 'ipp' } }));
  assert.throws(() => ID.controlerCreation({ nom: 'X', ipp: '900' }, { identitePatients: { creation: 'import' } }), /import/);
  assert.doesNotThrow(() => ID.controlerCreation({ nom: 'X', origine: 'import-dpi' }, { identitePatients: { creation: 'import' } }));
  assert.equal(ID.creationLibre({ identitePatients: { creation: 'import' } }), false);
});

test('Module Patients : création contrôlée à l’écriture, fiches existantes modifiables, statut inconnu refusé', () => {
  const etat = P.reduire([evt('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)', prenom: 'Camille' })]);
  const ctx = { config: { identitePatients: { creation: 'ipp' } }, etat };
  assert.throws(() => P.controler('PATIENT', { patientId: 'P2', nom: 'BRAVO (fictif)' }, ctx), /IPP/);
  assert.doesNotThrow(() => P.controler('PATIENT', { patientId: 'P1', prenomUtilise: 'Cam' }, ctx));
  assert.throws(() => P.controler('PATIENT', { patientId: 'P1', statutIdentite: 'certaine' }, ctx), /Statut/);
  assert.doesNotThrow(() => P.controler('PATIENT', { patientId: 'P2', nom: 'BRAVO (fictif)' }, { config: {}, etat }));
});

test('Module Patients : champs d’identité gardés, statut daté, complétés à la fusion', () => {
  const st = P.reduire([
    evt('PATIENT', { patientId: 'P1', nom: 'ALPHA (fictif)', prenom: 'Camille', statutIdentite: 'provisoire' }),
    evt('PATIENT', { patientId: 'P1', statutIdentite: 'validee', identiteDouteuse: true }),
    evt('PATIENT', { patientId: 'P2', nom: 'ALPHA (fictif)', prenom: 'Camille', prenomUtilise: 'Cam', lieuNaissance: 'Angers (fictif)' }),
    evt('FUSION', { garde: 'P1', absorbe: 'P2', motif: 'doublon (fictif)' })
  ]);
  const f = st.fiches.P1;
  assert.equal(f.statutIdentite, 'validee');
  assert.equal(f.identiteDouteuse, true);
  assert.equal(f.historique.statutIdentite.length, 2);
  assert.equal(f.prenomUtilise, 'Cam');
  assert.equal(f.lieuNaissance, 'Angers (fictif)');
  const champs = P.contrat.fournitures[0].champs;
  ['prenomUtilise', 'lieuNaissance', 'statutIdentite', 'identiteDouteuse', 'identiteFictive'].forEach((k) => assert.ok(champs.includes(k), k));
});

test('Doublons possibles : mêmes traits stricts, IPP différents ou manquant ; sexe et lieu départagent s’ils sont connus', () => {
  const a = { id: 'A', ipp: '900101', nomNaissance: 'DURAND (fictif)', nom: 'MARTIN (fictif)', prenom: 'Alice Marie', naissance: '1980-04-03', sexe: 'F' };
  const b = { id: 'B', ipp: '900202', nom: 'Durand (fictif)', prenom: 'Alice', naissance: '1980-04-03', sexe: 'F' };
  const c = { id: 'C', ipp: '', nom: 'DURAND (fictif)', prenom: 'Alice', naissance: '1980-04-03' };
  const d = { id: 'D', ipp: '900101', nom: 'DURAND (fictif)', prenom: 'Alice', naissance: '1980-04-03' };
  const e = { id: 'E', nom: 'DURAND (fictif)', prenom: 'Alice', naissance: '1980-04-03', sexe: 'M' };
  const r = ID.doublonsTraits([a, b, c, d, e]).map((x) => x.a.id + x.b.id + ':' + (/manquant/.test(x.raison) ? 'manquant' : 'differents')).sort();
  assert.deepEqual(r, ['AB:differents', 'AC:manquant', 'BC:manquant', 'BD:differents', 'CD:manquant', 'CE:manquant', 'DE:manquant']);
});

test('Homonymes parmi les patients présents : même nom ou une lettre d’écart', () => {
  assert.equal(ID.distance('martin', 'martins', 1), 1);
  assert.equal(ID.distance('martin', 'morton', 1), 2);
  const h = ID.homonymes([
    { id: 'P1', nom: 'BRAVO (fictif)' },
    { id: 'P2', nom: 'CHARLIE (fictif)', nomNaissance: 'BRAVO (fictif)' },
    { id: 'P3', nom: 'MARTIN (fictif)' },
    { id: 'P4', nom: 'MARTINS (fictif)' },
    { id: 'P5', nom: 'ROY (fictif)' },
    { id: 'P6', nom: 'ROI (fictif)' }      // noms courts (moins de 5 lettres) : une lettre d'écart ne suffit pas
  ]);
  assert.deepEqual(h, { P1: ['P2'], P2: ['P1'], P3: ['P4'], P4: ['P3'] });
});

test('Import du DPI : prénom utilisé, lieu de naissance et statut de l’identité proposés et repris', () => {
  const lignes = IP.lireCSV(['IPP;Nom;Prénom;Prénom utilisé;Lieu de naissance;Statut de l\'identité;Né le',
    '900301;DURAND (fictif);alice;lily;Angers (fictif);Identité qualifiée;03/04/1980',
    '900302;LEROY (fictif);jean;;;inconnu;12/12/1975'].join('\r\n'));
  const m = IP.appliquerModele(lignes, null);
  assert.equal(m.colonnes.prenomUtilise, 'Prénom utilisé');
  assert.equal(m.colonnes.lieuNaissance, 'Lieu de naissance');
  assert.equal(m.colonnes.statutIdentite, 'Statut de l\'identité');
  const a = IP.analyser(lignes, m, {}, { service: 'U1' });
  assert.equal(a.lignes[0].valeurs.prenomUtilise, 'Lily');
  assert.equal(a.lignes[0].valeurs.statutIdentite, 'qualifiee');
  assert.ok(a.lignes[1].erreurs.some((x) => /statut/.test(x)));
  const s = IP.saisies(a, {}, { at: '2026-12-01T10:00:00.000Z' });
  const p = s.evenements.filter((x) => x.type === 'PATIENT')[0].data;
  assert.equal(p.lieuNaissance, 'Angers (fictif)');
  assert.equal(p.statutIdentite, 'qualifiee');
});
