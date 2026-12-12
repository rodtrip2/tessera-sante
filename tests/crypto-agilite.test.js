// SPDX-License-Identifier: EUPL-1.2
// Crypto-agilité (lot PQ-2, 0.97.0) : chaque objet dit son algorithme ; l'existant reste lisible ; l'inconnu est refusé.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app/js/crypto.js');

test('Enveloppe : algorithme inscrit, ancienne enveloppe sans algorithme lue, algorithme inconnu ou changé refusé', async () => {
  const agent = await C.nouvellePaire();
  const secret = C.aleatoire(32);
  const env = await C.envelopper(secret, agent.publicKey, 'isocont:2:u1');
  assert.equal(env.alg, 'ecdh-p256');
  assert.deepEqual(await C.ouvrirEnveloppe(env, agent.privateKey, 'isocont:2:u1'), secret);
  const ancienne = Object.assign({}, env); delete ancienne.alg;   // format d'avant 0.97.0
  assert.deepEqual(await C.ouvrirEnveloppe(ancienne, agent.privateKey, 'isocont:2:u1'), secret);
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { alg: 'ml-kem-1024+ecdh-p384' }), agent.privateKey, 'isocont:2:u1'), /version plus récente/);
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { alg: 'rien' }), agent.privateKey, 'isocont:2:u1'), /inconnu/);
});

test('Emballages : méthode de dérivation inscrite, anciens emballages lus, dérivation inconnue ou d\'un autre usage refusée', async () => {
  const k = await C.nouvelleCleDonnees();
  const emb = await C.emballerMotDePasse(k, 'un mot de passe solide', 1000);
  assert.equal(emb.kdf, 'pbkdf2-sha256');
  const ancien = Object.assign({}, emb); delete ancien.kdf;
  await C.deballerMotDePasse(ancien, 'un mot de passe solide');
  await assert.rejects(C.deballerMotDePasse(Object.assign({}, emb, { kdf: 'argon2id' }), 'un mot de passe solide'), /inconnu/);
  await assert.rejects(C.deballerMotDePasse(Object.assign({}, emb, { kdf: 'hkdf-sha256' }), 'un mot de passe solide'), /inattendu/);
  const code = C.nouveauCodeSecours();
  const sec = await C.emballerCodeSecours(k, code);
  assert.equal(sec.kdf, 'pbkdf2-sha256');
  await C.deballerCodeSecours(sec, code);
  await assert.rejects(C.deballerCodeSecours(Object.assign({}, sec, { kdf: 'scrypt' }), code), /inconnu/);
});

test('Parties publiques et signatures : sans préfixe = algorithme par défaut ; préfixe connu accepté ; inconnu refusé', async () => {
  const p = await C.nouvellePaireSignature();
  const sig = await C.signer(p.prive8, 'texte');
  assert.ok(!sig.includes(':') && !p.publique.includes(':'), 'algorithmes par défaut écrits sans préfixe (état attesté inchangé)');
  assert.equal(await C.verifierSignature(p.publique, 'texte', sig), true);
  assert.equal(await C.verifierSignature('p256:' + p.publique, 'texte', 'ecdsa-p256-sha256:' + sig), true);
  assert.equal(await C.verifierSignature('ml-dsa-87:' + p.publique, 'texte', sig), false);
  assert.equal(await C.verifierSignature(p.publique, 'texte', 'ml-dsa-87:' + sig), false);
  assert.equal(await C.verifierSignatureRapide(p.publique, 'texte', 'slh-dsa:' + sig), false);
  const e = await C.nouvellePaire(), pub = await C.exporterPublique(e.publicKey);
  await C.importerPublique('p256:' + pub);
  await assert.rejects(C.importerPublique('x25519:' + pub), /inconnu/);
});

test('Ancre : inchangée pour l\'algorithme par défaut, différente si un autre algorithme est déclaré', async () => {
  const p = await C.nouvellePaireSignature();
  assert.equal(await C.ancreDe(p.publique), C.hex(await C.sha256(C.deb64(p.publique))));
  assert.equal(await C.ancreDe('p256:' + p.publique), await C.ancreDe(p.publique));
  await assert.rejects(C.ancreDe('inconnu:' + p.publique), /inconnu/);
});

test('Registre : un algorithme inconnu n\'est jamais remplacé par celui par défaut', () => {
  assert.equal(C.algorithme('enveloppe'), C.ALGOS.enveloppe.defaut);
  assert.equal(C.algorithme('signature', null), 'ecdsa-p256-sha256');
  assert.throws(() => C.algorithme('enveloppe', 'ecdh-p521'), /inconnu/);
  assert.throws(() => C.algorithme('famille-absente'), /Famille/);
  assert.deepEqual(C.decouper('courbe', 'AAAA'), { alg: 'p256', b64: 'AAAA' });
});
