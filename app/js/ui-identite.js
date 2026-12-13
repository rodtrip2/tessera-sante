// SPDX-License-Identifier: EUPL-1.2
/*
 * Identité des patients — interface (lot ANS-4, 0.102.0 ; décisions du porteur du 13 décembre 2026). Règles : identite.js.
 * - `U.libPatient(fiche, { court })` : libellé du patient, selon le réglage d'affichage (habituel ou RNIV) ;
 * - `U.badgesIdentite(fiche, homonymes)` : identité douteuse, fictive, provisoire, homonyme ;
 * - `U.panneauDoublonsIdentite(fiches)` : fiches aux mêmes traits d'identité et aux IPP différents ;
 * - `U.identite.champs(fiche, attributs)` : champs d'identité de la fiche (prénom utilisé, lieu de naissance, statut…) ;
 * - rubrique « Identité des patients » de l'onglet Patients de l'administration : affichage, création des fiches.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, ID = SIC.identite;

  function cfg() { return U.config(); }
  function libPatient(f, o) { return ID.libelle(f, Object.assign({ config: cfg() }, o || {})); }

  function badgesIdentite(f, homonymes) {
    var b = [];
    ID.attributs(f).forEach(function (a) { b.push(h('span', { class: 'badge bad', title: a.code === 'douteuse' ? 'Identité douteuse : vérifier l’identité avant tout acte (RNIV).' : 'Identité fictive (anonymat demandé, situation particulière).', text: a.libelle })); });
    if (f && f.statutIdentite === 'provisoire') b.push(h('span', { class: 'badge warn', title: ID.AIDE_STATUTS.provisoire, text: 'identité provisoire' }));
    if (homonymes && homonymes.length) {
      var fs = (U.st() && U.st().patients) || {};
      b.push(h('span', { class: 'badge warn', title: 'Homonyme dans le service : ' + homonymes.map(function (id) { return fs[id] ? libPatient(fs[id], { court: true }) : id; }).join(', ') + '. Vérifier l’identité (nom de naissance, date de naissance) avant tout acte.', text: 'homonyme' }));
    }
    return b.length ? h('span', { class: 'badges-identite' }, b.map(function (x) { return [' ', x]; })) : null;
  }

  function panneauDoublonsIdentite(fiches) {
    var paires = ID.doublonsTraits(fiches || []);
    if (!paires.length) return null;
    var fusion = U.cas && U.cas.modaleFusion && U.App.session.peut('FUSION');
    return h('section', { class: 'panneau' }, h('h2', { text: 'Doublons possibles (identité)' }),
      h('ul', { class: 'vigilance' }, paires.map(function (x) {
        return h('li', {}, h('b', { text: libPatient(x.a) + (x.a.ipp ? ' (IPP ' + x.a.ipp + ')' : '') }), ' et ', h('b', { text: libPatient(x.b) + (x.b.ipp ? ' (IPP ' + x.b.ipp + ')' : '') }), ' : ' + x.raison + '. ',
          fusion ? h('button', { class: 'btn petit', type: 'button', onclick: function () { U.cas.modaleFusion(x.a); } }, 'Fusionner…') : null);
      })),
      h('small', { class: 'muted', text: 'Deux fiches aux mêmes nom de naissance, premier prénom de naissance et date de naissance (et même sexe et lieu de naissance quand ils sont connus) désignent peut-être le même patient. À vérifier avec le bureau des entrées ou la cellule d’identitovigilance ; la fusion est réservée au cadre de santé.' }));
  }

  /**
   * Champs d'identité ajoutés à la fiche (ANS-4) : prénom utilisé, lieu de naissance, statut, douteuse, fictive.
   * `dis` : attributs de désactivation (lecture seule). Retourne { prenomUtilise, lieuNaissance, statut, lignes, lire() }.
   */
  function champs(f, dis) {
    f = f || {};
    var prenomUtilise = h('input', Object.assign({ type: 'text', maxlength: 60, value: f.prenomUtilise || '', placeholder: 'si différent du premier prénom de naissance' }, dis || {}));
    var lieuNaissance = h('input', Object.assign({ type: 'text', maxlength: 80, value: f.lieuNaissance || '', placeholder: 'commune ou pays (facultatif)' }, dis || {}));
    var statut = h('select', Object.assign({ 'aria-label': 'Statut de l’identité' }, dis || {}), [['', '— Non renseigné —']].concat(Object.keys(ID.STATUTS).map(function (k) { return [k, ID.STATUTS[k]]; }))
      .map(function (x) { return h('option', { value: x[0], text: x[1], title: ID.AIDE_STATUTS[x[0]] || '', selected: (f.statutIdentite || '') === x[0] }); }));
    var aide = h('small', { class: 'muted' });
    function majAide() { aide.textContent = ID.AIDE_STATUTS[statut.value] || 'Statut tenu par le bureau des entrées dans le dossier patient informatisé (DPI) : à reprendre tel quel. Le matricule INS n’est pas gardé dans Tessera.'; }
    statut.addEventListener('change', majAide); majAide();
    var douteuse = h('input', Object.assign({ type: 'checkbox', checked: !!f.identiteDouteuse }, dis || {}));
    var fictive = h('input', Object.assign({ type: 'checkbox', checked: !!f.identiteFictive }, dis || {}));
    return {
      prenomUtilise: prenomUtilise, lieuNaissance: lieuNaissance, statut: statut,
      lignes: [h('div', { class: 'grille-2' }, h('label', {}, 'Statut de l’identité', statut, aide),
        h('div', { class: 'pile serre' }, h('label', { class: 'case' }, douteuse, h('span', { text: 'Identité douteuse (à vérifier)' })), h('label', { class: 'case' }, fictive, h('span', { text: 'Identité fictive (anonymat)' }))))],
      lire: function () {
        return [['prenomUtilise', SIC.importPatients ? SIC.importPatients.prenomAffiche(prenomUtilise.value) : prenomUtilise.value.trim()], ['lieuNaissance', lieuNaissance.value.trim()], ['statutIdentite', statut.value],
          ['identiteDouteuse', douteuse.checked], ['identiteFictive', fictive.checked]];
      }
    };
  }

  // ------------------------------------------------------------ Administration : rubrique « Identité des patients »
  function panneau() {
    var o = ID.options(cfg());
    var rniv = h('input', { type: 'checkbox', checked: o.affichageRniv });
    var creation = h('select', { 'aria-label': 'Création des fiches patient' }, Object.keys(ID.CREATIONS).map(function (k) { return h('option', { value: k, text: ID.CREATIONS[k], selected: o.creation === k }); }));
    return h('section', { class: 'panneau' }, h('h2', { text: 'Identité des patients' }),
      h('p', { class: 'muted', text: 'Règles du référentiel national d’identitovigilance (RNIV). Le prénom de la fiche est le premier prénom de naissance ; le prénom utilisé, le lieu de naissance et le statut de l’identité (provisoire, récupérée, validée, qualifiée) s’y ajoutent. Le matricule INS (identifiant national de santé) n’est pas gardé dans Tessera.' }),
      h('label', { class: 'case' }, rniv, h('span', { text: 'Afficher les patients selon le RNIV : NOM DE NAISSANCE Prénom, date de naissance, sexe, puis nom et prénom utilisés' })),
      h('small', { class: 'muted', text: 'Désactivé par défaut (affichage habituel : nom d’usage et prénom). Recommandé ; l’Agenda garde ses initiales. À valider avec la cellule d’identitovigilance de l’établissement.' }),
      h('label', {}, 'Création des fiches patient', creation),
      h('small', { class: 'muted', text: 'Libre : comme avant. IPP obligatoire : une fiche (y compris depuis le module Isolement et contention) ne se crée qu’avec l’IPP du dossier patient informatisé. Import seulement : les fiches ne se créent que par l’import de la liste du DPI ; les boutons de création sont masqués.' }),
      U.boutonEnregistrer(async function () {
        await U.enregistrerConfig([['identitePatients', ID.normaliser({ affichageRniv: rniv.checked, creation: creation.value })]]);
      }));
  }

  // ------------------------------------------------------------ Branchement
  var ct = SIC.modules.obtenir('patients'), itf = ct.interface || {};
  var adm0 = itf.admin || {}, ong0 = adm0.onglets;
  itf.admin = Object.assign({}, adm0, { onglets: function (f) { return [['identite', 'Identité des patients', [panneau()]]].concat(ong0 ? ong0(f) : []); } });
  ct.interface = itf;
  U.libPatient = libPatient;
  U.badgesIdentite = badgesIdentite;
  U.panneauDoublonsIdentite = panneauDoublonsIdentite;
  U.identite = { champs: champs, panneau: panneau, creationLibre: function () { return ID.creationLibre(cfg()); }, ippObligatoire: function () { return ID.ippObligatoire(cfg()); } };
})();
