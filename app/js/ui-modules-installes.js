// SPDX-License-Identifier: EUPL-1.2
/*
 * Administration → Modules installés (0.115.0) : modules livrés avec Tessera (auteur, version, ce qu'ils fournissent et
 * ce dont ils dépendent) et modules ajoutés par l'établissement (approbation par l'administrateur, empreintes,
 * état du chargement). Logique : modules-etablissement.js, charte-modules.js.
 * 0.120.0 : fiche de déclaration (module.json) ; permissions accordées ou refusées une à une par l'administrateur, comme
 * sur un téléphone (permissions.js) ; dépendances affichées en clair ; module suspendu si une permission obligatoire
 * n'est pas accordée.
 * 0.121.0 : cadre isolé par défaut pour les modules de l'établissement (code gardé avec l'approbation), essai isolé
 * avant l'approbation, incidents et réactivation (ui-cadres-isoles.js).
 * 0.129.0 : comparaison au catalogue des modules (catalogue.js) : la liste « catalogue.json », téléchargée avec les
 * fichiers, dit si le module est référencé (relu par le projet), modifié, retiré ou absent du catalogue.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, ME = SIC.modulesEtablissement, V = SIC.validations, PM = SIC.permissions, CT = SIC.catalogue;
  var catalogueLu = null; // liste du catalogue choisie pendant la session (jamais enregistrée)

  function s() { return U.App.session; }
  function admin() { return !!s() && s().roles().indexOf('ADMIN') >= 0; }
  function cfg() { return U.config(); }
  function jour(iso) { return iso ? new Date(Date.parse(iso)).toLocaleDateString('fr-FR') : ''; }

  function tableauLivres() {
    var mods = SIC.modules.liste().filter(function (m) { return !m.etablissement; });
    return h('div', { class: 'table-wrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Module', 'Version', 'Auteur', 'Fournit', 'Dépend de'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
      h('tbody', {}, mods.map(function (m) {
        return h('tr', {}, h('td', {}, U.icone ? U.icone(m.id) : null, ' ' + m.libelle), h('td', { text: m.version }), h('td', { text: m.auteur || 'Projet Tessera Santé' }),
          h('td', { text: m.fournitures.map(function (f) { return (f.libelle || f.nom) + ' (v' + f.version + ')'; }).join(', ') || '—' }),
          h('td', { text: m.besoins.map(function (b) { return b.fourniture + ' v' + b.version + (b.obligatoire ? '' : ' (facultatif)'); }).join(', ') || '—' }));
      }))));
  }

  function etatModule(id) {
    if (!V.actif(cfg(), ME.FONCTION)) return { classe: '', texte: 'Non chargé : fonction désactivée (onglet Validations)' };
    var r = ME.resultat(id);
    if (r && r.etat === 'charge' && SIC.modules.suspendu(id, cfg())) return { classe: 'warn', texte: 'Suspendu : permission obligatoire non accordée ou module requis absent' };
    if (r && r.etat === 'charge') return { classe: 'ok', texte: 'Chargé' };
    if (r && r.etat === 'refuse') return { classe: 'warn', texte: 'Refusé : ' + r.texte };
    return { classe: '', texte: 'Chargé à la prochaine connexion' };
  }

  var ETATS = { accordee: ['ok', 'Accordée'], refusee: ['bad', 'Refusée'], 'a-decider': ['warn', 'À décider'] };
  /** Dépendances en clair : version du socle, modules requis (présents ou non), données lues. */
  function blocDependances(f) {
    var d = f.dependances, vs = SIC.VERSION || '';
    var socleOk = !vs || SIC.modules.comparerVersions(d.socle, vs) <= 0;
    return h('div', { class: 'pile' },
      h('h4', { text: 'Dépendances' }),
      h('ul', { class: 'liste-simple' },
        h('li', {}, 'Tessera ' + d.socle + ' ou plus récent ', h('span', { class: 'badge ' + (socleOk ? 'ok' : 'bad'), text: socleOk ? 'installé : ' + vs : 'version installée trop ancienne : ' + vs })),
        d.modules.map(function (x) {
          var m = SIC.modules.obtenir(x.id), ok = !!m && SIC.modules.comparerVersions(m.version, x.version) >= 0;
          return h('li', {}, 'Module ' + (m ? m.libelle : x.id) + ' ' + x.version + ' ou plus récent' + (x.obligatoire ? '' : ' (facultatif)') + ' : ' + x.raison + ' ', h('span', { class: 'badge ' + (ok ? 'ok' : x.obligatoire ? 'bad' : 'warn'), text: ok ? 'présent' : 'absent' }));
        }),
        h('li', { class: 'muted', text: d.donnees.length ? 'Données lues chez d’autres modules : voir les permissions « Lire … ».' : 'Ne lit aucune donnée d’un autre module.' }),
        (d.actions || []).length ? h('li', { class: 'muted', text: 'Formulaires d’autres modules proposés préremplis (validés par l’agent) : voir les permissions « Proposer … ».' }) : null),
      f.fournit.length ? h('p', { class: 'muted', text: 'Fournit aux autres modules : ' + f.fournit.map(function (x) { return x.nom + ' (v' + x.version + ')'; }).join(', ') + '.' }) : null,
      SIC.permissions.avertissements(f).map(function (t) { return h('p', { class: 'alerte', role: 'note', text: t }); }));
  }
  /**
   * Permissions demandées, rangées par niveau, avec leur raison. `cases` (facultatif) : { id → case à cocher } pour
   * l'approbation ou la modification ; sans cases, l'état de chaque permission est affiché.
   */
  function blocPermissions(perms, cases) {
    var parNiveau = {};
    perms.forEach(function (p) { (parNiveau[p.niveau] = parNiveau[p.niveau] || []).push(p); });
    return h('div', { class: 'pile' },
      h('h4', { text: 'Permissions demandées' }),
      perms.length ? Object.keys(PM.NIVEAUX).filter(function (n) { return parNiveau[n]; }).map(function (n) {
        return h('div', {}, h('p', {}, h('b', { text: PM.NIVEAUX[n] })), h('ul', { class: 'liste-simple' }, parNiveau[n].map(function (p) {
          var tete = p.libelle + (p.obligatoire ? ' (obligatoire)' : '');
          if (cases) return h('li', {}, h('label', { class: 'case' }, cases[p.id], h('span', {}, h('b', { text: tete }), p.nouvelle ? ' ' : null, p.nouvelle ? h('span', { class: 'badge warn', text: 'Nouvelle' }) : null, h('br'), h('small', { class: 'muted', text: 'Raison donnée : ' + p.raison }))));
          var e = ETATS[p.etat] || ETATS['a-decider'];
          return h('li', {}, h('span', { class: 'badge ' + e[0], text: e[1] }), ' ', h('b', { text: tete }), h('br'), h('small', { class: 'muted', text: 'Raison donnée : ' + p.raison }));
        })));
      }) : h('p', { class: 'muted', text: 'Aucune permission demandée.' }),
      h('p', { class: 'muted', text: 'Aucune permission ne permet de : ' + PM.IMPOSSIBLES.join(' ; ') + '.' }));
  }
  /** Cases à cocher des permissions : obligatoires cochées et figées ; facultatives selon la décision précédente. */
  function casesPermissions(perms, decision) {
    var cases = {};
    perms.forEach(function (p) {
      var avant = decision ? decision.accordees.indexOf(p.id) >= 0 : false;
      p.nouvelle = !!decision && decision.accordees.indexOf(p.id) < 0 && decision.refusees.indexOf(p.id) < 0;
      cases[p.id] = h('input', { type: 'checkbox', 'aria-label': p.libelle });
      cases[p.id].checked = p.obligatoire || avant;
      if (p.obligatoire) cases[p.id].disabled = true;
    });
    return cases;
  }
  function lireCases(perms, cases) {
    return { accordees: perms.filter(function (p) { return cases[p.id].checked; }).map(function (p) { return p.id; }),
      refusees: perms.filter(function (p) { return !cases[p.id].checked; }).map(function (p) { return p.id; }) };
  }
  async function enregistrerAccords(id, choix) {
    var moi = s().compteEffectif() || {};
    await s().enregistrer('CONFIG', { cle: 'permissionsModules', valeur: PM.ecrire(cfg(), id, choix.accordees, choix.refusees, moi.nom || '') });
  }
  function modalePermissions(id, f) {
    var sit = PM.situation(cfg(), f, id, false), perms = sit.permissions, cases = casesPermissions(perms, sit.decision);
    perms.forEach(function (p) { if (p.obligatoire) cases[p.id].disabled = false; });
    return U.modale('Permissions du module « ' + f.libelle + ' »', h('div', { class: 'pile' },
      h('p', { text: 'Cochez ce que vous accordez au module. Une permission facultative refusée masque la fonction qui en dépend ; une permission obligatoire retirée suspend le module. Chaque changement est inscrit au journal.' }),
      blocPermissions(perms, cases)), [
      { texte: 'Annuler' },
      { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var choix = lireCases(perms, cases);
        if (perms.some(function (p) { return p.obligatoire && choix.refusees.indexOf(p.id) >= 0; }) && !(await U.confirmer('Une permission obligatoire est retirée : le module « ' + f.libelle + ' » sera suspendu (masqué, données conservées). Continuer ?'))) return false;
        await enregistrerAccords(id, choix);
        U.toast('Permissions enregistrées.'); U.rendreContenu();
      } }
    ]);
  }

  /** Incidents signalés par le cadre isolé du module, et réactivation après une suspension. */
  function blocIncidents(id, m) {
    var tous = SIC.cadres ? SIC.cadres.incidents(id) : [], bloquant = SIC.cadresIsoles.incidentBloquant(tous, id, m.reactiveLe || m.le);
    if (!tous.length) return m.isole ? h('p', { class: 'muted', text: 'Aucun incident signalé.' }) : null;
    var j = function (iso) { return new Date(Date.parse(iso)).toLocaleString('fr-FR'); };
    return h('div', { class: 'pile' },
      h('h4', { text: 'Incidents signalés (' + tous.length + ')' }),
      bloquant ? h('p', { class: 'alerte', text: 'Module suspendu depuis le ' + j(bloquant.at) + ' : ' + (SIC.cadresIsoles.NATURES[bloquant.data.nature] || bloquant.data.nature).toLowerCase() + '.' }) : null,
      h('ul', { class: 'liste-simple' }, tous.slice(-5).reverse().map(function (e) {
        return h('li', { class: e.data.grave ? 'alerte' : 'muted', text: j(e.at) + ' — ' + s().nomAuteur(e.by) + ' — ' + (SIC.cadresIsoles.NATURES[e.data.nature] || e.data.nature) + (e.data.detail ? ' (' + e.data.detail + ')' : '') });
      })),
      bloquant && admin() ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: async function () {
        if (!(await U.confirmer('Réactiver le module « ' + m.libelle + ' » ? Il sera relancé à la prochaine connexion ; un nouvel incident le suspendra de nouveau.'))) return;
        await s().enregistrer('CONFIG', { cle: 'modulesEtablissement', valeur: ME.reactiver(cfg(), id) });
        U.toast('Module réactivé : relancé à la prochaine connexion.'); U.rendreContenu();
      } }, 'Réactiver le module')) : null);
  }

  function carteApprouve(id, m) {
    var e = etatModule(id);
    return h('section', { class: 'panneau' },
      h('div', { class: 'barre' }, h('h3', { text: m.libelle + (m.version ? ' ' + m.version : '') + ' (' + id + ')' }), h('div', { class: 'espace' }), h('span', { class: 'badge ' + e.classe, text: e.texte })),
      h('p', { text: 'Auteur : ' + (m.auteur || 'non indiqué') + ' ; licence : ' + (m.licence || 'non indiquée') + '. Approuvé le ' + jour(m.le) + ' par ' + (m.par || '?') + (m.reference ? ' (référence : ' + m.reference + ')' : '') + '.' }),
      ligneCatalogue(catalogueLu ? CT.situation(catalogueLu, m.fiche.identifiant, m.fichiers) : null),
      h('p', {}, h('span', { class: 'badge ' + (m.isole ? 'ok' : 'warn'), text: m.isole ? 'Cadre isolé' : 'Dans la page (sans isolement)' }), ' ', m.isole
        ? 'Permissions imposées par le navigateur ; code gardé avec l’approbation.'
        : 'Chargé depuis le dossier de sa version ; permissions vérifiées par le socle et à la relecture.'),
      blocIncidents(id, m),
      h('p', { class: 'muted', text: 'Identifiant unique : ' + m.fiche.identifiant + (m.fiche.depot ? ' ; dépôt : ' + m.fiche.depot : '') + '.' }),
      blocPermissions(PM.situation(cfg(), m.fiche, id, false).permissions), blocDependances(m.fiche),
      h('ul', { class: 'liste-simple' }, m.fichiers.map(function (f) { return h('li', {}, h('code', { text: ME.adresse(id, m.version, f.nom) }), ' — ', h('code', { text: f.integrite })); })),
      m.isole ? null : h('p', { class: 'muted', text: 'Une nouvelle version se dépose dans son propre dossier (« modules-etablissement\\' + id + '\\<version>\\ ») : la version ' + m.version + ' reste en service jusqu’à l’approbation de la suivante.' }),
      admin() ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: function () { modalePermissions(id, m.fiche); } }, 'Modifier les permissions'),
        h('button', { class: 'btn petit', type: 'button', onclick: modaleApprouver }, 'Approuver une nouvelle version'), h('button', { class: 'btn petit', type: 'button', onclick: async function () {
        if (!(await U.confirmer('Retirer l’approbation du module « ' + m.libelle + ' » ? Il ne sera plus chargé à la prochaine connexion ; ses données sont conservées.'))) return;
        await s().enregistrer('CONFIG', { cle: 'modulesEtablissement', valeur: ME.retirer(cfg(), id) });
        U.toast('Approbation retirée.'); U.rendreContenu();
      } }, 'Retirer l’approbation')) : null);
  }

  var CLASSES_CATALOGUE = { reference: 'info', retire: 'alerte', differente: 'alerte', absent: 'muted' };
  function ligneCatalogue(sit) {
    if (!sit) return h('p', { class: 'muted', text: 'Non comparé au catalogue des modules : sans comparaison, sa relecture relève de l’établissement.' });
    return h('p', { class: CLASSES_CATALOGUE[sit.etat], role: sit.etat === 'reference' || sit.etat === 'absent' ? null : 'note', text: sit.texte });
  }

  /** Sépare la liste du catalogue (« catalogue.json ») des fichiers du module. */
  function separerCatalogue(lus) {
    var cat = null, autres = [];
    lus.forEach(function (f) { if (f.nom === 'catalogue.json') cat = CT.lire(f.texte); else autres.push(f); });
    return { catalogue: cat, fichiers: autres };
  }

  function modaleCatalogue() {
    var choix = h('input', { type: 'file', accept: '.json', 'aria-label': 'Liste du catalogue' });
    var zone = h('div', { class: 'pile' });
    choix.onchange = async function () {
      U.vider(zone);
      try {
        var f = (choix.files || [])[0]; if (!f) return;
        var cat = CT.lire(await f.text());
        catalogueLu = cat;
        zone.appendChild(h('p', { class: 'info', text: cat.nom + (cat.misAJour ? ', mis à jour le ' + jour(cat.misAJour) : '') + ' : ' + cat.modules.length + ' module(s).' + (cat.ecartees ? ' ' + cat.ecartees + ' entrée(s) mal formée(s) ou non gratuite(s) écartée(s).' : '') }));
      } catch (e) { catalogueLu = null; zone.appendChild(h('p', { class: 'alerte', text: e.message })); }
    };
    return U.modale('Comparer au catalogue des modules', h('div', { class: 'pile' },
      h('p', { text: 'Choisissez la liste « catalogue.json » téléchargée depuis la page du catalogue des modules de Tessera Santé. Elle est lue sur ce poste, gardée le temps de la session et jamais enregistrée : Tessera ne se connecte pas au catalogue.' }),
      h('p', { class: 'muted', text: 'Le catalogue ne référence que des modules gratuits, sous licence libre, relus par le projet. Chaque module approuvé indique ensuite s’il est référencé, modifié, retiré ou absent du catalogue.' }),
      h('label', {}, 'Liste du catalogue', choix), zone), [
      { texte: 'Fermer', classe: 'primaire', action: function () { U.rendreContenu(); } }
    ], { focus: choix });
  }

  async function lireFichiers(liste) {
    var res = [];
    for (var i = 0; i < liste.length; i++) {
      var f = liste[i], octets = await f.arrayBuffer();
      res.push({ nom: f.name, texte: new TextDecoder().decode(octets), integrite: await ME.empreinte(octets) });
    }
    return res;
  }

  function modaleApprouver() {
    var choix = h('input', { type: 'file', multiple: true, accept: '.js,.json', 'aria-label': 'Fichiers du module' });
    var perms = [], cases = {};
    var zone = h('div', { class: 'pile' });
    var reference = h('input', { type: 'text', maxlength: 300, placeholder: 'Ex. : avis du responsable de la sécurité informatique du 2 février 2027', 'aria-label': 'Référence de la relecture' });
    var analyse = null;
    var isole = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Exécuter dans un cadre isolé' });
    var avisIsole = h('p', { class: 'muted' });
    function majIsole() {
      avisIsole.textContent = isole.checked
        ? 'Cadre isolé : le module ne peut ni lire les clés, les comptes ou les autres modules, ni se connecter au réseau ; ses permissions sont imposées par le navigateur et toute tentative de dépassement est inscrite au journal. Son code est gardé avec l’approbation : aucun fichier n’est à déposer sur le serveur.'
        : 'Sans isolement : le module s’exécute dans la page de Tessera, avec les mêmes possibilités techniques que le socle. À réserver à un module relu ligne à ligne ; ses fichiers doivent être déposés par le service informatique dans « modules-etablissement\\<identifiant>\\<version>\\ ».';
      avisIsole.className = isole.checked ? 'muted' : 'alerte';
    }
    isole.onchange = majIsole; majIsole();
    choix.onchange = async function () {
      zone.textContent = ''; analyse = null; perms = []; cases = {};
      try {
        var sep = separerCatalogue(await lireFichiers(Array.prototype.slice.call(choix.files || [])));
        if (sep.catalogue) catalogueLu = sep.catalogue;
        var a = ME.analyser(sep.fichiers, SIC.charteModules);
        if (a.id && SIC.modules.obtenir(a.id) && !SIC.modules.obtenir(a.id).etablissement) a.erreurs.push({ fichier: '', ligne: 0, texte: 'identifiant déjà pris par un module livré : ' + a.id });
        analyse = a;
        var avant = a.id && ME.approuves(cfg())[a.id];
        if (avant && avant.version !== a.declaration.version) zone.appendChild(h('p', { class: 'info', text: 'Nouvelle version de « ' + avant.libelle + ' » : la version ' + avant.version + ', approuvée aujourd’hui, reste en service jusqu’à la prochaine connexion.' + (avant.isole ? '' : ' Ensuite, le dossier « ' + avant.version + ' » peut être supprimé par le service informatique, ou gardé pour pouvoir y revenir (en le réapprouvant).') }));
        zone.appendChild(h('p', {}, h('b', { text: (a.declaration.libelle || a.id || '?') + (a.declaration.version ? ' ' + a.declaration.version : '') }), ' — auteur : ' + (a.declaration.auteur || 'non indiqué') + ', licence : ' + (a.declaration.licence || 'non indiquée')));
        zone.appendChild(a.erreurs.length
          ? h('div', { class: 'alerte' }, h('p', { text: a.erreurs.length + ' règle(s) non respectée(s) : le module ne peut pas être approuvé.' }), h('ul', {}, a.erreurs.map(function (x) { return h('li', { text: x.fichier + (x.ligne ? ' ligne ' + x.ligne : '') + ' : ' + x.texte }); })))
          : h('p', { class: 'info', text: 'Règles de forme respectées. Le module reste à relire avant d’être utilisé sur des données réelles.' }));
        if (a.fiche) {
          var sit = PM.situation(cfg(), a.fiche, a.id, false);
          perms = sit.permissions; cases = casesPermissions(perms, sit.decision);
          zone.appendChild(h('p', { class: 'muted', text: 'Identifiant unique : ' + a.fiche.identifiant + '. Une permission obligatoire refusée empêche l’installation ; une permission facultative refusée masque la fonction qui en dépend.' }));
          zone.appendChild(blocPermissions(perms, cases));
          zone.appendChild(blocDependances(a.fiche));
        }
        zone.appendChild(h('ul', { class: 'liste-simple' }, a.fichiers.map(function (f) { return h('li', {}, h('code', { text: f.nom }), ' — ', h('code', { text: f.integrite })); })));
        if (a.fiche) zone.appendChild(ligneCatalogue(catalogueLu ? CT.situation(catalogueLu, a.fiche.identifiant, a.fichiers) : null));
        if (a.fiche && SIC.cadres) {
          var zoneEssai = h('div', { class: 'pile' }), incidents = h('ul', { class: 'liste-simple' });
          zone.appendChild(h('div', { class: 'actions gauche' }, h('button', { class: 'btn petit', type: 'button', onclick: async function (ev) {
            ev.currentTarget.disabled = true;
            zoneEssai.appendChild(h('p', { class: 'muted', text: 'Essai : le module tourne dans un cadre isolé, avec un service et un agent fictifs ; rien n’est enregistré.' }));
            zoneEssai.appendChild(incidents);
            var barre = h('div', { class: 'essai-vues' }), bilan = h('ul', { class: 'liste-simple' });
            zoneEssai.appendChild(barre); zoneEssai.appendChild(bilan);
            try {
              var es = await SIC.cadres.essayer(zoneEssai, a, function (inc) { incidents.appendChild(h('li', { class: inc.grave ? 'alerte' : 'muted', text: 'Incident : ' + (SIC.cadresIsoles.NATURES[inc.nature] || inc.nature) + (inc.detail ? ' (' + inc.detail + ')' : '') + (inc.grave ? ' : le module serait suspendu.' : '.') })); });
              // Parcours de l'essai (0.122.0) : chaque écran et onglet d'administration du module, puis ce qu'il fournirait au socle
              if (es.vues.length > 1) es.vues.forEach(function (v) { barre.appendChild(h('button', { class: 'btn petit', type: 'button', onclick: function () { es.afficher(v.code); } }, v.libelle)); });
              var bil = function () {
                U.vider(bilan);
                es.fournitures().forEach(function (f) { bilan.appendChild(h('li', { text: 'Donnée fournie aux autres modules : ' + f.libelle + ' (' + f.nombre + ' élément(s) pour le service d’essai).' })); });
                bilan.appendChild(h('li', { text: 'Jeu de formation : ' + es.formation() + ' saisie(s) fictive(s).' }));
                var en = es.encarts();
                bilan.appendChild(h('li', { text: en.lieux.length ? 'Encarts : ' + en.lieux.map(function (l) { return l === 'aujourdhui' ? '« Aujourd’hui »' : 'fiche du patient'; }).join(', ') + (en.aujourdhui ? ' ; « Aujourd’hui » : ' + (en.aujourdhui.titre || '') + ' (' + en.aujourdhui.lignes.length + ' ligne(s))' : '') + '.' : 'Encarts : aucun.' }));
                bilan.appendChild(h('li', { text: es.droitAcces ? 'Droit d’accès : le module fournit ses lignes à l’export des données d’un patient.' : 'Droit d’accès : le module ne déclare aucune donnée concernant un patient.' }));
              };
              bil();
              barre.appendChild(h('button', { class: 'btn petit', type: 'button', onclick: bil }, 'Actualiser le bilan'));
            }
            catch (e) { zoneEssai.appendChild(h('p', { class: 'alerte', text: 'Essai impossible : ' + e.message })); }
          } }, 'Essayer dans un cadre isolé')));
          zone.appendChild(zoneEssai);
        }
      } catch (e) { zone.appendChild(h('p', { class: 'alerte', text: 'Lecture impossible : ' + e.message })); }
    };
    var contenu = h('div', { class: 'pile' },
      h('p', { text: 'Choisissez les fichiers du module (« module.json », sa fiche de déclaration, « module-<identifiant>.js » et, s’il y en a une, « ui-<identifiant>.js »), tels que l’éditeur du module les a fournis. Ils sont lus sur ce poste, sans être exécutés. Pour un module du catalogue, ajoutez la liste « catalogue.json » : Tessera compare les empreintes.' }),
      h('label', {}, 'Fichiers', choix), zone,
      h('label', { class: 'case' }, isole, h('span', { text: 'Exécuter dans un cadre isolé (recommandé)' })), avisIsole,
      h('label', {}, 'Référence de la relecture (facultative)', reference));
    return U.modale('Approuver un module de l’établissement', contenu, [
      { texte: 'Annuler' },
      { texte: 'Approuver', classe: 'primaire', action: async function () {
        if (!analyse || !analyse.id) throw new Error('Choisissez les fichiers du module.');
        if (analyse.erreurs.length) throw new Error('Le module ne respecte pas les règles : il ne peut pas être approuvé.');
        var moi = s().compteEffectif() || {};
        var entree = Object.assign({}, analyse.declaration, { isole: isole.checked, code: isole.checked ? analyse.fichiers.map(function (f) { return { nom: f.nom, texte: f.texte }; }) : null, fiche: analyse.fiche, fichiers: analyse.fichiers.map(function (f) { return { nom: f.nom, integrite: f.integrite }; }), le: new Date().toISOString(), par: moi.nom || '', reference: reference.value.trim() });
        var valeur = ME.approuver(cfg(), analyse.id, entree), accords = lireCases(perms, cases);
        await s().enregistrer('CONFIG', { cle: 'modulesEtablissement', valeur: valeur });
        await enregistrerAccords(analyse.id, accords);
        U.toast('Module approuvé : la version ' + analyse.declaration.version + ' sera chargée à la prochaine connexion.');
      } }
    ], { focus: choix });
  }

  function vue() {
    var a = ME.approuves(cfg()), ids = Object.keys(a), actif = V.actif(cfg(), ME.FONCTION);
    return h('div', { class: 'pile' },
      h('h1', { text: 'Modules installés' }),
      h('section', { class: 'panneau' }, h('h2', { text: 'Modules livrés avec Tessera' }),
        h('p', { class: 'muted', text: 'Relus et publiés par le projet Tessera Santé ; activés service par service dans les réglages généraux.' }), tableauLivres()),
      h('section', { class: 'panneau' },
        h('div', { class: 'barre' }, h('h2', { text: 'Modules ajoutés par l’établissement' }), h('div', { class: 'espace' }),
          h('button', { class: 'btn', type: 'button', onclick: modaleCatalogue }, 'Comparer au catalogue…'),
          admin() ? h('button', { class: 'btn primaire', type: 'button', onclick: modaleApprouver }, '+ Approuver un module') : null),
        h('p', { class: actif ? 'muted' : 'alerte', text: actif
          ? 'Fonction activée : les modules approuvés sont lancés après la connexion, chacun dans un cadre isolé sauf choix contraire de l’administrateur, seulement avec le code approuvé.'
          : 'Fonction désactivée (onglet Validations : responsable de la sécurité informatique, service informatique) : aucun module de l’établissement n’est chargé.' }),
        h('p', { class: 'muted', text: 'Module isolé (par défaut) : son code est gardé avec l’approbation, rien n’est à déposer sur le serveur. Module sans isolement : le service informatique pose les fichiers de chaque version dans son propre dossier, « modules-etablissement\\<identifiant>\\<version>\\ », à côté du dossier « app ». Règles et démarche : guide du développeur de modules (docs/modules.md).' }),
        ids.length ? h('div', { class: 'pile' }, ids.map(function (id) { return carteApprouve(id, a[id]); })) : h('p', { class: 'muted', text: 'Aucun module approuvé.' })));
  }

  /** Après la connexion : charge les modules approuvés, puis relit les journaux s'il en est arrivé de nouveaux. */
  async function chargerApresConnexion() {
    var ss = s();
    if (!ss || !ss.etat) return;   // mode formation compris (0.122.0) : approbations reprises dans le jeu de formation
    try { if (await ME.charger(cfg())) await ss.modulesAjoutes(); } catch (e) { /* refus gardés dans l'écran « Modules installés » */ }
  }

  U.modulesInstalles = { vue: vue, chargerApresConnexion: chargerApresConnexion };
})();
