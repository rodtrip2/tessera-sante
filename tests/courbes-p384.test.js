// SPDX-License-Identifier: EUPL-1.2
// Courbe P-384 et ECDSA SHA-384 (lot PQ-3, première partie, 0.107.0) : briques indépendantes de la courbe ;
// tout ce qui est en P-256 reste écrit et calculé comme avant ; deux courbes ne se mélangent jamais.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app/js/crypto.js');

test('Algorithmes P-384 connus ; inconnus toujours refusés', () => {
  assert.equal(C.algorithme('courbe', 'p384'), 'p384');
  assert.equal(C.algorithme('signature', 'ecdsa-p384-sha384'), 'ecdsa-p384-sha384');
  assert.equal(C.algorithme('enveloppe', 'ecdh-p384'), 'ecdh-p384');
  assert.equal(C.algorithme('enveloppe', 'ecdh-p384+ml-kem-1024'), 'ecdh-p384+ml-kem-1024');
  assert.throws(() => C.algorithme('courbe', 'p521'), /inconnu/);
  assert.equal(C.ALGOS.courbe.defaut, 'p256', 'P-256 reste la courbe par défaut');
  assert.ok(C.estHybride('ecdh-p256+ml-kem-1024') && C.estHybride('ecdh-p384+ml-kem-1024'));
  assert.ok(!C.estHybride('ecdh-p256') && !C.estHybride('ecdh-p384') && !C.estHybride(undefined));
});

test('Paire ECDH P-384 : partie publique préfixée, courbe reconnue sur la publique et sur la privée', async () => {
  const p = await C.nouvellePaire('p384');
  const pub = await C.exporterPublique(p.publicKey);
  assert.match(pub, /^p384:/);
  assert.equal(C.courbePublique(pub), 'p384');
  const prive8 = await C.exporterPrivee(p.privateKey);
  assert.equal(C.courbePrivee(prive8).id, 'p384');
  assert.equal(await C.publiqueDePrivee(prive8), pub);
  const reimp = await C.importerPrivee(prive8);
  assert.equal(reimp.algorithm.namedCurve, 'P-384');
  // P-256 inchangé : pas de préfixe
  const q = await C.nouvellePaire();
  const pubq = await C.exporterPublique(q.publicKey);
  assert.ok(!pubq.includes(':'));
  assert.equal(C.courbePublique(pubq), 'p256');
  assert.equal(C.courbePrivee(await C.exporterPrivee(q.privateKey)).id, 'p256');
  // longueur contrôlée : une partie P-256 présentée comme P-384 est refusée
  await assert.rejects(C.importerPublique('p384:' + pubq), /invalide/);
});

test('Enveloppe P-384 : algorithme inscrit, ouverte par la bonne clé, contexte et algorithme liés', async () => {
  const agent = await C.nouvellePaire('p384');
  const secret = C.aleatoire(32);
  const env = await C.envelopper(secret, agent.publicKey, 'isocont:2:u1');
  assert.equal(env.alg, 'ecdh-p384');
  assert.match(env.eph, /^p384:/);
  assert.deepEqual(await C.ouvrirEnveloppe(env, agent.privateKey, 'isocont:2:u1'), secret);
  await assert.rejects(C.ouvrirEnveloppe(env, agent.privateKey, 'isocont:2:u2'));
  // sans algorithme, l'enveloppe serait lue en P-256 : refusée (courbes différentes)
  const sansAlg = Object.assign({}, env); delete sansAlg.alg;
  await assert.rejects(C.ouvrirEnveloppe(sansAlg, agent.privateKey, 'isocont:2:u1'), /courbes différentes/);
  // une clé P-256 ne peut pas ouvrir une enveloppe P-384
  const autre = await C.nouvellePaire();
  await assert.rejects(C.ouvrirEnveloppe(env, autre.privateKey, 'isocont:2:u1'), /courbes différentes/);
});

test('Enveloppe P-256 : format, dérivation et lecture inchangés', async () => {
  const agent = await C.nouvellePaire();
  const secret = C.aleatoire(32);
  const env = await C.envelopper(secret, agent.publicKey, 'patients:1:u9');
  assert.equal(env.alg, 'ecdh-p256');
  assert.ok(!env.eph.includes(':'));
  assert.deepEqual(await C.ouvrirEnveloppe(env, agent.privateKey, 'patients:1:u9'), secret);
  // une enveloppe P-256 étiquetée P-384 est refusée (aucune lecture avec une autre dérivation)
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { alg: 'ecdh-p384' }), agent.privateKey, 'patients:1:u9'), /courbes différentes/);
});

test('Enveloppe hybride P-384 + ML-KEM-1024 : ouverte, liée à son algorithme', async () => {
  const agent = await C.nouvellePaire('p384');
  const kem = C.paireKEM(C.nouvelleGraineKEM());
  const secret = C.aleatoire(32);
  const env = await C.envelopperHybride(secret, agent.publicKey, kem.publique, 'messagerie:1:g');
  assert.equal(env.alg, 'ecdh-p384+ml-kem-1024');
  assert.match(env.eph, /^p384:/);
  assert.deepEqual(await C.ouvrirEnveloppe(env, agent.privateKey, 'messagerie:1:g', kem), secret);
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { alg: 'ecdh-p256+ml-kem-1024' }), agent.privateKey, 'messagerie:1:g', kem), /courbes différentes/);
  // hybride P-256 inchangé
  const a2 = await C.nouvellePaire();
  const env2 = await C.envelopperHybride(secret, a2.publicKey, kem.publique, 'messagerie:1:g');
  assert.equal(env2.alg, C.HYBRIDE);
  assert.ok(!env2.eph.includes(':'));
  assert.deepEqual(await C.ouvrirEnveloppe(env2, a2.privateKey, 'messagerie:1:g', kem), secret);
});

test('Signature ECDSA P-384 SHA-384 : préfixée, vérifiée, jamais confondue avec P-256', async () => {
  const p = await C.nouvellePaireSignature('p384');
  assert.match(p.publique, /^p384:/);
  assert.equal(C.courbePrivee(p.prive8).id, 'p384');
  const sig = await C.signer(p.prive8, 'état attesté');
  assert.match(sig, /^ecdsa-p384-sha384:/);
  assert.equal(C.deb64(sig.split(':')[1]).length, 96);
  assert.equal(await C.verifierSignature(p.publique, 'état attesté', sig), true);
  assert.equal(await C.verifierSignatureRapide(p.publique, 'état attesté', sig), true);
  assert.equal(await C.verifierSignature(p.publique, 'autre texte', sig), false);
  // signature P-384 sans préfixe (lue comme P-256) : refusée
  assert.equal(await C.verifierSignature(p.publique, 'état attesté', sig.split(':')[1]), false);
  // P-256 inchangé : sans préfixe ; une signature P-256 présentée à une clé P-384 est refusée
  const q = await C.nouvellePaireSignature();
  const sq = await C.signer(q.prive8, 'état attesté');
  assert.ok(!sq.includes(':') && !q.publique.includes(':'));
  assert.equal(await C.verifierSignature(q.publique, 'état attesté', sq), true);
  assert.equal(await C.verifierSignature(p.publique, 'état attesté', sq), false);
  assert.equal(await C.verifierSignature(q.publique, 'état attesté', sig), false);
  assert.equal(await C.publiqueDePrivee(p.prive8, 'ECDSA'), p.publique);
});

test('Secret partagé : 48 octets en P-384, identique des deux côtés ; courbes différentes refusées', async () => {
  const a = await C.nouvellePaire('p384'), b = await C.nouvellePaire('p384');
  const a8 = await C.exporterPrivee(a.privateKey), b8 = await C.exporterPrivee(b.privateKey);
  const s1 = await C.secretPartage(a8, await C.exporterPublique(b.publicKey));
  const s2 = await C.secretPartage(b8, await C.exporterPublique(a.publicKey));
  assert.equal(s1.length, 48);
  assert.deepEqual(s1, s2);
  const c = await C.nouvellePaire();
  await assert.rejects(C.secretPartage(a8, await C.exporterPublique(c.publicKey)), /courbes différentes/);
  const c8 = await C.exporterPrivee(c.privateKey);
  assert.equal((await C.secretPartage(c8, await C.exporterPublique((await C.nouvellePaire()).publicKey))).length, 32);
});

test('Paires tirées d\'un secret : P-256 inchangée, P-384 stable et distincte', async () => {
  const octets = new Uint8Array(32).fill(7);
  const p256a = await C.paireDepuisOctets(octets, 'messagerie:3');
  const p256b = await C.paireDepuisOctets(octets, 'messagerie:3', 'p256');
  assert.equal(p256a.publique, p256b.publique);
  assert.ok(!p256a.publique.includes(':'));
  const p384a = await C.paireDepuisOctets(octets, 'messagerie:3', 'p384');
  const p384b = await C.paireDepuisOctets(octets, 'messagerie:3', 'p384');
  assert.match(p384a.publique, /^p384:/);
  assert.equal(p384a.publique, p384b.publique, 'même secret, même paire');
  assert.equal(p384a.privee.algorithm.namedCurve, 'P-384');
  // l'enveloppe à la partie publique tirée s'ouvre avec la partie privée recalculée
  const env = await C.envelopper(C.aleatoire(32), await C.importerPublique(p384a.publique), 'ctx');
  assert.equal((await C.ouvrirEnveloppe(env, p384b.privee, 'ctx')).length, 32);
  // signature des saisies
  const s256 = await C.paireSignatureDepuisOctets(octets, 'saisies');
  const s384 = await C.paireSignatureDepuisOctets(octets, 'saisies', 'p384');
  assert.ok(!s256.publique.includes(':'));
  assert.match(s384.publique, /^p384:/);
  assert.equal((await C.paireSignatureDepuisOctets(octets, 'saisies', 'p384')).publique, s384.publique);
  const sig = await C.signer(s384.prive8, 'saisie');
  assert.equal(await C.verifierSignature(s384.publique, 'saisie', sig), true);
});

test('Valeurs P-256 de référence inchangées (paire tirée d\'octets fixés)', async () => {
  // Empreinte calculée avant le lot PQ-3 : toute modification de la dérivation P-256 la casserait.
  const octets = new Uint8Array(32).map((_, i) => i);
  const p = await C.paireDepuisOctets(octets, 'reference:1');
  const s = await C.paireSignatureDepuisOctets(octets, 'reference');
  assert.equal(await C.empreinte(p.publique + '|' + s.publique), REFERENCE);
});
const REFERENCE = '61422c289bc59c72b499e85456f78db69923ac0a7a8bc324fd50489e6a8089b1';
