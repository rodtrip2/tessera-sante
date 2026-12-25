// SPDX-License-Identifier: EUPL-1.2
/*
 * Information médicale — hospitalisation à temps partiel (0.162.0, demande du porteur du 25 décembre 2026) : logique, sans interface.
 *
 * Hôpital de jour et hôpital de nuit, d'après le guide méthodologique du RIM-P 2026 de l'ATIH : une prise en charge est un
 * séjour, fait de venues programmées ; ses séquences (une par mois et par mode légal) comptent les journées et les
 * demi-journées. Fichiers : RPS (format P12) et détail des venues (FICHCOMP 18, « Formats PSY 2027 »).
 *
 * - `RECUEIL_PRISE` { id, patientId, service, iep, entree, modeEntree, sortie, modeSortie, scolaire, jours } : prise en charge,
 *   de la première à la dernière venue ; la dernière saisie d'un même `id` remplace la précédente. `jours` : jours prévus.
 * - `RECUEIL_PRISE_RETRAIT` { id, motif } : prise en charge ouverte par erreur, sans aucune venue.
 * - `RECUEIL_VENUE` { prise, patientId, service, date, typeVenue, modalite } : une venue par jour ; corriger remplace.
 * - `RECUEIL_VENUE_RETRAIT` { prise, date, motif } : venue saisie par erreur, ou patient attendu qui n'est pas venu.
 * Diagnostics, mode légal et code postal viennent du codage du suivi (`RECUEIL_SUIVI`, recueil-actes.js), commun aux actes et
 * aux venues du patient dans le service. La dépendance n'est pas demandée à temps partiel.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).recueilVenues = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function liste(l) { return l.map(function (x) { return { code: x[0], libelle: x[1] }; }); }
  var FORMES = liste([['20', 'Hôpital de jour'], ['20P', 'Hôpital de jour, psychiatrie périnatale'], ['20S', 'Hôpital de jour en établissement pénitentiaire'], ['21', 'Hôpital de nuit']]);
  var TYPES_VENUE = liste([['1', 'Journée (6 heures ou plus)'], ['2', 'Demi-journée (de 3 à moins de 6 heures)']]);
  var MODALITES = liste([['1', 'Individuelle, un seul intervenant'], ['2', 'Individuelle, plusieurs intervenants'], ['3', 'En groupe, un seul intervenant'], ['4', 'En groupe, plusieurs intervenants'], ['5', 'Sismothérapie']]);
  var MOTIFS_RETRAIT = ['Patient absent', 'Venue de moins de 3 heures', 'Erreur de saisie', 'Autre'], JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  function trouver(l, code) { return l.filter(function (x) { return x.code === code; })[0] || null; }
  function nuit(forme) { return forme === '21'; }

  /** `H` : aides de module-recueil.js ; `A` : actes ambulatoires (codage du suivi, hospitalisation à temps plein). */
  function creer(H, A) {
    var COLONNES = ['Unité médicale', 'Service', 'Forme d’activité', 'IPP', 'Numéro de séjour', 'Date de naissance', 'Sexe', 'Code postal', 'Entrée', 'Mode d’entrée', 'Provenance', 'Sortie', 'Mode de sortie', 'Destination', 'Mode légal de soins', 'Début de séquence', 'Fin de séquence', 'Journées', 'Demi-journées', 'Milieu scolaire', 'Diagnostic principal', 'Diagnostics associés', 'Points à compléter'];
    var COLONNES_VENUES = ['Service', 'Forme d’activité', 'IPP', 'Numéro de séjour', 'Date de venue', 'Type de venue', 'Prestation', 'Modalité'];
    function lireJours(l) { return (Array.isArray(l) ? l : []).filter(function (x, i, t) { return Number.isInteger(x) && x >= 0 && x <= 6 && t.indexOf(x) === i; }).sort(); }
    function appliquer(st, e, qui) {
      var d = e.data || {};
      if (e.type === 'RECUEIL_PRISE') {
        if (!d.id || !d.patientId || !d.service || !H.date(d.entree)) return;
        var so = H.date(d.sortie), avant = st.prises[d.id];
        st.prises[d.id] = Object.assign({ id: d.id, patientId: d.patientId, service: d.service, iep: H.texte(d.iep, 40), entree: d.entree, modeEntree: H.couple(d.modeEntree, H.ENTREES) ? d.modeEntree : '', sortie: so && so >= d.entree ? so : '', modeSortie: H.couple(d.modeSortie, H.SORTIES) ? d.modeSortie : '', scolaire: d.scolaire === true, jours: lireJours(d.jours) }, qui, { modifie: !!avant });
      } else if (e.type === 'RECUEIL_PRISE_RETRAIT') { delete st.prises[d.id]; }
      else if (e.type === 'RECUEIL_VENUE') {
        if (!d.prise || !H.date(d.date) || !trouver(TYPES_VENUE, d.typeVenue) || !trouver(MODALITES, d.modalite)) return;
        var v = st.venues[d.prise] || (st.venues[d.prise] = {});
        v[d.date] = Object.assign({ prise: d.prise, patientId: d.patientId, service: d.service, date: d.date, type: d.typeVenue, modalite: d.modalite }, qui, { modifie: !!v[d.date] });
        delete st.absences[d.prise + '|' + d.date];
      } else if (e.type === 'RECUEIL_VENUE_RETRAIT') {
        if (!d.prise || !H.date(d.date)) return;
        if (st.venues[d.prise]) delete st.venues[d.prise][d.date];
        st.absences[d.prise + '|' + d.date] = 1;
      }
    }
    function venuesDe(st, prise) { var v = st.venues[prise] || {}; return Object.keys(v).sort().map(function (k) { return v[k]; }); }
    /** La prise en charge est-elle ouverte ce jour-là ? */
    function ouverte(p, jour) { return p.entree <= jour && (!p.sortie || p.sortie >= jour); }
    /**
     * Séquences d'une prise en charge, complétées : { prise, du, au ('' si en cours), jusquau, mois, service, forme, um, legal,
     * dp, da, codePostal, scolaire, entree, sortie, derniere, venues, jours, demi, points, close, officiel, suivi }.
     * `o` : { config, maintenant, ids }. La venue du dernier jour d'un mois est comptée dans la séquence de ce mois ; celle du
     * jour où le mode légal change, dans la nouvelle séquence. Une séquence sans venue reste, à zéro.
     */
    function sequences(st, fiche, p, o) {
      var auj = H.jourDe(o.maintenant || Date.now()), op = H.options(o.config, p.service), ids = o.ids || [fiche.id], fini = !!p.sortie && p.sortie <= auj, fin = fini ? p.sortie : auj;
      if (p.entree > fin) return [];
      function legalAu(j) { return A.legalAu(fiche, A.suivi(st, ids, p.service, j), j, op); }
      var jours = (fiche.modes || []).filter(function (m) { return typeof m.date === 'number'; }).map(function (m) { return H.jourDe(m.date); }), coupes = [];
      ids.forEach(function (i) { (st.suivis[i + '|' + p.service] || []).forEach(function (x) { jours.push(x.du); }); });
      jours.filter(function (j, i, l) { return l.indexOf(j) === i && j > p.entree && j < fin; }).sort().forEach(function (j) { if (legalAu(j) !== legalAu(H.plus(j, -1))) coupes.push({ j: j, legal: true }); });
      for (var f = H.finDeMois(p.entree); f < fin; f = H.finDeMois(H.plus(f, 1))) { if (f > p.entree && !coupes.some(function (c) { return c.j === f; })) coupes.push({ j: f, legal: false }); }
      coupes.sort(function (a, b) { return a.j < b.j ? -1 : 1; });
      var r = [], du = p.entree;
      coupes.forEach(function (c) { r.push({ du: du, au: c.j, garde: !c.legal }); du = c.j; });
      r.push({ du: du, au: fini ? fin : '', garde: true });
      var vs = venuesDe(st, p.id), precedente = null;
      return r.map(function (x, i) {
        var der = fini && i === r.length - 1, jusquau = x.au || auj, premierExclu = !!precedente && precedente.garde, ref = der || !x.au || x.garde ? jusquau : H.plus(jusquau, -1); precedente = x;
        // Séquence ouverte par un changement de mode légal et fermée le même mois : le codage en vigueur est celui de sa fin
        if (ref < x.du) ref = x.du;
        var sv = A.suivi(st, ids, p.service, ref), l = vs.filter(function (v) { return (premierExclu ? v.date > x.du : v.date >= x.du) && (x.garde ? v.date <= jusquau : v.date < jusquau); });
        var q = { prise: p.id, iep: p.iep, du: x.du, au: x.au, jusquau: jusquau, mois: jusquau.slice(0, 7), service: p.service, forme: op.formePartiel, um: op.umPartiel, officiel: op, suivi: sv, legal: A.legalAu(fiche, sv, ref, op), dp: sv ? sv.dp : null, da: sv ? sv.da : [], codePostal: sv ? sv.codePostal : '',
          scolaire: p.scolaire, debutPassage: p.entree, entree: H.couple(p.modeEntree, H.ENTREES), sortie: der ? H.couple(p.modeSortie, H.SORTIES) : null, derniere: der, close: !!x.au, venues: l, isolement: 0, dependance: { evaluation: null } };
        q.demi = nuit(q.forme) ? 0 : l.filter(function (v) { return v.type === '2'; }).length; q.jours = l.length - q.demi;
        var points = []; function point(quoi, libelle) { points.push({ quoi: quoi, libelle: libelle }); }
        if (!op.partiel || !q.um) point('unite', 'Numéro de l’unité médicale à régler');
        if (!fiche.ipp) point('fiche', 'Numéro du patient (IPP) manquant'); else if (String(fiche.ipp).length > 20) point('fiche', 'Numéro du patient trop long (20 caractères au plus)');
        if (!H.date(fiche.naissance)) point('fiche', 'Date de naissance manquante');
        if (!H.SEXE[fiche.sexe]) point('fiche', 'Sexe manquant');
        if (!p.iep) point('prise', 'Numéro du séjour à saisir');
        if (!q.entree) point('prise', 'Mode d’entrée à coder'); else if (!q.entree.precision && !trouver(H.ENTREES, q.entree.mode).facultatif) point('prise', 'Provenance à préciser');
        if (der) { if (!q.sortie) point('prise', 'Mode de sortie à coder'); else if (!q.sortie.precision && !trouver(H.SORTIES, q.sortie.mode).facultatif) point('prise', 'Destination à préciser'); }
        if (op.finess && !q.codePostal) point('suivi', 'Code postal de résidence à saisir');
        if (!q.legal) point('suivi', 'Mode légal de soins à préciser');
        var df = H.defautDiagnostics(q.dp, q.da); if (df) point('suivi', df);
        var hosp = l.filter(function (v) { return A.hospitalise(fiche, v.date, o); });
        if (hosp.length) point('venue', 'Patient hospitalisé à temps plein le ' + hosp.map(function (v) { return H.fr(v.date); }).join(', le ') + ' : venue à retirer');
        q.points = points;
        return q;
      });
    }
    function ligne(y) {
      var r = y.r, f = y.f, e = r.entree || {}, s = r.sortie || {};
      return [r.um, r.service, r.forme, f.ipp || '', r.iep, H.fr(H.date(f.naissance)), H.SEXE[f.sexe] || '', r.codePostal, H.fr(r.debutPassage), e.mode || '', e.precision || '', r.derniere ? H.fr(r.au) : '', s.mode || '', s.precision || '', r.legal, H.fr(r.du), H.fr(r.au), String(r.jours), String(r.demi), r.scolaire ? 'S' : '', r.dp ? H.sansPoint(r.dp) : '', r.da.map(H.sansPoint).join(' '), r.points.map(function (p) { return p.libelle; }).join(' ; ')];
    }
    /** Tableaux (en-têtes comprises) des séquences et des venues, sans nom ni prénom. `l` : [{ f, r }]. */
    function lignes(l) { return [COLONNES].concat(l.map(ligne)); }
    function typeDe(r, v) { return nuit(r.forme) ? '1' : v.type; }
    function lignesVenues(l) { return [COLONNES_VENUES].concat([].concat.apply([], l.map(function (y) { return y.r.venues.map(function (v) { return [y.r.service, y.r.forme, y.f.ipp || '', y.r.iep, H.fr(v.date), typeDe(y.r, v), '0', v.modalite]; }); }))); }
    /** Une venue : 47 caractères (FICHCOMP 18). */
    function ligneVenue(r, v) { var c = H.champ; return c(r.officiel.finess, 9) + '18' + c(r.iep, 20) + c(r.forme, 4) + H.jma(v.date) + typeDe(r, v) + '0' + c(v.modalite, 2); }
    /** { rps, venues, ecartees } : une séquence incomplète ou en cours n'y figure jamais, ni ses venues. */
    function officiels(l) {
      var res = { rps: [], venues: [], ecartees: 0 };
      l.forEach(function (y) {
        if (!y.r.close || y.r.points.length || !y.r.officiel.finess) { res.ecartees++; return; }
        res.rps.push(H.ligneRps(y.f, { iep: y.r.iep }, y.r)); y.r.venues.forEach(function (v) { res.venues.push(ligneVenue(y.r, v)); });
      });
      return res;
    }
    function controler(type, d, ctx) {
      var auj = H.jourDe((ctx && ctx.maintenant) || Date.now()), cfg = (ctx && ctx.config) || {}, st = (ctx && ctx.etat) || {}, prises = st.prises || {}, venues = st.venues || {};
      function dates(id) { return Object.keys(venues[id] || {}).sort(); }
      if (type === 'RECUEIL_PRISE') {
        if (!d.id || !d.patientId) throw new Error('Choisissez le patient.');
        if (!H.options(cfg, d.service).partiel) throw new Error('Ce service n’accueille pas de patients à temps partiel (réglage « Information médicale »).');
        if (!H.date(d.entree)) throw new Error('Indiquez la date de la première venue.');
        if (d.sortie && !H.date(d.sortie)) throw new Error('Date de la dernière venue invalide.');
        if (d.sortie && d.sortie < d.entree) throw new Error('La dernière venue ne peut pas précéder la première.');
        if (d.sortie && d.sortie > auj) throw new Error('La prise en charge se termine à la dernière venue réalisée : la date ne peut pas être à venir.');
        if (d.modeEntree && !H.couple(d.modeEntree, H.ENTREES)) throw new Error('Mode d’entrée ou provenance inconnus.');
        if (d.modeSortie && !H.couple(d.modeSortie, H.SORTIES)) throw new Error('Mode de sortie ou destination inconnus.');
        if (String(d.iep || '').trim().length > 20) throw new Error('Numéro du séjour : 20 caractères au plus.');
        var v = dates(d.id);
        if (v.length && (v[0] < d.entree || (d.sortie && v[v.length - 1] > d.sortie))) throw new Error('Des venues sont relevées en dehors de ces dates, la première le ' + H.fr(v[0]) + ' et la dernière le ' + H.fr(v[v.length - 1]) + '.');
        Object.keys(prises).forEach(function (k) {
          var x = prises[k]; if (x.id === d.id || x.patientId !== d.patientId || x.service !== d.service) return;
          if ((!x.sortie || x.sortie >= d.entree) && (!d.sortie || d.sortie >= x.entree)) throw new Error('Ce patient a déjà une prise en charge dans ce service sur cette période, depuis le ' + H.fr(x.entree) + '.');
        });
        return;
      }
      if (type === 'RECUEIL_PRISE_RETRAIT') {
        if (!prises[d.id]) throw new Error('Cette prise en charge a déjà été retirée.');
        if (dates(d.id).length) throw new Error('Retirez d’abord les venues de cette prise en charge, ou terminez-la.');
        if (!H.texte(d.motif)) throw new Error('Indiquez le motif.');
        return;
      }
      var p = prises[d.prise]; if (!p) throw new Error('Prise en charge introuvable.');
      if (d.service !== p.service || d.patientId !== p.patientId) throw new Error('Cette venue ne correspond pas à la prise en charge.');
      if (!H.date(d.date)) throw new Error('Indiquez la date de la venue.');
      if (type === 'RECUEIL_VENUE_RETRAIT') { if (!H.texte(d.motif)) throw new Error('Indiquez le motif.'); return; }
      if (!H.options(cfg, d.service).partiel) throw new Error('Ce service n’accueille pas de patients à temps partiel (réglage « Information médicale »).');
      if (d.date > auj) throw new Error('Seule une venue réalisée se relève : la date ne peut pas être à venir.');
      if (!ouverte(p, d.date)) throw new Error('Cette date est en dehors de la prise en charge.');
      if (!trouver(TYPES_VENUE, d.typeVenue)) throw new Error('Indiquez si la venue dure une journée ou une demi-journée.');
      if (!trouver(MODALITES, d.modalite)) throw new Error('Choisissez la modalité de la venue.');
    }
    return { appliquer: appliquer, venuesDe: venuesDe, ouverte: ouverte, sequences: sequences, lignes: lignes, lignesVenues: lignesVenues, officiels: officiels, controler: controler, COLONNES: COLONNES, COLONNES_VENUES: COLONNES_VENUES };
  }
  return { FORMES: FORMES, TYPES_VENUE: TYPES_VENUE, MODALITES: MODALITES, MOTIFS_RETRAIT: MOTIFS_RETRAIT, JOURS: JOURS, trouver: trouver, nuit: nuit, creer: creer };
});
