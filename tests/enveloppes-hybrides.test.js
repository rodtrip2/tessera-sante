// SPDX-License-Identifier: EUPL-1.2
// Enveloppes hybrides ECDH P-256 + ML-KEM-1024 (lot PQ-4, 0.98.0) et fichier tiers ML-KEM.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const nodeCrypto = require('node:crypto');
const C = require('../app/js/crypto.js');

// Empreinte du fichier tiers, à changer seulement avec scripts/bibliotheque-pq.sh après relecture de la nouvelle version
const EMPREINTE_BIBLIOTHEQUE = 'c83cf18015120193c68a29f58de7d4d987176dd78bf23e2f5c02ab0dab13a0a694a4f9e631a7e4814e13e67960bd7d43';
const FICHIER = path.join(__dirname, '..', 'app', 'vendor', 'noble-ml-kem-1024.js');

test('Fichier tiers ML-KEM : empreinte SHA-384 attendue (version figée, aucune modification)', () => {
  const emp = nodeCrypto.createHash('sha384').update(fs.readFileSync(FICHIER)).digest('hex');
  assert.equal(emp, EMPREINTE_BIBLIOTHEQUE, 'app/vendor/noble-ml-kem-1024.js a changé : le reproduire avec scripts/bibliotheque-pq.sh');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'app', 'vendor', 'LICENSE-noble-post-quantum.txt')), 'licence MIT jointe');
});

test('Fichier tiers ML-KEM : aucun appel réseau ni évaluation de code', () => {
  const src = fs.readFileSync(FICHIER, 'utf8');
  for (const motif of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'eval(', 'new Function', 'sendBeacon']) {
    assert.ok(!src.includes(motif), 'motif interdit : ' + motif);
  }
});

test('ML-KEM-1024 : tailles de FIPS 203, paire déterministe par graine, secret partagé retrouvé', () => {
  const g = C.nouvelleGraineKEM();
  const a = C.paireKEM(g), b = C.paireKEM(g.slice());
  assert.equal(C.deb64(a.publique).length, 1568);
  assert.equal(a.prive.length, 3168);
  assert.equal(a.publique, b.publique);
  assert.notEqual(C.paireKEM(C.nouvelleGraineKEM()).publique, a.publique);
  assert.throws(() => C.paireKEM(new Uint8Array(32)), /Graine/);
});

test('Graine tirée d\'un secret : même secret et même contexte → même paire ; autre contexte → autre paire', async () => {
  const o = C.aleatoire(32);
  const g1 = await C.graineKEMDepuisOctets(o, 'messagerie:groupe:3'), g2 = await C.graineKEMDepuisOctets(o, 'messagerie:groupe:3');
  assert.equal(g1.length, 64);
  assert.deepEqual(g1, g2);
  assert.notDeepEqual(await C.graineKEMDepuisOctets(o, 'messagerie:groupe:4'), g1);
});

async function destinataire() {
  const e = await C.nouvellePaire();
  return { ecdh: e, kem: C.paireKEM(C.nouvelleGraineKEM()) };
}

test('Enveloppe hybride : ouverte par le destinataire, algorithme inscrit, refusée sans clé ML-KEM ou avec une autre', async () => {
  const d = await destinataire(), secret = C.aleatoire(32);
  const env = await C.envelopperHybride(secret, d.ecdh.publicKey, d.kem.publique, 'isocont:2:u1');
  assert.equal(env.alg, 'ecdh-p256+ml-kem-1024');
  assert.equal(C.deb64(env.kem).length, 1568);
  assert.deepEqual(await C.ouvrirEnveloppe(env, d.ecdh.privateKey, 'isocont:2:u1', d.kem), secret);
  await assert.rejects(C.ouvrirEnveloppe(env, d.ecdh.privateKey, 'isocont:2:u1'), /ML-KEM du destinataire absente/);
  const autre = C.paireKEM(C.nouvelleGraineKEM());
  await assert.rejects(C.ouvrirEnveloppe(env, d.ecdh.privateKey, 'isocont:2:u1', { publique: d.kem.publique, prive: autre.prive }));
  const e2 = await C.nouvellePaire();
  await assert.rejects(C.ouvrirEnveloppe(env, e2.privateKey, 'isocont:2:u1', d.kem), 'la clé ECDH seule ne suffit pas non plus');
});

test('Enveloppe hybride : contexte, texte chiffré ML-KEM, partie éphémère ou algorithme modifiés → refusée', async () => {
  const d = await destinataire(), secret = C.aleatoire(32);
  const env = await C.envelopperHybride(secret, d.ecdh.publicKey, d.kem.publique, 'plateforme:1:u1');
  await assert.rejects(C.ouvrirEnveloppe(env, d.ecdh.privateKey, 'plateforme:1:u2', d.kem));
  const kem = C.deb64(env.kem); kem[10] ^= 1;
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { kem: C.b64(kem) }), d.ecdh.privateKey, 'plateforme:1:u1', d.kem));
  const autreEph = await C.exporterPublique((await C.nouvellePaire()).publicKey);
  await assert.rejects(C.ouvrirEnveloppe(Object.assign({}, env, { eph: autreEph }), d.ecdh.privateKey, 'plateforme:1:u1', d.kem));
  const classique = Object.assign({}, env); delete classique.alg;   // présentée comme une enveloppe ECDH seule
  await assert.rejects(C.ouvrirEnveloppe(classique, d.ecdh.privateKey, 'plateforme:1:u1', d.kem));
});

test('Enveloppes ECDH seules inchangées à côté des hybrides', async () => {
  const d = await destinataire(), secret = C.aleatoire(32);
  const env = await C.envelopper(secret, d.ecdh.publicKey, 'isocont:2:u1');
  assert.equal(env.alg, 'ecdh-p256');
  assert.deepEqual(await C.ouvrirEnveloppe(env, d.ecdh.privateKey, 'isocont:2:u1', d.kem), secret);
});

test('Paquet « ANC2 » : graine ML-KEM gardée avec la partie privée et l\'ancre ; « ANC1 » toujours lu', () => {
  const p8 = C.aleatoire(138), ancre = C.hex(C.aleatoire(32)), g = C.nouvelleGraineKEM();
  const o = C.ouvrirPaquet(C.paquet(p8, ancre, g));
  assert.deepEqual(o.prive8, p8);
  assert.equal(o.ancre, ancre);
  assert.deepEqual(o.kem, g);
  const ancien = C.ouvrirPaquet(C.paquet(p8, ancre));
  assert.deepEqual(ancien.prive8, p8);
  assert.equal(ancien.ancre, ancre);
  assert.equal(ancien.kem, undefined);
  assert.throws(() => C.paquet(p8, null, g), /invalide/);
  assert.throws(() => C.paquet(p8, ancre, new Uint8Array(32)), /invalide/);
});
