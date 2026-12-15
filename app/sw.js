// SPDX-License-Identifier: EUPL-1.2
/*
 * Mise en cache de l'outil sur un poste (option « Garder l'outil disponible hors réseau sur ce poste »,
 * Administration → Sauvegardes et exports), demande du porteur. Enregistré seulement sur les postes choisis, quand l'outil
 * est servi en HTTPS (intranet ou page GitHub). Ne met en cache que les fichiers de l'application (pages, scripts,
 * styles, images), jamais les données, qui restent dans le dossier choisi.
 * - Installation : chaque fichier listé dans EMPREINTES-SHA256.txt est téléchargé puis contrôlé par son empreinte
 *   SHA-256 ; au moindre écart, l'installation échoue et rien n'est gardé.
 * - Utilisation (0.116.0, demande du porteur du 15 décembre 2026, ouverture plus rapide) : cache d'abord. Les fichiers
 *   de la version installée, déjà contrôlés par leurs empreintes, sont servis sans attendre le réseau. Seule la page
 *   (index.html) est demandée au réseau, pour garder l'adaptation du script de mise à jour : elle est servie si elle
 *   appartient à la version en cache (même empreinte, adaptation retirée), sinon la page en cache l'est, pour que page
 *   et scripts restent de la même version. Une nouvelle version publiée change ce script (version.js importé) : le
 *   navigateur l'installe en arrière-plan et elle sert à l'ouverture suivante. Réseau pour un fichier absent du cache,
 *   jamais mis en cache sans contrôle de son empreinte.
 * Les requêtes vers d'autres sites ne sont jamais traitées (et la page n'en fait aucune).
 */
'use strict';
// La version de l'outil est importée : à chaque nouvelle version publiée, le navigateur réinstalle ce script
// et recharge le cache (fichiers de nouveau contrôlés par leurs empreintes).
importScripts('js/version.js', 'js/canal.js');
// Cache propre à chaque version (stable, bêta, développement : même site, chemins différents)
var CACHE = 'sic-outil' + (self.SIC.suffixeCanal || '');
var DELAI_RESEAU = 4000;
// Page : réseau attendu au plus 1,5 s quand la page en cache peut la remplacer (0.116.0)
var DELAI_PAGE = 1500;

function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').toUpperCase(); }

/**
 * index.html adapté sur place par le script de mise à jour (adresse de l'agenda de la messagerie, dossier des données
 * fixé ; 26 novembre 2026) : contrôlé une fois l'adaptation retirée, comme le font les scripts du kit.
 */
function sansAdaptation(octets) {
  var t = new TextDecoder().decode(octets);
  return new TextEncoder().encode(t.replace(/connect-src\s+[^;"]*/, "connect-src 'none'").replace(/<meta name="tessera-donnees" content="[^"]*">/, '<meta name="tessera-donnees" content="">')).buffer;
}

async function precharger() {
  var rep = await fetch('EMPREINTES-SHA256.txt', { cache: 'no-store' });
  if (!rep.ok) throw new Error('Empreintes inaccessibles');
  var lignes = (await rep.text()).split(/\r?\n/).filter(function (l) { return /^[0-9A-F]{64}\s+app\//.test(l); });
  var cache = await caches.open(CACHE + '-nouveau');
  for (var i = 0; i < lignes.length; i++) {
    var m = /^([0-9A-F]{64})\s+app\/(.+)$/.exec(lignes[i]);
    if (m[2] === 'sw.js') continue;
    var r = await fetch(m[2], { cache: 'no-store' });
    if (!r.ok) throw new Error('Fichier inaccessible : ' + m[2]);
    var octets = await r.clone().arrayBuffer();
    if (m[2] === 'index.html') octets = sansAdaptation(octets);
    if (hex(await crypto.subtle.digest('SHA-256', octets)) !== m[1]) throw new Error('Empreinte différente : ' + m[2]);
    await cache.put(new Request(m[2]), r);
  }
  await cache.put(new Request('EMPREINTES-SHA256.txt'), new Response(lignes.join('\n')));
  // La page d'accueil du dossier (« ./ ») sert index.html
  var index = await cache.match('index.html');
  if (index) await cache.put(new Request('./'), index.clone());
  await caches.delete(CACHE);
  var neuf = await caches.open(CACHE), cles = await cache.keys();
  for (var j = 0; j < cles.length; j++) await neuf.put(cles[j], await cache.match(cles[j]));
  await caches.delete(CACHE + '-nouveau');
}

self.addEventListener('install', function (ev) { ev.waitUntil(precharger().then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (ev) { ev.waitUntil(self.clients.claim()); });

function avecDelai(promesse, ms) {
  return new Promise(function (ok, ko) {
    var t = setTimeout(function () { ko(new Error('délai')); }, ms);
    promesse.then(function (r) { clearTimeout(t); ok(r); }, function (e) { clearTimeout(t); ko(e); });
  });
}

/** Empreinte de la page en cache (version installée), relue dans EMPREINTES-SHA256.txt du cache. */
async function empreintePage() {
  var e = await caches.match('EMPREINTES-SHA256.txt', { cacheName: CACHE });
  if (!e) return null;
  var m = /^([0-9A-F]{64})\s+app\/index\.html$/m.exec(await e.text());
  return m ? m[1] : null;
}

/** Page : réseau (adaptation à jour) si elle est de la version en cache, sinon page en cache ; cache si pas de réseau. */
async function page(req) {
  var enCache = (await caches.match(req, { cacheName: CACHE })) || (await caches.match('index.html', { cacheName: CACHE }));
  try {
    var r = await avecDelai(fetch(req, { cache: 'no-cache' }), enCache ? DELAI_PAGE : DELAI_RESEAU);
    if (!enCache || !r.ok) return r.ok || !enCache ? r : enCache;
    var attendue = await empreintePage();
    var recue = hex(await crypto.subtle.digest('SHA-256', sansAdaptation(await r.clone().arrayBuffer())));
    return attendue && recue === attendue ? r : enCache;
  } catch (e) {
    if (enCache) return enCache;
    throw e;
  }
}

self.addEventListener('fetch', function (ev) {
  var req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf(new URL('./', self.registration.scope).pathname) !== 0) return;
  ev.respondWith((async function () {
    if (req.mode === 'navigate') return page(req);
    // Fichier de l'application : version installée, contrôlée par son empreinte (cache d'abord)
    if (!url.search) { var enCache = await caches.match(req, { cacheName: CACHE }); if (enCache) return enCache; }
    try {
      return await avecDelai(fetch(req, { cache: 'no-cache' }), DELAI_RESEAU);
    } catch (e) {
      var secours = await caches.match(req, { ignoreSearch: true, cacheName: CACHE });
      if (secours) return secours;
      throw e;
    }
  })());
});
