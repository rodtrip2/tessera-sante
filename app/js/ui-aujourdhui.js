// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — page « Aujourd'hui » et recherche générale (0.26.4, lot A, décisions du porteur du 11 novembre 2026).
 *
 * « Aujourd'hui » : fenêtre ouverte à la connexion, qui regroupe Mon agenda du jour, Mes tâches à faire aujourd'hui
 * (ou en retard), ce que les modules demandent à l'agent et les salles qu'il a réservées ce jour. Chaque bloc mène à
 * son module ; rien n'est copié.
 * Recherche générale (bouton « Rechercher », Ctrl + K) : patients, événements, demandes, réservations, salles…
 * (éléments que l'agent pourrait rattacher à un message : ceux des modules dont il a la clé et de ses services),
 * messages, agents, contacts des Informations du service. Lecture à la volée, rien n'est enregistré.
 */
(function () {
  'use strict';
  var U = SIC.ui, h = U.h;
  function s() { return U.App.session; }
  function jourISO(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function minuit(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function hm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function aller(fenetre, onglet) { return function () { U.ouvrirFenetre(fenetre); if (onglet) { U.App.onglet = onglet; U.rendreContenu(); } }; }
  function bloc(titre, contenu, lien, libLien) {
    return h('section', { class: 'panneau aj-bloc' }, h('div', { class: 'barre' }, h('h2', { text: titre }), h('div', { class: 'espace' }),
      lien ? h('button', { class: 'btn petit', type: 'button', onclick: lien }, libLien || 'Ouvrir') : null), contenu);
  }

  /** Contenu d'un encart de module (0.125.0), déjà réduit par le socle (`SIC.modules.normaliserEncart`). */
  function contenuEncart(x) {
    return x.lignes.length ? h('ul', { class: 'liste-simple' }, x.lignes.map(function (l) {
      return h('li', { class: l.niveau === 'alerte' ? 'texte-bad' : '' }, h('b', { text: l.texte }), l.detail ? ' — ' + l.detail : '');
    })) : h('p', { class: 'muted', text: x.vide || 'Rien à signaler.' });
  }
  /** Encart d'un module dans un autre écran (fiche patient) : titre, contenu ; `valeur` peut être une promesse (module isolé). */
  function encart(m, valeur) {
    var zone = h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Lecture…' }));
    Promise.resolve(valeur).then(function (v) {
      var x = SIC.modules.normaliserEncart(v);
      U.vider(zone);
      zone.appendChild(x ? contenuEncart(x) : h('p', { class: 'muted', text: 'Rien à signaler.' }));
      if (x && x.titre) zone.insertBefore(h('p', {}, h('small', { class: 'muted', text: x.titre })), zone.firstChild);
    }, function (e) { U.vider(zone); zone.appendChild(h('p', { class: 'muted', text: 'Encart non lu : ' + e.message })); });
    return h('section', { class: 'pile encart-module' }, zone);
  }

  function vueAujourdhui() {
    // Disposition (0.126.0) : chaque bloc a un code ; le rappel des fonctions sans avis reste en tête, hors disposition
    var maintenant = Date.now(), auj = jourISO(maintenant), tete = [], cands = [];
    var blocs = { push: function (b) { tete.push(b); } };
    function ajout(code) { return { push: function (b) { cands.push({ code: code, el: b }); } }; }
    var d = new Date(maintenant);
    var titre = 'Aujourd’hui, ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    // Fonctions activées sans avis (13 novembre 2026) : rappel au cadre et à la direction seulement
    try { var rv = U.validations && U.validations.blocRappel(); if (rv) blocs.push(rv); } catch (e) { /* sans validations */ }
    // Mon agenda du jour
    try {
      var j = U.monJour ? U.monJour(maintenant) : null;
      if (j) ajout('agenda').push(bloc('Mon agenda', h('div', { class: 'pile' }, j.absent ? h('p', { class: 'info', text: 'Vous êtes noté(e) absent(e) aujourd’hui.' }) : null,
        j.taches.length ? h('div', { class: 'agenda-taches' }, j.taches) : null, j.elements.length ? j.elements : null,
        !j.taches.length && !j.elements.length ? h('p', { class: 'muted', text: 'Rien de prévu pour vous aujourd’hui dans l’agenda.' }) : null,
        j.alertes ? h('p', { class: 'muted', text: j.alertes + ' alerte' + (j.alertes > 1 ? 's' : '') + ' vous ' + (j.alertes > 1 ? 'sont adressées' : 'est adressée') + ' : voir Mon agenda.' }) : null), aller('agenda', 'mon-agenda'), 'Mon agenda'));
    } catch (e) { /* sans agenda */ }
    // Mes tâches
    try {
      if (U.mesTaches) {
        var ts = U.mesTaches.taches().filter(function (t) { return !t.fait; }), dues = ts.filter(function (t) { return t.echeance && t.echeance <= auj; });
        ajout('taches').push(bloc('Mes tâches', dues.length ? h('ul', { class: 'liste-simple' }, dues.map(function (t) {
          return h('li', { class: t.echeance < auj ? 'texte-bad' : '' }, h('b', { text: t.titre }), ' — ' + (t.echeance < auj ? 'en retard (' + t.echeance.split('-').reverse().join('/') + ')' : 'aujourd’hui' + (t.heure ? ' à ' + t.heure : '')));
        })) : h('p', { class: 'muted', text: ts.length ? 'Rien pour aujourd’hui ; ' + ts.length + ' tâche' + (ts.length > 1 ? 's' : '') + ' à faire plus tard ou sans date.' : 'Votre liste est vide.' }), aller('agenda', 'mes-taches'), 'Mes tâches'));
      }
    } catch (e) { /* sans liste */ }
    // Ce que les modules demandent (informations non traitées)
    try {
      var dm = U.mesTaches && U.mesTaches.demandes ? U.mesTaches.demandes() : [];
      ajout('attente').push((function (b) { b.classList.add('aj-large'); return b; })(bloc('Ce qui vous attend', dm.length ? h('ul', { class: 'mt-liste' }, dm.slice(0, 8).map(function (i) {
        return h('li', { class: 'mt-demande ' + (i.niveau || '') }, h('span', { class: 'ms-module ms-module-' + i.module, text: i.libModule }),
          h('div', { class: 'mt-corps' }, h('b', { text: i.titre }), i.detail ? h('small', { class: 'muted', text: i.detail }) : null),
          i.ouvrir ? h('button', { class: 'btn petit', type: 'button', onclick: function () { i.ouvrir(); } }, 'Ouvrir') : null);
      }).concat(dm.length > 8 ? [h('li', { class: 'muted', text: '… et ' + (dm.length - 8) + ' autre(s) : voir Mes tâches.' })] : [])) : h('p', { class: 'muted', text: 'Rien ne vous attend dans les modules.' }))));
    } catch (e) { /* sans informations */ }
    // Encarts des modules (emplacements, 0.125.0) : chacun avec ses propres données, ouvert à l'agent, permission accordée
    try {
      SIC.modules.encartsPour('aujourdhui', U.config(), function (id) { return s().ouvert(id); }).forEach(function (m) {
        try {
          var x = SIC.modules.normaliserEncart(m.interface.encarts.aujourdhui());
          if (x) ajout('module:' + m.id).push(bloc(x.titre || m.libelle, contenuEncart(x), aller(m.id), m.libelle));
        } catch (e) { /* encart illisible : ignoré */ }
      });
    } catch (e) { /* sans encarts */ }
    // Salles réservées ce jour
    try {
      if (U.salles && s().ouvert('salles')) {
        var l = U.salles.miennes(minuit(maintenant), minuit(maintenant) + 864e5);
        if (l.length) ajout('salles').push(bloc('Mes salles aujourd’hui', h('ul', { class: 'liste-simple' }, l.map(function (o) { return h('li', {}, h('b', { text: hm(o.debut) + '–' + hm(o.fin) }), ' ' + U.salles.nomSalle(o.salle) + ' — ' + o.titre + (o.etat ? ' (' + o.etat + ')' : '')); })), aller('salles', 'mes'), 'Salles'));
      }
    } catch (e) { /* sans salles */ }
    var D = SIC.disposition, r = D ? D.retenue(U.config(), U.App.service, (s().preferences || {}).aujourdhui) : null;
    var o = D ? D.ordonner(cands.map(function (x) { return x.code; }), r.disposition) : { visibles: cands.map(function (x) { return x.code; }), masques: [] };
    var parCode = {}; cands.forEach(function (x) { parCode[x.code] = x.el; });
    var blocsAffiches = tete.concat(o.visibles.map(function (c) { return parCode[c]; }));
    return h('div', { class: 'pile' }, h('div', { class: 'barre' }, h('h1', { text: titre }), h('div', { class: 'espace' }),
      D && !s().apercu ? h('button', { class: 'btn', type: 'button', onclick: function () { modaleDisposition(); } }, 'Disposer la page…') : null,
      h('button', { class: 'btn', type: 'button', onclick: function () { modaleRecherche(); } }, 'Rechercher… (Ctrl + K)')), h('div', { class: 'aj-grille' }, blocsAffiches),
      o.masques.length ? h('p', { class: 'muted', text: o.masques.length + ' bloc' + (o.masques.length > 1 ? 's masqués' : ' masqué') + ' : « Disposer la page… » pour l' + (o.masques.length > 1 ? 'es' : 'e') + ' réafficher.' }) : null);
  }

  // ------------------------------------------------------------ Disposition de la page (0.126.0)
  function nomModule(id) { var m = SIC.modules.obtenir(id); return m ? m.libelle : id; }
  /** Blocs que l'on peut disposer : ceux du socle, puis les encarts des modules ouverts (`ouvert`, permission accordée). */
  function blocsPossibles(ouvert) {
    var l = SIC.disposition.BLOCS.map(function (b) { return b.code; });
    try { SIC.modules.encartsPour('aujourdhui', U.config(), ouvert).forEach(function (m) { l.splice(l.indexOf('salles'), 0, 'module:' + m.id); }); } catch (e) { /* sans encarts */ }
    return l;
  }
  /**
   * Éditeur d'une disposition : liste des blocs, monter, descendre, afficher ou masquer. `depart` : disposition de départ ;
   * renvoie { el, valeur() }.
   */
  function editeurDisposition(possibles, depart) {
    var D = SIC.disposition, o = D.ordonner(possibles, depart), ordre = o.visibles.concat(o.masques), masques = o.masques.slice();
    var liste = h('ol', { class: 'liste-disposition' });
    function dessiner() {
      U.vider(liste);
      ordre.forEach(function (c, k) {
        var lib = D.libelle(c, nomModule), cb = h('input', { type: 'checkbox', checked: masques.indexOf(c) < 0, 'aria-label': 'Afficher « ' + lib + ' »', onchange: function () { masques = cb.checked ? masques.filter(function (x) { return x !== c; }) : masques.concat([c]); dessiner(); } });
        liste.appendChild(h('li', { class: masques.indexOf(c) >= 0 ? 'muted' : '' }, h('label', { class: 'case' }, cb, ' ' + lib), h('span', { class: 'espace' }),
          h('button', { class: 'btn petit icone-seule', type: 'button', title: 'Monter', 'aria-label': 'Monter « ' + lib + ' »', disabled: k === 0, onclick: function () { ordre = D.deplacer(ordre, c, -1); dessiner(); } }, '▲'),
          h('button', { class: 'btn petit icone-seule', type: 'button', title: 'Descendre', 'aria-label': 'Descendre « ' + lib + ' »', disabled: k === ordre.length - 1, onclick: function () { ordre = D.deplacer(ordre, c, 1); dessiner(); } }, '▼')));
      });
    }
    dessiner();
    return { el: liste, valeur: function () { return { ordre: ordre.slice(), masques: masques.slice() }; } };
  }
  /** Disposition propre à l'agent (préférence), à partir de celle qui s'applique. */
  function modaleDisposition() {
    var D = SIC.disposition, r = D.retenue(U.config(), U.App.service, (s().preferences || {}).aujourdhui);
    var ed = editeurDisposition(blocsPossibles(function (id) { return s().ouvert(id); }), r.disposition);
    var origine = { agent: 'votre propre disposition', service: 'la disposition du service, réglée par le cadre', etablissement: 'la disposition de l’établissement', tessera: 'l’ordre de Tessera' }[r.source];
    U.modale('Disposer la page « Aujourd’hui »', h('div', { class: 'pile' },
      h('p', { class: 'muted', text: 'Pour vous seul. En ce moment : ' + origine + '. Le rappel des fonctions activées sans avis reste en tête.' }), ed.el), [
      { texte: 'Annuler' },
      r.source === 'agent' ? { texte: 'Revenir à la disposition du service', action: async function () { await s().enregistrerPreference('aujourdhui', null); U.rendreContenu(); } } : null,
      { texte: 'Enregistrer', classe: 'primaire', action: async function () { await s().enregistrerPreference('aujourdhui', ed.valeur()); U.rendreContenu(); } }
    ].filter(Boolean));
  }
  /**
   * Réglage de la disposition par service (administration) : l'administrateur règle l'établissement (« * ») et chaque
   * service, le cadre ses services ; chaque agent peut ensuite la changer pour lui.
   */
  function panneauDisposition() {
    var D = SIC.disposition, admin = s().roles().indexOf('ADMIN') >= 0;
    var svs = (admin ? [{ code: '*', libelle: 'Tout l’établissement (par défaut)' }] : []).concat((admin ? U.tousServices() : U.services()).filter(function (x) { return x.code !== '*' && (admin || (s().compteEffectif().services || []).indexOf(x.code) >= 0); }));
    if (!svs.length) return null;
    var choix = h('select', { 'aria-label': 'Service' }, svs.map(function (x) { return h('option', { value: x.code, text: x.libelle }); }));
    var zone = h('div', {}), ed = null;
    function dessiner() {
      U.vider(zone);
      var l = D.lire(U.config()), dep = l[choix.value] || (choix.value !== '*' ? l['*'] : null);
      ed = editeurDisposition(blocsPossibles(null), dep);
      zone.appendChild(ed.el);
    }
    choix.addEventListener('change', dessiner);
    dessiner();
    return h('section', { class: 'panneau' }, h('h2', { text: 'Page « Aujourd’hui »' }),
      h('p', { class: 'muted', text: 'Ordre des blocs et blocs affichés par défaut' + (admin ? ', pour l’établissement puis service par service' : ' dans vos services') + '. Chaque agent peut ensuite disposer la page pour lui seul (bouton « Disposer la page… »). Un bloc vide ou sans objet pour l’agent n’est pas affiché.' }),
      h('label', {}, 'Service', choix), zone,
      U.boutonEnregistrer(async function () {
        var v = Object.assign({}, (U.config() || {}).aujourdhui || {});
        v[choix.value] = ed.valeur();
        await U.enregistrerConfig([['aujourdhui', v]]);
      }));
  }

  // ------------------------------------------------------------ Recherche générale
  /** Éléments cherchables ; `q` : texte, ou { rappel } (relance quand des titres de documents ont été déchiffrés). */
  function sources(q) {
    var res = [], texteQ = typeof q === 'string' ? q : '';
    try { if (U.messagerie && U.messagerie.elements) res = res.concat(U.messagerie.elements()); } catch (e) { /* sans éléments */ }
    try { if (U.messagerie && U.messagerie.chercher) res = res.concat(U.messagerie.chercher(texteQ)); } catch (e) { /* sans messages */ }
    try {
      ((s() && s().comptes) || []).filter(function (c) { return c.actif && c.id !== 'secours'; }).forEach(function (c) {
        res.push({ module: 'agents', libModule: 'Agent', titre: c.nom, detail: (c.roles || []).join(', ') + ((c.services || []).length ? ' — ' + c.services.map(U.libService).join(', ') : ''),
          ouvrir: U.equipe && s().ouvert('equipe') ? function () { U.equipe.contact(c.id, c.nom); } : U.messagerie && U.messagerie.peutEnvoyer && U.messagerie.peutEnvoyer() ? function () { U.messagerie.nouveau({ destinataires: ['agent|' + c.id] }); } : null,
          libOuvrir: U.equipe && s().ouvert('equipe') ? 'Coordonnées' : 'Écrire' });
      });
    } catch (e) { /* sans comptes */ }
    // Recherche partout (lot N, 14 novembre 2026) : documents, médecins et psychologues de la liste commune, retours, tâches
    try { if (U.documents && U.documents.rechercher) res = res.concat(U.documents.rechercher(q && q.rappel)); } catch (e) { /* sans documents */ }
    try {
      [[SIC.medecins, 'Médecin', 'liste'], [SIC.psychologues, 'Psychologue', 'psychologues']].forEach(function (x) {
        if (!x[0] || !(s().ouvert('suivi') || s().ouvert('patients'))) return;
        x[0].liste(U.config()).filter(function (m) { return !m.aConfirmer; }).forEach(function (m) {
          var fct = (x[0].FONCTIONS || {})[m.fonction] || x[1];
          res.push({ module: 'medecins', libModule: x[1], titre: m.nom, detail: [fct, m.services && m.services.length ? m.services.map(U.libService).join(', ') : 'tous les services'].join(' — '),
            ouvrir: m.compte && U.equipe && s().ouvert('equipe') ? function () { U.equipe.contact(m.compte, m.nom); } : s().ouvert('suivi') ? function () { U.ouvrirFenetre('suivi'); U.App.onglet = x[2]; U.rendreContenu(); } : null,
            libOuvrir: m.compte && U.equipe && s().ouvert('equipe') ? 'Coordonnées' : 'Ouvrir' });
        });
      });
    } catch (e) { /* sans liste commune */ }
    try {
      if (SIC.retours && s().ouvert('retours')) {
        var c = s().compteEffectif(), stR = s().etatModule('retours');
        SIC.retours.liste(stR, { agent: c.id, suivre: s().peut && s().peut('RETOUR_SUIVI'), tous: s().roles().indexOf('ADMIN') >= 0, services: U.services().map(function (x) { return x.code; }) }).forEach(function (r) {
          res.push({ module: 'retours', libModule: 'Retour', titre: SIC.retours.numero(r) + ' — ' + r.texte.slice(0, 80), detail: SIC.retours.NATURES[r.nature] + ' · ' + SIC.retours.ETATS[r.etat], ouvrir: function () { U.ouvrirFenetre('retours'); } });
        });
      }
    } catch (e) { /* sans retours */ }
    try {
      if (U.mesTaches && U.mesTaches.taches) U.mesTaches.taches().forEach(function (t) {
        res.push({ module: 'taches', libModule: 'Tâche', titre: t.titre, detail: (t.fait ? 'faite' : 'à faire') + (t.echeance ? ' · échéance ' + t.echeance.split('-').reverse().join('/') : ''), ouvrir: function () { U.ouvrirFenetre('agenda'); U.App.onglet = 'mes-taches'; U.rendreContenu(); } });
      });
    } catch (e) { /* sans tâches */ }
    try {
      if (U.infos && s().ouvert('infos')) ['*'].concat(U.services().map(function (x) { return x.code; })).forEach(function (sv) {
        U.infos.contacts(sv).forEach(function (c) { res.push({ module: 'infos', libModule: 'Contact', titre: c.nom + (c.numero ? ' — ' + c.numero : ''), detail: [c.fonction, c.rubrique].filter(Boolean).join(' · '), ouvrir: function () { U.ouvrirFenetre('infos'); U.App.onglet = 'annuaire'; U.rendreContenu(); } }); });
      });
    } catch (e) { /* sans contacts */ }
    return res;
  }
  function modaleRecherche() {
    var champ = h('input', { type: 'search', placeholder: 'Patient, événement, salle, message, document, agent, médecin, tâche…', 'aria-label': 'Rechercher dans Tessera', class: 'aj-recherche' });
    var zone = h('div', { class: 'pile aj-resultats', role: 'list' }), base = null, minuteur = null, relances = 0;
    function maj() {
      var q = champ.value.trim();
      U.vider(zone);
      if (q.length < 2) { zone.appendChild(h('p', { class: 'muted', text: 'Tapez au moins deux lettres. La recherche porte sur ce que vous pouvez consulter, dans vos services.' })); return; }
      // Une seule relance après le déchiffrement des titres de documents (un titre illisible ne relance pas sans fin)
      if (!base) base = sources({ rappel: function () { if (relances++) return; base = null; if (document.body.contains(champ)) maj(); } });
      var tous = base.concat(U.messagerie && U.messagerie.chercher ? U.messagerie.chercher(q) : []), vus = {};
      var l = tous.filter(function (x) { var k = x.module + '|' + x.titre + '|' + x.detail; if (vus[k]) return false; vus[k] = 1; return SIC.tri.correspond(x.titre + ' ' + x.detail + ' ' + x.libModule, q); });
      if (!l.length) { zone.appendChild(h('p', { class: 'muted', text: 'Aucun résultat.' })); return; }
      l.slice(0, 40).forEach(function (x) {
        zone.appendChild(h('div', { class: 'aj-resultat', role: 'listitem' }, h('span', { class: 'ms-module ms-module-' + x.module, text: x.libModule }),
          h('div', { class: 'mt-corps' }, h('b', { text: x.titre }), x.detail ? h('small', { class: 'muted', text: x.detail }) : null),
          x.ouvrir ? h('button', { class: 'btn petit', type: 'button', onclick: function () { var d = document.querySelector('dialog[open]'); if (d) d.dispatchEvent(new Event('cancel')); setTimeout(x.ouvrir, 0); } }, x.libOuvrir || 'Ouvrir') : null));
      });
      if (l.length > 40) zone.appendChild(h('p', { class: 'muted', text: (l.length - 40) + ' autre(s) résultat(s) : précisez la recherche.' }));
    }
    champ.addEventListener('input', function () { clearTimeout(minuteur); minuteur = setTimeout(maj, 150); });
    maj();
    U.modale('Rechercher', h('div', { class: 'pile' }, champ, zone), [{ texte: 'Fermer' }], { large: true, focus: champ });
  }

  U.vueAujourdhui = vueAujourdhui;
  U.encart = encart;
  U.dispositionAujourdhui = { panneau: panneauDisposition, modale: modaleDisposition };
  U.modaleRecherche = modaleRecherche;
  U.recherche = { sources: sources };
})();
