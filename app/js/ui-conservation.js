// SPDX-License-Identifier: EUPL-1.2
/*
 * Conservation des données et effacement des données échues — interface (lot ANS-5, 0.103.0 ; décisions du porteur du
 * 13 décembre 2026). Règles : conservation.js ; effacement : session.js (`donneesEchues`, `effacerEchues`,
 * `Session.ouvrirArchiveEffacement`).
 * Rubrique « Conservation des données » de l'onglet Patients de l'administration : durées, données échues, effacement
 * (fonction « effacement-donnees » de l'onglet Validations, livrée désactivée), ouverture d'une archive.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, CV = SIC.conservation;

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function actif() { return !!(SIC.validations && SIC.validations.actif(cfg(), CV.FONCTION)); }
  function jour(t) { return t === Infinity ? 'en cours' : t ? new Date(t).toLocaleDateString('fr-FR') : '—'; }
  function libPatient(f, id) { return f ? (U.libPatient ? U.libPatient(f) : ((f.nom || '?') + ' ' + (f.prenom || '')).trim()) + (f.ipp ? ' (IPP ' + f.ipp + ')' : '') : id; }
  function lireFichierJSON(input) {
    return new Promise(function (ok, ko) {
      var f = input.files[0];
      if (!f) return ko(new Error('Choisissez un fichier.'));
      var r = new FileReader();
      r.onload = function () { try { ok(JSON.parse(r.result)); } catch (e) { ko(new Error('Fichier illisible : ce n’est pas une archive de Tessera.')); } };
      r.onerror = function () { ko(new Error('Lecture du fichier impossible.')); };
      r.readAsText(f);
    });
  }

  function champAns(v, libelle) {
    return h('input', { type: 'number', min: 1, max: CV.MAX_ANS, step: 1, value: v || '', placeholder: 'non fixée', class: 'champ-court', 'aria-label': libelle });
  }

  function panneau() {
    var o = CV.options(cfg());
    var pAns = champAns(o.patientsAns, 'Durée de conservation des données des patients (années)');
    var rAns = champAns(o.registreAns, 'Durée de conservation du registre d’isolement et de contention (années)');
    var zone = h('div', { class: 'pile' });

    async function chercher() {
      U.vider(zone);
      var r = s().donneesEchues();
      if (!r.fixee) { zone.appendChild(h('p', { class: 'muted', text: 'Aucune durée n’est fixée pour les données des patients : rien n’est échu.' })); return; }
      if (!r.patients.length) { zone.appendChild(h('p', { class: 'muted', text: 'Aucune donnée échue.' })); return; }
      var p = r.plan;
      zone.appendChild(h('p', { text: r.patients.length + ' patient(s) échu(s) : ' + p.saisies + ' saisie(s) à effacer' + (p.reecrire.length ? ', dont ' + p.reecrire.length + ' lot(s) d’import réécrit(s) sans eux' : '') + '.' }));
      if (p.gardees.length) zone.appendChild(h('p', { class: 'muted', text: p.gardees.length + ' saisie(s) qui concernent aussi un patient non échu sont gardées (par exemple un élément d’agenda partagé).' }));
      zone.appendChild(h('div', { class: 'table-wrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['Patient', 'Dernière activité', 'Registre', 'Durée appliquée'].map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, r.patients.map(function (x) {
          return h('tr', {}, h('td', { text: libPatient(x.fiche, x.id) }), h('td', { text: jour(x.derniere) }), h('td', { text: x.avecMesure ? 'mesure(s) au registre' : '—' }), h('td', { text: CV.libAns(x.duree) }));
        })))));
      if (!actif()) { zone.appendChild(h('p', { class: 'muted', text: 'L’effacement est désactivé : il s’active dans l’onglet « Validations » (délégué à la protection des données, responsable de la sécurité informatique, direction juridique).' })); return; }
      zone.appendChild(h('div', { class: 'actions gauche' }, h('button', { class: 'btn danger', type: 'button', onclick: async function (ev) {
        var b = ev.currentTarget;
        if (!await SIC.ui.confirmer('Effacer les données de ' + r.patients.length + ' patient(s) (' + p.saisies + ' saisie(s)) ?\n\nUne archive chiffrée est d’abord écrite dans le dossier des exports ; son code d’ouverture ne sera affiché qu’une fois. Les fichiers sont ensuite supprimés du partage : l’action est irréversible (hors sauvegardes).')) return;
        b.disabled = true;
        try {
          var res = await s().effacerEchues({ attendu: p.saisies });
          U.modale('Données échues effacées', h('div', { class: 'pile' },
            h('p', { text: res.patients + ' patient(s), ' + res.saisies + ' saisie(s) effacée(s) ; ' + res.fichiers + ' fichier(s) supprimé(s)' + (res.reecrits ? ', ' + res.reecrits + ' lot(s) réécrit(s)' : '') + '. L’effacement est inscrit au journal.' }),
            h('p', { text: 'Archive : ' + res.archive }),
            h('p', { text: 'Code d’ouverture de l’archive (affiché une seule fois) :' }), h('div', { class: 'code-secours', text: res.code }),
            h('p', { class: 'muted', text: 'Notez ce code et gardez-le sous scellé, à part de l’archive, selon la procédure d’archivage de l’établissement. Sans lui, l’archive ne peut pas être relue. Les sauvegardes, le miroir robocopy et l’historique du coffre gardent leurs copies jusqu’à leur propre rotation.' })), [{ texte: 'J’ai noté le code', classe: 'primaire' }]);
          U.vider(zone);
        } catch (e) { SIC.ui.alerte(e.message); } finally { b.disabled = false; }
      } }, 'Effacer les données échues…')));
    }

    var fichier = h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 'Archive d’effacement' });
    var code = h('input', { type: 'text', autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX', 'aria-label': 'Code d’ouverture de l’archive' });
    var zoneArchive = h('div', { class: 'pile' });
    async function ouvrir() {
      U.vider(zoneArchive);
      try {
        var a = await SIC.Session.ouvrirArchiveEffacement(await lireFichierJSON(fichier), code.value);
        var r = CV.resumeArchive(a), fiches = {};
        if (SIC.patients && a.journaux && a.journaux.patients) { try { fiches = SIC.patients.reduire(a.journaux.patients).fiches; } catch (e) { fiches = {}; } }
        zoneArchive.appendChild(h('p', { text: 'Archive du ' + (r.creeLe ? new Date(r.creeLe).toLocaleString('fr-FR') : '?') + ' (' + r.par + ') : ' + r.patients + ' patient(s) ; ' + Object.keys(r.saisies).map(function (k) { return r.saisies[k] + ' saisie(s) ' + k; }).join(', ') + '.' }));
        zoneArchive.appendChild(h('ul', {}, (a.patients || []).map(function (id) {
          var f = fiches[id], sj = (f && f.sejours) || [];
          return h('li', { text: libPatient(f, id) + (sj.length ? ' — séjours : ' + sj.map(function (x) { return (x.entree || '?') + ' → ' + (x.sortie || '?'); }).join(', ') : '') });
        })));
      } catch (e) { zoneArchive.appendChild(h('p', { class: 'erreur', text: e.message })); }
    }

    return h('section', { class: 'panneau' }, h('h2', { text: 'Conservation des données' }),
      h('p', { class: 'muted', text: 'Durées fixées par l’établissement avec son délégué à la protection des données (DPO, référent RGPD), à inscrire au registre des traitements. Laissez vide : durée non fixée, rien n’est signalé ni effacé.' }),
      h('div', { class: 'grille-2' },
        h('label', {}, 'Données des patients (années, depuis leur dernière activité : sortie, fin de mesure, dernière saisie)', pAns),
        h('label', {}, 'Registre d’isolement et de contention (années, depuis la fin de la dernière mesure)', rAns)),
      h('small', { class: 'muted', text: 'Un patient qui a eu une mesure d’isolement ou de contention n’est échu qu’une fois les deux durées passées ; sans durée pour le registre, il n’est jamais échu. Un séjour ou une mesure en cours retient toujours le patient.' }),
      U.boutonEnregistrer(async function () {
        var v = { patientsAns: +pAns.value || 0, registreAns: +rAns.value || 0 };
        [pAns, rAns].forEach(function (c) { if (c.value && !(+c.value >= 1 && +c.value <= CV.MAX_ANS)) throw new Error('Durée : de 1 à ' + CV.MAX_ANS + ' ans, ou vide (non fixée).'); });
        await U.enregistrerConfig([['conservation', CV.normaliser(v)]]);
      }),
      h('h3', { text: 'Données échues' }),
      h('p', { class: 'muted', text: 'Effacement ' + (actif() ? 'activé' : 'désactivé (onglet « Validations »)') + '. L’administrateur lance l’effacement à la main, après cette liste ; une archive chiffrée est écrite avant, et l’effacement est inscrit au journal.' }),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: chercher }, 'Rechercher les données échues')), zone,
      h('h3', { text: 'Ouvrir une archive d’effacement' }),
      h('div', { class: 'actions gauche' }, h('label', {}, 'Archive (fichier .json du dossier des exports, « archives-effacement »)', fichier), h('label', {}, 'Code d’ouverture', code),
        h('button', { class: 'btn', type: 'button', onclick: ouvrir }, 'Ouvrir')), zoneArchive);
  }

  // ------------------------------------------------------------ Branchement : onglet Patients de l'administration
  var ct = SIC.modules.obtenir('patients'), itf = ct.interface || {};
  var adm0 = itf.admin || {}, ong0 = adm0.onglets;
  itf.admin = Object.assign({}, adm0, { onglets: function (f) { return (ong0 ? ong0(f) : []).concat([['conservation', 'Conservation des données', [panneau()]]]); } });
  ct.interface = itf;
  U.conservation = { panneau: panneau };
})();
