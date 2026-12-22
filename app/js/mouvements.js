// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Patients — mouvements d'un séjour (0.137.0, lot « Unité » du report de la maquette ; demande du porteur du
 * 22 décembre 2026) : entrée, installation, changement de chambre, attente d'une chambre, placement temporaire,
 * permission et retour, mutation, sortie.
 *
 * Un mouvement n'est pas une saisie à part : c'est une saisie SEJOUR (le séjour reste la seule source), complétée au
 * besoin de `mvt` = { heure, motif, inversion }. Le parcours du séjour (`sejour.parcours`) est reconstitué à partir des
 * changements, y compris pour les saisies antérieures à cette version et pour l'import de la liste du DPI. Il donne
 * aussi l'occupation des chambres à une date passée.
 * Réglage `config.mouvements` = { '*' ou service : { motifsChambre, modesSortie, identiteComplete } }.
 * Logique sans interface, testable sous Node ; écran : ui-mouvements.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).mouvements = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TYPES = { entree: 'Entrée', installation: 'Installation en chambre', chambre: 'Changement de chambre', attente: 'En attente d’une chambre', placement: 'Placement, chambre gardée', retourChambre: 'Retour en chambre',
    permission: 'Départ en permission', retourPermission: 'Retour de permission', mutation: 'Changement de service', sortie: 'Sortie', sortieAnnulee: 'Sortie annulée' };
  var DEFAUT = {
    motifsChambre: ['Demande du patient', 'Rapprochement du poste de soins', 'Chambre indisponible (travaux, panne)', 'Cohabitation difficile', 'Retour d’une chambre d’isolement'],
    modesSortie: ['Domicile', 'Transfert vers un autre établissement', 'Mutation vers un service sans Tessera', 'Structure médico-sociale', 'Programme de soins (soins sans consentement hors hospitalisation complète)', 'Sortie contre avis médical', 'Décès'],
    identiteComplete: true
  };
  var MARGE = 10 * 60000, MOTIF_DH = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;

  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function texte(v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200); }
  function deux(x) { return String(x).padStart(2, '0'); }
  function local(ms) { var d = new Date(ms); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()) + 'T' + deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function dateHeure(v) { return MOTIF_DH.test(String(v || '')) && !isNaN(new Date(v)) && local(new Date(v).getTime()) === v ? v : ''; }
  function iso(v) { return new Date(v).toISOString(); }
  function jour(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : ''; }

  // ------------------------------------------------------------ Réglages (établissement « * », puis service)
  function listeTextes(l) { var vus = {}; return (Array.isArray(l) ? l : []).map(function (x) { return texte(x, 120); }).filter(function (x) { var k = x.toLowerCase(); if (!x || vus[k]) return false; vus[k] = 1; return true; }).slice(0, 60); }
  function options(config, service) {
    var r = objet(config && config.mouvements), l = [objet(r[service]), objet(r['*'])], res = {};
    ['motifsChambre', 'modesSortie'].forEach(function (k) { res[k] = DEFAUT[k].slice(); for (var i = 0; i < l.length; i++) { var v = listeTextes(l[i][k]); if (v.length) { res[k] = v; break; } } });
    res.identiteComplete = DEFAUT.identiteComplete;
    for (var j = 0; j < l.length; j++) if (typeof l[j].identiteComplete === 'boolean') { res.identiteComplete = l[j].identiteComplete; break; }
    return res;
  }
  /** Contrat `reglages.cadre` : le cadre ne change que ses services, jamais l'établissement. */
  function controlerReglage(avant, apres, auteur) {
    avant = avant || {};
    if (((auteur && auteur.roles) || []).indexOf('ADMIN') >= 0) return true;
    if (((auteur && auteur.roles) || []).indexOf('CADRE') < 0 || !apres || typeof apres !== 'object' || Array.isArray(apres)) return false;
    return Object.keys(Object.assign({}, avant, apres)).every(function (k) { return JSON.stringify(avant[k]) === JSON.stringify(apres[k]) || (k !== '*' && ((auteur && auteur.services) || []).indexOf(k) >= 0); });
  }

  // ------------------------------------------------------------ Reconstitution
  function lireMvt(d) { var m = objet(d && d.mvt); return { heure: dateHeure(m.heure), motif: texte(m.motif), inversion: m.inversion === true }; }
  function lirePermission(v) { v = objet(v); var a = dateHeure(v.depart), b = dateHeure(v.retourPrevu); return a && b && b > a ? { depart: a, retourPrevu: b } : null; }
  /** État du séjour utile aux mouvements, à prendre avant d'appliquer une saisie. */
  function photo(sj) { return { entree: sj.entree || '', sortie: sj.sortie || '', service: sj.service || '', chambre: sj.chambre || '', lit: sj.lit || '', piece: (sj.placement && sj.placement.piece) || '', permission: sj.permission || null }; }
  /** Complète `sj.parcours` après l'application d'une saisie SEJOUR ; `avant` : photo, ou null pour un nouveau séjour. */
  function suivre(sj, e, avant) {
    var d = e.data || {}, m = lireMvt(d), a = avant || photo({}), b = photo(sj), l = sj.parcours = sj.parcours || [];
    function noter(type, du, sansHeure, plus) {
      l.push(Object.assign({ type: type, du: du, sansHeure: sansHeure || undefined, le: e.at, par: e.by, evt: e.id, motif: m.motif || undefined, inversion: m.inversion || undefined, service: b.service, chambre: b.chambre, lit: b.lit, piece: b.piece || undefined, permission: b.permission ? true : undefined }, plus || {}));
    }
    var quand = m.heure ? iso(m.heure) : e.at;
    // Deux mouvements dans la même minute : l'ordre des saisies est gardé
    var der = dernier(sj);
    if (m.heure && der && quand < der.du && local(new Date(der.du).getTime()) === m.heure) quand = der.du;
    if (!avant) {
      // Entrée connue au jour près (import, fiche) : début de ce jour, sans dépasser la saisie
      var parJour = !m.heure && jour(b.entree) ? iso(b.entree + 'T00:00') : '';
      noter('entree', parJour && parJour < e.at ? parJour : quand, !!parJour);
    } else {
      if (a.entree !== b.entree && l[0] && l[0].type === 'entree' && jour(b.entree)) { if (m.heure) { l[0].du = quand; delete l[0].sansHeure; } else { l[0].du = iso(b.entree + 'T00:00'); l[0].sansHeure = true; } }
      if (a.service !== b.service && a.service) noter('mutation', quand, false, { de: a.service });
      else if (a.chambre !== b.chambre || a.lit !== b.lit) noter(!b.chambre && !b.lit ? 'attente' : (a.chambre || a.lit ? 'chambre' : 'installation'), quand, false, { avant: [a.chambre, a.lit] });
      if (a.piece !== b.piece) noter(b.piece ? 'placement' : 'retourChambre', quand, false, b.piece ? {} : { avantPiece: a.piece });
      if (!a.permission && b.permission) noter('permission', iso(b.permission.depart), false, { retourPrevu: b.permission.retourPrevu });
      if (a.permission && !b.permission && !b.sortie) noter('retourPermission', quand);
    }
    if (a.sortie !== b.sortie) {
      if (b.sortie && a.sortie) { var s0 = l.filter(function (x) { return x.type === 'sortie'; }).pop(); if (s0) l.splice(l.indexOf(s0), 1); }
      if (b.sortie) noter('sortie', m.heure ? quand : jour(b.sortie) ? iso(b.sortie + 'T23:59') : e.at, !m.heure, { mode: sj.modeSortie || undefined, destination: sj.destination || undefined });
      else noter('sortieAnnulee', quand);
    }
  }
  /** Champs propres aux mouvements d'une saisie SEJOUR (les autres sont lus par module-patients.js). */
  function appliquer(sj, d) {
    if (d.modeSortie !== undefined) sj.modeSortie = texte(d.modeSortie, 120);
    if (d.destination !== undefined) sj.destination = texte(d.destination, 200);
    if (d.permission !== undefined) { var p = lirePermission(d.permission); if (p) sj.permission = p; else delete sj.permission; }
    if (d.sortie) delete sj.permission;
  }

  // ------------------------------------------------------------ Lectures
  function parcours(sj) { return ((sj && sj.parcours) || []).map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return a.x.du < b.x.du ? -1 : a.x.du > b.x.du ? 1 : a.i - b.i; }).map(function (y) { return y.x; }); }
  /** Dernier mouvement dont l'heure est connue. */
  function dernier(sj) { return parcours(sj).filter(function (x) { return !x.sansHeure; }).pop() || null; }
  function sejourEnCours(f, service) { var r = null; ((f && f.sejours) || []).forEach(function (s) { if (!s.sortie && (!service || s.service === service)) r = s; }); return r; }
  /** Où était le patient à un instant : { service, chambre, lit, piece, permission, suppose } ou null (pas hospitalisé). */
  function etatAu(sj, ms) {
    var l = parcours(sj), t = iso(ms), r = null;
    if (!l.length || l[0].du > t) return null;
    l.forEach(function (x) { if (x.du <= t) r = x; });
    if (r.type === 'sortie') return null;
    // Entrée connue au jour près : la chambre saisie ensuite est supposée la bonne depuis ce jour
    return { service: r.service, chambre: r.chambre, lit: r.lit, piece: r.piece || '', permission: !!r.permission, suppose: !!(r.sansHeure && t < r.le) };
  }
  /** Fiches réduites au séjour en cours à un instant passé, lisibles par chambres.js comme celles d'aujourd'hui. */
  function fichesAu(fiches, ms) {
    var res = {};
    Object.keys(fiches || {}).forEach(function (id) {
      var f = fiches[id]; if (!f || f.fusionneDans) return;
      (f.sejours || []).forEach(function (s) {
        var e = etatAu(s, ms); if (!e) return;
        res[id] = { id: id, sejours: [{ id: s.id, entree: s.entree, service: e.service, chambre: e.chambre, lit: e.lit, placement: e.piece ? { piece: e.piece } : undefined, permission: e.permission || undefined, suppose: e.suppose }] };
      });
    });
    return res;
  }
  /** Patients hospitalisés sans chambre : [{ patient, sejour, attente }] (`attente` : ils en avaient une). */
  function aInstaller(fiches, service) {
    return Object.keys(fiches || {}).filter(function (id) { return fiches[id] && !fiches[id].fusionneDans; }).map(function (id) { var s = sejourEnCours(fiches[id], service); return s && !s.chambre ? { patient: id, sejour: s, attente: (s.parcours || []).some(function (x) { return x.type === 'attente'; }) } : null; }).filter(Boolean);
  }
  /** Patients en permission, retour prévu le plus proche d'abord : [{ patient, sejour, depart, retourPrevu, depasse }]. */
  function enPermission(fiches, service, maintenant) {
    var n = local(maintenant);
    return Object.keys(fiches || {}).filter(function (id) { return fiches[id] && !fiches[id].fusionneDans; }).map(function (id) { var s = sejourEnCours(fiches[id], service); return s && s.permission ? { patient: id, sejour: s, depart: s.permission.depart, retourPrevu: s.permission.retourPrevu, depasse: s.permission.retourPrevu < n } : null; }).filter(Boolean)
      .sort(function (a, b) { return a.retourPrevu < b.retourPrevu ? -1 : 1; });
  }
  /** Mouvements des services entre deux instants, les plus récents d'abord : ceux d'un départ sont aussi vus du service quitté. */
  function liste(fiches, services, de, a) {
    var res = [], d = iso(de), f = iso(a);
    Object.keys(fiches || {}).forEach(function (id) {
      if (!fiches[id] || fiches[id].fusionneDans) return;
      (fiches[id].sejours || []).forEach(function (s) { parcours(s).forEach(function (x) { if (x.du >= d && x.du <= f && (services.indexOf(x.service) >= 0 || (x.de && services.indexOf(x.de) >= 0))) res.push({ patient: id, sejour: s, m: x }); }); });
    });
    return res.sort(function (x, y) { return x.m.du < y.m.du ? 1 : x.m.du > y.m.du ? -1 : x.m.le < y.m.le ? 1 : -1; });
  }
  function lit(chambre, l) { return [chambre, l].filter(Boolean).join(' '); }
  /** Détail d'un mouvement en clair ; `libService` : libellé d'un service. */
  function detail(x, libService) {
    var ls = libService || function (c) { return c; }, r = '';
    switch (x.type) {
      case 'entree': r = lit(x.chambre, x.lit) ? 'chambre ' + lit(x.chambre, x.lit) : 'chambre à attribuer'; break;
      case 'installation': r = 'chambre ' + lit(x.chambre, x.lit); break;
      case 'chambre': r = 'chambre ' + lit(x.avant && x.avant[0], x.avant && x.avant[1]) + ' → ' + lit(x.chambre, x.lit) + (x.inversion ? ' (échange)' : ''); break;
      case 'attente': r = 'chambre ' + lit(x.avant && x.avant[0], x.avant && x.avant[1]) + ' libérée'; break;
      case 'placement': r = x.piece; break;
      case 'retourChambre': r = [x.avantPiece ? 'depuis ' + x.avantPiece : '', lit(x.chambre, x.lit) ? 'chambre ' + lit(x.chambre, x.lit) : ''].filter(Boolean).join(', '); break;
      case 'permission': r = 'retour prévu le ' + x.retourPrevu.slice(8, 10) + '/' + x.retourPrevu.slice(5, 7) + ' à ' + x.retourPrevu.slice(11); break;
      case 'mutation': r = ls(x.de) + ' → ' + ls(x.service) + (lit(x.chambre, x.lit) ? ', chambre ' + lit(x.chambre, x.lit) : ''); break;
      case 'sortie': r = [x.mode, x.destination].filter(Boolean).join(', '); break;
    }
    return [r, x.motif].filter(Boolean).join(' · ');
  }

  // ------------------------------------------------------------ Contrôle d'une saisie SEJOUR qui porte un mouvement
  function controler(d, fiche, maintenant) {
    var sj = ((fiche && fiche.sejours) || []).filter(function (s) { return s.id === d.sejourId; })[0], t = maintenant || Date.now(), limite = local(t + MARGE);
    if (d.permission) {
      var p = lirePermission(d.permission);
      if (!p) throw new Error('Indiquez le départ et le retour prévu, le retour après le départ.');
      if (!sj || sj.sortie) throw new Error('Aucun séjour en cours pour ce patient.');
      if (sj.permission) throw new Error('Ce patient est déjà en permission : validez d’abord son retour.');
      if (p.depart > limite) throw new Error('Un mouvement se saisit au moment où il a lieu : le départ est à venir.');
    }
    if (d.permission === null && !(sj && sj.permission)) throw new Error('Ce patient n’est pas en permission.');
    if (d.mvt === undefined) return;
    var m = lireMvt(d);
    if (!m.heure) throw new Error('Indiquez la date et l’heure du mouvement.');
    if (m.heure > limite) throw new Error('Un mouvement se saisit au moment où il a lieu : l’horaire choisi est à venir.');
    if (!sj) return;
    if (sj.sortie) throw new Error('Ce séjour est terminé : ouvrez un nouveau séjour.');
    if (jour(sj.entree) && m.heure.slice(0, 10) < sj.entree) throw new Error('Le mouvement est avant l’entrée du patient.');
    // L'ordre des mouvements fait l'historique des chambres : pas de mouvement glissé avant un autre
    var der = dernier(sj);
    if (der && m.heure < local(new Date(der.du).getTime())) throw new Error('Un mouvement plus récent existe déjà (' + TYPES[der.type].toLowerCase() + ' le ' + local(new Date(der.du).getTime()).replace(/^\d{4}-(\d\d)-(\d\d)T/, '$2/$1 à ') + ').');
    if (d.sortie && d.sortie !== m.heure.slice(0, 10)) throw new Error('La date de sortie ne correspond pas à l’horaire du mouvement.');
  }

  return { TYPES: TYPES, DEFAUT: DEFAUT, options: options, listeTextes: listeTextes, controlerReglage: controlerReglage, photo: photo, suivre: suivre, appliquer: appliquer, parcours: parcours, sejourEnCours: sejourEnCours, etatAu: etatAu, fichesAu: fichesAu,
    aInstaller: aInstaller, enPermission: enPermission, liste: liste, detail: detail, lit: lit, controler: controler, local: local, iso: iso, dateHeure: dateHeure };
});
