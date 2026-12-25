// SPDX-License-Identifier: EUPL-1.2
/*
 * Information médicale — actes ambulatoires (0.161.0, demande du porteur du 25 décembre 2026) : logique, sans interface.
 *
 * Résumé d'activité ambulatoire (RAA), selon la grille EDGARX du guide méthodologique du RIM-P 2026 de l'ATIH (appendice 2) :
 * un acte par patient, daté, avec sa nature, son lieu, sa modalité, la catégorie et le nombre des intervenants. Fichier au
 * format P14 (« Formats PSY 2027 »).
 *
 * - `RECUEIL_ACTE` { id, patientId, service, date, nature, lieu, modalite, categorie, nombre, liberal, agenda } : la dernière
 *   saisie d'un même `id` remplace la précédente, qui reste au journal. `agenda` : événement d'où vient l'acte.
 * - `RECUEIL_ACTE_RETRAIT` { id, motif } : acte saisi par erreur ; { agenda, motif } : événement qui ne donne pas d'acte.
 * - `RECUEIL_SUIVI` { patientId, service, du, dp, da, legal, codePostal } : codage du suivi, valable pour tous les actes (et
 *   venues à temps partiel) du patient dans ce service à partir de `du`, jusqu'au codage suivant ; les actes plus anciens prennent le premier codage.
 * Un patient hospitalisé à temps plein, en soins post-aigus ou en centre de crise ne donne jamais d'acte ambulatoire.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).recueilActes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function liste(l) { return l.map(function (x) { return { code: x[0], libelle: x[1], aide: x[2] || '' }; }); }
  var FORMES = liste([['30', 'Centre médico-psychologique (CMP)'], ['31', 'Autre dispositif : psychiatrie de liaison, consultations hors du CMP'], ['31S', 'Autre dispositif, en établissement pénitentiaire'], ['31P', 'Autre dispositif, psychiatrie périnatale'],
    ['32', 'Centre d’accueil thérapeutique et de temps de groupe (CATTG)'], ['32S', 'CATTG en établissement pénitentiaire'], ['33', 'Soins à domicile, équipe mobile']]);
  var NATURES = liste([['E', 'Entretien', 'Consultation, soin, bilan ou rééducation avec un seul patient.'], ['EF', 'Entretien avec le patient et ses proches', 'Le patient est présent, avec sa famille, un proche ou son représentant légal.'],
    ['EA', 'Entretien avec les proches, sans le patient', 'Enregistré au nom du patient.'], ['D', 'Démarche', 'Faite à la place du patient et hors de sa présence, auprès d’un tiers. Une démarche par tiers contacté. La recherche d’un lit n’en est pas une.'],
    ['G', 'Groupe', 'Plusieurs patients ensemble, dans le projet de soins de chacun. Comprend la thérapie familiale ou de couple.'], ['GP', 'Groupe parents-bébé, psychiatrie périnatale', 'Le bébé et au moins un parent sont présents ; un acte pour chacun.'],
    ['A', 'Accompagnement', 'Être avec le patient pour l’aider dans la vie ordinaire. Le lieu est celui du départ.'], ['R', 'Réunion clinique pour un patient', 'Consacrée à un seul patient, en son absence. Ni les transmissions, ni les réunions de synthèse.'],
    ['X', 'Téléexpertise psychiatrique', 'Avis donné à distance à un confrère, hors de la présence du patient.']]);
  var LIEUX = liste([['L01', 'Centre médico-psychologique (CMP)'], ['L02', 'Lieu de soins psychiatriques de l’établissement'], ['L03', 'Établissement social ou médico-social sans hébergement'], ['L04', 'Établissement scolaire ou centre de formation'], ['L05', 'Protection maternelle et infantile'], ['L06', 'Établissement pénitentiaire'],
    ['L07', 'Domicile du patient ou substitut du domicile'], ['L08', 'Établissement social ou médico-social avec hébergement (EHPAD…)'], ['L09', 'Unité d’hospitalisation ou de consultation hors psychiatrie'], ['L10', 'Structure des urgences'], ['L11', 'Centre d’accueil thérapeutique et de temps de groupe (CATTG)'],
    ['L12', 'Unité d’accueil d’urgences psychiatriques'], ['L13', 'Autre lieu dans la cité (cabinet, maison de santé, voie publique…)'], ['L14', 'Autre établissement de psychiatrie'], ['LNA', 'Sans objet : le patient n’est pas présent']]);
  var MODALITES = liste([['P', 'En présence'], ['A', 'Par téléphone'], ['V', 'Par vidéo'], ['M', 'Mixte : un intervenant sur place, un autre par vidéo'], ['C', 'Par courrier, papier ou électronique']]);
  var CATEGORIES = liste([['M', 'Médecin'], ['I', 'Infirmier, encadrement infirmier'], ['V', 'Infirmier en pratique avancée de psychiatrie'], ['P', 'Psychologue'], ['A', 'Assistant de service social'], ['R', 'Personnel de rééducation'], ['E', 'Personnel éducatif'], ['S', 'Autre soignant (aide-soignant…)'],
    ['X', 'Plusieurs métiers, dont un médecin'], ['Y', 'Plusieurs métiers, sans médecin']]);
  var SANS_LIEU = ['D', 'R', 'X'], GROUPES = ['G', 'GP'], MOTIFS_RETRAIT = ['Erreur de patient', 'Acte non réalisé', 'Déjà relevé', 'Autre'];
  var ROLES = { IDE: 'I', CADRE: 'I', CADRE_SUP: 'I', MEDECIN: 'M', MEDECIN_CHEF_SERVICE: 'M', MEDECIN_CHEF_POLE: 'M', AS: 'S', SOCIAL: 'A', PSYCHOLOGUE: 'P' };
  // Événements de l'agenda qui peuvent donner un acte (activité : groupe ; entretien ; accompagnement)
  var AGENDA = { entretien: 'E', activite: 'G', accompagnement: 'A' };

  function trouver(l, code) { return l.filter(function (x) { return x.code === code; })[0] || null; }
  /** Défaut de l'acte lui-même, en clair ; '' si rien à redire. */
  function defaut(d) {
    if (!trouver(NATURES, d.nature)) return 'Choisissez la nature de l’acte';
    if (!trouver(LIEUX, d.lieu)) return 'Choisissez le lieu de l’acte';
    if ((d.lieu === 'LNA') !== (SANS_LIEU.indexOf(d.nature) >= 0)) return d.lieu === 'LNA' ? 'Précisez le lieu où se trouvait le patient' : 'Démarche, réunion et téléexpertise se codent sans lieu';
    if (!trouver(MODALITES, d.modalite)) return 'Choisissez la modalité de l’acte';
    if (!trouver(CATEGORIES, d.categorie)) return 'Choisissez la catégorie professionnelle';
    if (!Number.isInteger(d.nombre) || d.nombre < 1 || d.nombre > 9) return 'Le nombre d’intervenants va de 1 à 9';
    if (d.nombre < 2 && ['X', 'Y'].indexOf(d.categorie) >= 0) return 'Plusieurs métiers : indiquez au moins deux intervenants';
    if (d.nombre < 2 && d.modalite === 'M') return 'Modalité mixte : indiquez au moins deux intervenants';
    if (d.liberal && ['M', 'X'].indexOf(d.categorie) < 0) return 'L’activité libérale ne concerne que les médecins';
    return '';
  }

  /** `H` : aides de module-recueil.js (lecture des codes, champs à largeur fixe, dates). */
  function creer(H) {
    var COLONNES = ['Unité médicale', 'Service', 'Forme d’activité', 'IPP', 'Date de naissance', 'Sexe', 'Code postal', 'Mode légal de soins', 'Date de l’acte', 'Nature', 'Lieu', 'Modalité', 'Catégorie professionnelle', 'Nombre d’intervenants', 'Activité libérale', 'Diagnostic principal', 'Diagnostics associés', 'Points à compléter'];
    function appliquer(st, e, qui) {
      var d = e.data || {}, x;
      if (e.type === 'RECUEIL_ACTE') {
        if (!d.id || !d.patientId || !d.service || !H.date(d.date)) return;
        x = { id: d.id, patientId: d.patientId, service: d.service, date: d.date, nature: d.nature, lieu: d.lieu, modalite: d.modalite, categorie: d.categorie, nombre: Math.round(+d.nombre) || 0, liberal: d.liberal === true, agenda: H.texte(d.agenda, 120) };
        if (defaut(x)) return;
        var avant = st.actes[d.id];
        st.actes[d.id] = Object.assign(x, qui, { auteur: avant ? avant.auteur : e.by, modifie: !!avant });
        if (x.agenda) st.agenda[x.agenda] = 1;
      } else if (e.type === 'RECUEIL_ACTE_RETRAIT') {
        if (d.id && st.actes[d.id]) { if (st.actes[d.id].agenda) delete st.agenda[st.actes[d.id].agenda]; delete st.actes[d.id]; }
        else if (!d.id && d.agenda) st.agenda[H.texte(d.agenda, 120)] = 1;
      } else if (e.type === 'RECUEIL_SUIVI') {
        if (!d.patientId || !d.service || !H.date(d.du)) return;
        var k = d.patientId + '|' + d.service;
        (st.suivis[k] = st.suivis[k] || []).push(Object.assign({ patientId: d.patientId, service: d.service, du: d.du, dp: H.lireCode(d.dp), da: H.lireCodes(d.da), legal: H.legalConnu(d.legal) ? d.legal : '', codePostal: H.postal(d.codePostal) ? d.codePostal : '' }, qui));
      }
    }
    /** Codage du suivi en vigueur à une date ; `ids` : la fiche et celles fusionnées avec elle. */
    function suivi(st, ids, service, jour) {
      var l = [], r = null;
      ids.forEach(function (i) { l = l.concat(st.suivis[i + '|' + service] || []); });
      l.sort(function (a, b) { return a.du < b.du ? -1 : a.du > b.du ? 1 : a.le < b.le ? -1 : 1; });
      l.forEach(function (x) { if (x.du <= jour) r = x; });
      if (r || !l.length) return r;
      return l.filter(function (x) { return x.du === l[0].du; }).pop();
    }
    /** Mode légal à une date : celui du codage du suivi, sinon celui de la fiche. */
    function legalAu(fiche, sv, jour, op) {
      if (sv && sv.legal) return sv.legal;
      var modes = (fiche.modes || []).filter(function (m) { return typeof m.date === 'number' && H.jourDe(m.date) <= jour; }), m = modes[modes.length - 1], r = (m && op.legaux[m.mode]) || '';
      return fiche.detenu && r && r !== '1' ? '6' : r;
    }
    /** Le patient était-il hospitalisé à temps plein ce jour-là ? Le jour d'entrée et le jour de sortie n'empêchent pas un acte. */
    function hospitalise(fiche, jour, o) {
      return (fiche.sejours || []).some(function (sj) {
        return H.sequences(fiche, sj, o).some(function (q) { return /^(01|06|07)/.test(q.forme) && jour >= q.du && jour <= q.jusquau && !(q.premiere && jour === q.du) && !(q.derniere && jour === q.au); });
      });
    }
    /** Acte complété : { ..., um, forme, dp, da, legal, codePostal, points, officiel }. `o` : { config, maintenant, ids }. */
    function completer(st, fiche, a, o) {
      var op = H.options(o.config, a.service), sv = suivi(st, o.ids || [fiche.id], a.service, a.date), points = [];
      var r = Object.assign({}, a, { um: op.umAmbu, forme: op.formeAmbu, secteur: op.secteur, officiel: op, suivi: sv, dp: sv ? sv.dp : null, da: sv ? sv.da : [], codePostal: sv ? sv.codePostal : '' });
      r.legal = legalAu(fiche, sv, a.date, op);
      function point(quoi, libelle) { points.push({ quoi: quoi, libelle: libelle }); }
      if (!op.ambulatoire || !r.um) point('unite', 'Numéro de l’unité médicale à régler');
      if (!fiche.ipp) point('fiche', 'Numéro du patient (IPP) manquant'); else if (String(fiche.ipp).length > 20) point('fiche', 'Numéro du patient trop long (20 caractères au plus)');
      if (!H.date(fiche.naissance)) point('fiche', 'Date de naissance manquante');
      if (!H.SEXE[fiche.sexe]) point('fiche', 'Sexe manquant');
      if (op.finess && !r.codePostal) point('suivi', 'Code postal de résidence à saisir');
      if (!r.legal) point('suivi', 'Mode légal de soins à préciser');
      var df = H.defautDiagnostics(r.dp, r.da); if (df) point('suivi', df);
      if (hospitalise(fiche, a.date, o)) point('acte', 'Patient hospitalisé à temps plein ce jour-là : acte à retirer');
      r.points = points;
      return r;
    }
    /** Lignes (en-tête comprise) du tableau des actes, sans nom ni prénom. `l` : [{ f, r }]. */
    function lignes(l) {
      return [COLONNES].concat(l.map(function (y) {
        var r = y.r, f = y.f;
        return [r.um, r.service, r.forme, f.ipp || '', H.fr(H.date(f.naissance)), H.SEXE[f.sexe] || '', r.codePostal, r.legal, H.fr(r.date), r.nature, r.lieu, r.modalite, r.categorie, String(r.nombre), r.liberal ? 'L' : '', r.dp ? H.sansPoint(r.dp) : '', r.da.map(H.sansPoint).join(' '), r.points.map(function (p) { return p.libelle; }).join(' ; ')];
      }));
    }
    /** Un acte complet : 96 caractères, et 8 par diagnostic associé (format P14). */
    function ligneRaa(f, r) {
      var o = r.officiel, c = H.champ;
      return c(o.finess, 9) + c(o.finessGeo, 9) + 'P14' + c(f.ipp, 20) + c(H.jma(f.naissance), 8) + H.SEXE[f.sexe] + c(r.codePostal, 5) + c(r.forme, 4) + c(r.um, 4) + c(r.secteur, 5) + c(r.legal, 1) + H.jma(r.date) + c(r.nature, 2) + c(r.lieu, 3) + c(r.modalite, 1) + c(r.categorie, 1)
        + c(r.nombre, 1) + (r.liberal ? 'L' : ' ') + c(H.sansPoint(r.dp), 8) + c(r.da.length, 2, true) + r.da.map(function (x) { return c(H.sansPoint(x), 8); }).join('');
    }
    /** { raa: [lignes], ecartes } : un acte incomplet n'y figure jamais. */
    function officiels(l) { var bons = l.filter(function (y) { return !y.r.points.length && y.r.officiel.finess; }); return { raa: bons.map(function (y) { return ligneRaa(y.f, y.r); }), ecartes: l.length - bons.length }; }
    function controler(type, d, ctx) {
      var t = (ctx && ctx.maintenant) || Date.now(), cfg = (ctx && ctx.config) || {}, st = ctx && ctx.etat, df;
      if (type === 'RECUEIL_ACTE_RETRAIT') {
        if (!d.id && !d.agenda) throw new Error('Acte introuvable.');
        if (!H.texte(d.motif)) throw new Error('Indiquez le motif.');
        if (d.id && st && st.actes && !st.actes[d.id]) throw new Error('Cet acte a déjà été retiré.');
        return;
      }
      if (!d.patientId) throw new Error('Choisissez le patient.');
      if (type === 'RECUEIL_ACTE') {
        if (!d.id) throw new Error('Acte incomplet.');
        if (!H.options(cfg, d.service).ambulatoire) throw new Error('Ce service ne relève pas d’actes ambulatoires (réglage « Information médicale »).');
        if (!H.date(d.date)) throw new Error('Indiquez la date de l’acte.');
        if (d.date > H.jourDe(t)) throw new Error('Seul un acte réalisé se relève : la date ne peut pas être à venir.');
        df = defaut(d); if (df) throw new Error(df + '.');
      } else {
        if (!H.date(d.du) || d.du > H.jourDe(t)) throw new Error('Indiquez la date à partir de laquelle ce codage vaut.');
        var dp = H.lireCode(d.dp), da = H.lireCodes(d.da); df = dp || da.length ? H.defautDiagnostics(dp, da) : ''; if (df) throw new Error(df + '.');
        if (d.legal && !H.legalConnu(d.legal)) throw new Error('Mode légal de soins inconnu.');
        if (d.codePostal && !H.postal(d.codePostal)) throw new Error(H.AIDE_POSTAL);
      }
    }
    return { appliquer: appliquer, suivi: suivi, legalAu: legalAu, hospitalise: hospitalise, completer: completer, lignes: lignes, officiels: officiels, controler: controler, COLONNES: COLONNES };
  }
  return { FORMES: FORMES, NATURES: NATURES, LIEUX: LIEUX, MODALITES: MODALITES, CATEGORIES: CATEGORIES, SANS_LIEU: SANS_LIEU, GROUPES: GROUPES, MOTIFS_RETRAIT: MOTIFS_RETRAIT, ROLES: ROLES, AGENDA: AGENDA, trouver: trouver, defaut: defaut, creer: creer };
});
