// SPDX-License-Identifier: EUPL-1.2
/*
 * Paramètres par groupes — interface (0.131.0, décision du porteur du 20 décembre 2026). Rangement : parametres.js.
 * Présentation de la fenêtre d'administration quand la barre par groupes est active : groupes à gauche, recherche, cartes,
 * page de détail. Les pages sont les rubriques existantes (ui.js, interface.admin des modules), avec les mêmes droits ;
 * un agent sans réglage à gérer n'y trouve que « Mes réglages » et « À propos ».
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.parametres, G = SIC.groupesBarre;
  var recherche = '';

  function s() { return U.App.session; }
  function titresPanneaux(noeuds) {
    return (noeuds || []).reduce(function (r, n) { return r.concat(Array.isArray(n) ? titresPanneaux(n) : n && n.querySelector && n.querySelector('h2') ? [n.querySelector('h2').textContent.trim()] : []); }, []);
  }
  /** Réglages personnels : ouvrent les fenêtres existantes (mot de passe, affichage, barre, page « Aujourd'hui »). */
  function pagesPerso() {
    var secours = s().utilisateur.id === 'secours';
    return [
      secours ? null : { titre: 'Mon mot de passe', description: 'Changer votre mot de passe, enregistrer vos clés de sécurité.', action: U.modaleMonMotDePasse },
      { titre: 'Affichage', description: 'Taille du texte, hauteur des lignes, position de la barre.', action: U.modaleAffichage },
      { titre: 'Thème clair ou sombre', description: 'Changer le thème de votre compte.', action: U.changerTheme },
      { titre: 'Ma barre', description: 'Ordre des groupes, groupes masqués, un bouton par module.', action: U.barreParGroupes.modale },
      U.dispositionAujourdhui ? { titre: 'Ma page « Aujourd’hui »', description: 'Ordre des blocs et blocs affichés.', action: U.dispositionAujourdhui.modale } : null
    ].filter(Boolean).map(function (p) { p.groupe = 'perso'; return p; });
  }
  /** Toutes les pages ouvertes à l'agent ; `onglets` : [[code, libellé]] visibles, `rubriques` : contenu de l'administration. */
  function pages(onglets, rubriques) {
    var res = pagesPerso();
    if (U.secours && U.secours.servicesActivables().length) res.push({ groupe: 'secours', titre: 'Activer ou arrêter le mode secours', description: 'Panne du DPI : pourquoi l’activer, ce que fait l’activation.', action: U.secours.modale });
    if (U.secours && U.secours.servicesBilan().length) res.push({ groupe: 'secours', titre: 'Exercices de panne', description: 'Dernier exercice de chaque service, bilan, prochain à prévoir.', action: U.secours.exercices });
    onglets.forEach(function (o) {
      var code = o[0], m = /^cadre-(.+)$/.exec(code), mod = m && SIC.modules.obtenir(m[1]);
      var liste = code === 'admin' ? rubriques.general : /^admin-/.test(code) ? rubriques[code.slice(6)] : null;
      if (liste) liste.forEach(function (x) { res.push({ onglet: code, sous: x[0], titre: P.titre(code, x[0], x[1]), contenu: x[2], panneaux: titresPanneaux(x[2]) }); });
      else res.push({ onglet: code, titre: o[1], description: { groupes: 'Groupes pour la messagerie, les documents et les tâches.', validations: 'Fonctions soumises à avis, rangées par interlocuteur.', usage: 'Utilisation des modules, sans donnée nominative.', journal: 'Saisies, corrections et annulations.' }[code] || (mod ? 'Réglages de vos services.' : '') });
    });
    if (!res.some(function (p) { return p.sous === 'apropos'; })) res.push({ groupe: 'apropos', titre: 'À propos de Tessera', description: 'Version, licence, vitesse d’ouverture.', action: function () { U.apropos.modale(); } });
    return res;
  }
  /** Place d'un module dans les Paramètres : son premier groupe de la barre ; seul, en haut ou dans le menu : son propre groupe. */
  function placeModule(id) {
    var m = SIC.modules.obtenir(id), d = G.retenue(U.config(), '*', null), l = m ? G.placesDe(m, d.modules) : [];
    var g = l.filter(function (p) { return G.GROUPES.some(function (x) { return x.code === p.groupe; }); })[0];
    return l[0] && l[0].groupe !== 'menu' && (l[0].groupe === 'seul' || !g) ? 'seul:' + id : g ? g.groupe : 'autres';
  }
  function places() {
    var gs = G.GROUPES.map(function (g) { return { code: g.code, libelle: g.libelle }; }), k = gs.map(function (g) { return g.code; }).indexOf('equipe');
    var seuls = SIC.modules.liste().filter(function (m) { return placeModule(m.id) === 'seul:' + m.id; }).map(function (m) { return { code: 'seul:' + m.id, libelle: m.libelle }; });
    return gs.slice(0, k).concat(seuls, gs.slice(k));
  }

  function allerGroupe(g) {
    recherche = ''; U.App.groupeParametres = g.code;
    if (g.pages.length === 1 && !g.pages[0].action) return allerPage(g, g.pages[0]);
    U.App.onglet = 'parametres';
    U.rendreContenu();
  }
  function allerPage(g, p, panneau) {
    if (p.action) return p.action();
    recherche = ''; U.App.groupeParametres = g.code; U.App.onglet = p.onglet;
    if (p.sous) { U.App.sousOngletAdmin = p.sous; try { localStorage.setItem('sic-admin', p.sous); } catch (e) { /* stockage indisponible */ } }
    U.rendreContenu();
    if (panneau) montrerPanneau(panneau);
  }
  /** Panneau trouvé par la recherche : déplié et amené à l'écran. */
  function montrerPanneau(titre) {
    var x = Array.prototype.filter.call(document.querySelectorAll('.parametres-page .panneau'), function (n) { var t = n.querySelector('h2'); return t && t.textContent.trim() === titre; })[0];
    if (!x) return;
    if (x.classList.contains('replie')) U.deplier(x);
    x.scrollIntoView({ block: 'start' });
  }
  function carte(g, p, panneau) {
    var detail = panneau ? 'dans « ' + p.titre + ' »' : p.description || (p.panneaux && p.panneaux.length > 1 ? p.panneaux.join(' · ') : '');
    return h('button', { type: 'button', class: 'parametres-carte', onclick: function () { allerPage(g, p, panneau); } },
      h('b', { text: panneau || p.titre }), detail ? h('small', { class: 'muted', text: detail }) : null, recherche ? h('small', { class: 'muted', text: g.libelle }) : null);
  }

  /** `o` : { onglets (visibles), rubriques, vue() (contenu d'un onglet qui n'a pas de rubriques) }. */
  function vue(o) {
    var groupes = P.ranger(pages(o.onglets, o.rubriques), places(), placeModule);
    var ici = U.App.onglet === 'parametres' ? null : P.trouver(groupes, U.App.onglet, U.App.sousOngletAdmin);
    if (ici && ici.page.sous) U.App.sousOngletAdmin = ici.page.sous;
    var groupe = ici ? ici.groupe : groupes.filter(function (g) { return g.code === U.App.groupeParametres; })[0] || groupes[0];
    U.App.groupeParametres = groupe.code;
    var champ = h('input', { type: 'search', value: recherche, placeholder: 'Rechercher un réglage', 'aria-label': 'Rechercher un réglage' });
    var zone = h('div', { class: 'parametres-page pile' });
    function cartes(l) { return h('div', { class: 'parametres-cartes' }, l); }
    function dessiner() {
      U.vider(zone);
      if (recherche.trim()) {
        var l = P.chercher(groupes, recherche, SIC.tri.correspond);
        zone.appendChild(h('h1', { text: 'Recherche : ' + recherche.trim() }));
        zone.appendChild(l.length ? cartes(l.map(function (x) { return carte(x.groupe, x.page, x.panneau); })) : h('p', { class: 'muted', text: 'Aucun réglage ne correspond.' }));
        return;
      }
      if (!ici) { zone.appendChild(h('h1', { text: groupe.libelle })); zone.appendChild(cartes(groupe.pages.map(function (p) { return carte(groupe, p); }))); return; }
      if (groupe.pages.length > 1) zone.appendChild(h('nav', { class: 'parametres-chemin', 'aria-label': 'Chemin' }, h('button', { type: 'button', class: 'lien', onclick: function () { allerGroupe(groupe); } }, groupe.libelle), h('span', { 'aria-hidden': 'true', text: ' › ' }), h('span', { 'aria-current': 'page', text: ici.page.titre })));
      if (!ici.page.contenu) { zone.appendChild(o.vue()); return; }
      zone.appendChild(h('h1', { text: ici.page.titre }));
      var cmd = U.replierPanneaux(ici.page.contenu, 'admin|' + U.App.onglet + '|' + ici.page.sous, 2);
      zone.appendChild(h('div', { class: 'contenu-sous-onglet' }, cmd, ici.page.contenu));
    }
    champ.addEventListener('input', function () { recherche = champ.value; dessiner(); });
    dessiner();
    function bloc(section, titre) {
      var l = groupes.filter(function (g) { return g.section === section; });
      return l.length ? h('div', { class: 'parametres-section', role: 'group', 'aria-label': titre }, h('span', { class: 'parametres-section-titre', text: titre }), l.map(function (g) {
        return h('button', { type: 'button', 'aria-current': g.code === groupe.code ? 'page' : null, onclick: function () { allerGroupe(g); } }, g.libelle);
      })) : null;
    }
    // Petit écran : la colonne des groupes devient une liste déroulante
    var choix = h('select', { class: 'parametres-choix', 'aria-label': 'Groupe de réglages', onchange: function () { allerGroupe(groupes.filter(function (g) { return g.code === choix.value; })[0]); } },
      groupes.map(function (g) { return h('option', { value: g.code, text: g.libelle, selected: g.code === groupe.code }); }));
    return h('div', { class: 'parametres' }, h('div', { class: 'parametres-colonne' }, champ, choix, h('nav', { class: 'parametres-groupes', 'aria-label': 'Groupes de réglages' }, bloc('tessera', 'Tessera'), bloc('modules', 'Réglages des modules'))), zone);
  }

  U.parametres = { vue: vue };
})();
