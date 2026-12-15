// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — saisies gardées sur le poste (0.119.0, lot E de l'ouverture plus rapide, demande du porteur du 15 décembre
 * 2026). Fonction soumise à avis « memoire-poste » (responsable de la sécurité informatique, délégué à la protection
 * des données), livrée désactivée.
 *
 * À chaque connexion, le poste relit les saisies du partage, les déchiffre et vérifie la signature de chacune : c'est
 * l'essentiel du temps de connexion quand les données s'accumulent. Activée, cette fonction garde dans le navigateur
 * du poste une copie des saisies déjà lues ET dont la signature a été vérifiée, rangée par agent, par journal et par
 * mois, chiffrée par la clé de liste personnelle de l'agent (seul cet agent, connecté, peut la relire ; un autre agent
 * du même poste, ou qui détient la clé d'un module, ne peut ni la lire ni la fabriquer). À la connexion suivante :
 *   - ces saisies ne sont ni relues sur le partage ni revérifiées ;
 *   - une saisie n'est reprise que si la clé qui avait vérifié sa signature est toujours une clé valide de son auteur
 *     (sinon elle est relue et vérifiée normalement) ;
 *   - les saisies nouvelles sont lues sur le partage comme avant.
 * Désactivée (ou avis négatif) : la copie de chaque agent est effacée du poste à sa connexion suivante. La copie n'est
 * jamais une sauvegarde : le partage reste la seule référence.
 *
 * Logique sans interface, testable sous Node (stockage injecté) ; dans le navigateur, base IndexedDB
 * « tessera-memoire » (suffixe du canal : version bêta ou de développement à part).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).memoirePoste = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var FONCTION = 'memoire-poste';

  /** Stockage IndexedDB du navigateur : { lire(prefixe) → [{ cle, valeur }], ecrire(cle, valeur), supprimer(prefixe) }. */
  function stockageNavigateur(suffixe) {
    var base = null;
    function ouvrir() {
      if (!base) base = new Promise(function (ok, ko) {
        var r = indexedDB.open('tessera-memoire' + (suffixe || ''), 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('mois'); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { ko(r.error); };
      });
      return base;
    }
    function plage(prefixe) { return IDBKeyRange.bound(prefixe, prefixe + '￿'); }
    return {
      lire: async function (prefixe) {
        var db = await ouvrir();
        return new Promise(function (ok, ko) {
          var res = [], r = db.transaction('mois').objectStore('mois').openCursor(plage(prefixe));
          r.onsuccess = function () { var c = r.result; if (!c) return ok(res); res.push({ cle: c.key, valeur: c.value }); c.continue(); };
          r.onerror = function () { ko(r.error); };
        });
      },
      ecrire: async function (cle, valeur) {
        var db = await ouvrir();
        return new Promise(function (ok, ko) { var t = db.transaction('mois', 'readwrite'); t.objectStore('mois').put(valeur, cle); t.oncomplete = function () { ok(); }; t.onerror = function () { ko(t.error); }; });
      },
      supprimer: async function (prefixe) {
        var db = await ouvrir();
        return new Promise(function (ok, ko) { var t = db.transaction('mois', 'readwrite'); t.objectStore('mois').delete(plage(prefixe)); t.oncomplete = function () { ok(); }; t.onerror = function () { ko(t.error); }; });
      }
    };
  }

  /** Préfixe des entrées d'un agent pour un dossier (identifié par la date de création de son coffre). */
  function prefixeAgent(dossierId, agentId) { return 'v1|' + dossierId + '|' + agentId + '|'; }
  function prefixeJournal(dossierId, agentId, journal) { return prefixeAgent(dossierId, agentId) + journal + '|'; }
  function aad(agentId, journal, mois) { return 'memoire-poste:' + agentId + ':' + journal + ':' + mois; }
  /** Signature d'un mois : identifiants triés (une saisie ajoutée, effacée ou écartée change la signature). */
  function signatureMois(entrees) { return entrees.map(function (x) { return x.e.id; }).sort().join(','); }

  /**
   * Une saisie gardée est-elle reprise sans revérification ? Seulement si la clé qui avait vérifié sa signature est
   * toujours une clé valide de son signataire (contexte de vérification actuel), et si une saisie écrite au nom d'un
   * autre l'a été par un administrateur.
   */
  function reprise(entree, ctx) {
    var e = entree && entree.e;
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !e.sig || typeof entree.k !== 'string') return false;
    var sg = e.sg || e.by;
    if (e.sg && e.sg !== e.by && (ctx.admins || []).indexOf(e.sg) < 0) return false;
    var k = ctx.cles && ctx.cles[sg];
    return !!(k && Array.isArray(k.cles) && k.cles.indexOf(entree.k) >= 0);
  }

  /**
   * Saisies gardées d'un journal, déchiffrées et reprises selon le contexte de vérification : { evenements, cles
   * (id → clé qui avait vérifié), mois (mois → signature), ecartees (nombre) }. Une entrée illisible (autre clé,
   * contenu altéré) est ignorée : ses saisies sont relues sur le partage.
   */
  async function charger(o) {
    var res = { evenements: [], cles: {}, mois: {}, ecartees: 0 };
    var entrees = await o.stockage.lire(prefixeJournal(o.dossierId, o.agentId, o.journal));
    for (var i = 0; i < entrees.length; i++) {
      var mois = entrees[i].cle.slice(entrees[i].cle.lastIndexOf('|') + 1), contenu;
      try { contenu = await o.C.dechiffrerJSON(o.cle, entrees[i].valeur, aad(o.agentId, o.journal, mois)); } catch (e) { continue; }
      if (!contenu || contenu.mois !== mois || !Array.isArray(contenu.saisies)) continue;
      var gardees = contenu.saisies.filter(function (x) { if (reprise(x, o.ctx) && x.e.at && x.e.at.slice(0, 7) === mois) return true; res.ecartees++; return false; });
      gardees.forEach(function (x) { res.evenements.push(x.e); res.cles[x.e.id] = x.k; });
      res.mois[mois] = signatureMois(gardees);
    }
    return res;
  }

  /**
   * Écrit les mois changés d'un journal : saisies en mémoire dont la signature a été vérifiée (`cles` : id → clé).
   * `deja` : signatures des mois tels qu'ils sont sur le poste (mises à jour). Rend le nombre de mois écrits.
   */
  async function enregistrer(o) {
    var parMois = {};
    o.evenements.forEach(function (e) {
      var k = o.cles[e.id];
      if (!k || !e.at) return;
      (parMois[e.at.slice(0, 7)] = parMois[e.at.slice(0, 7)] || []).push({ e: e, k: k });
    });
    var n = 0, deja = o.deja || {};
    for (var mois in parMois) {
      var sig = signatureMois(parMois[mois]);
      if (deja[mois] === sig) continue;
      var octets = await o.C.chiffrerJSON(o.cle, { mois: mois, saisies: parMois[mois] }, aad(o.agentId, o.journal, mois));
      await o.stockage.ecrire(prefixeJournal(o.dossierId, o.agentId, o.journal) + mois, octets);
      deja[mois] = sig; n++;
    }
    // Mois sans plus aucune saisie vérifiée (effacement) : retiré du poste
    for (var ancien in deja) {
      if (parMois[ancien]) continue;
      await o.stockage.supprimer(prefixeJournal(o.dossierId, o.agentId, o.journal) + ancien);
      delete deja[ancien]; n++;
    }
    return n;
  }

  /** Efface la copie d'un agent pour un dossier (fonction désactivée, à sa connexion suivante). */
  async function effacer(stockage, dossierId, agentId) { await stockage.supprimer(prefixeAgent(dossierId, agentId)); }

  return { FONCTION: FONCTION, stockageNavigateur: stockageNavigateur, reprise: reprise, charger: charger, enregistrer: enregistrer, effacer: effacer, signatureMois: signatureMois };
});
