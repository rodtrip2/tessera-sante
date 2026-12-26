// SPDX-License-Identifier: EUPL-1.2
/*
 * Barre par groupes (0.130.0, décision du porteur du 20 décembre 2026, première étape du report de la maquette) : la barre
 * montre des groupes (Unité, Équipe, Logistique…), dont les modules sont les onglets, au lieu d'un bouton par module.
 *
 * Chaque module déclare sa place dans son contrat (`groupes`) : [{ groupe, rang, libelle, onglets }]. Un module peut être
 * dans plusieurs groupes, en entier ou en partie (`onglets` : codes des onglets montrés dans ce groupe). Places à part :
 * « seul » (bouton propre dans la barre), « entete » (icône fixe en haut de l'écran), « menu » (menu « Plus » de l'agent).
 * Un module qui ne déclare rien rejoint le groupe de son thème, ou « Autres modules ».
 *
 * Réglage commun `groupesBarre` (journal du socle) : { active (oui par défaut depuis la 0.167.0,
 * demande du porteur du 26 décembre 2026 ; un établissement qui l'a désactivée la garde désactivée), dispositions: { '*' | <service>:
 * { ordre: [codes], masques: [codes], modules: { <module>: [places] } } } } ; l'administrateur règle tout, le cadre la
 * disposition de ses services. Préférence de l'agent `groupesBarre` : { mode: 'groupes' | 'modules', ordre, masques },
 * pour lui seul. « Aujourd'hui » reste en tête et l'administration en dernier : ni déplaçables ni masquables.
 * Les droits ne changent pas : un groupe ne montre que les modules et les onglets déjà ouverts à l'agent.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).groupesBarre = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // « secours » (0.135.0) : présent seulement pendant un incident et la reprise qui suit, toujours en tête, jamais masqué
  var SECOURS = { code: 'secours', libelle: 'Secours du DPI', dessin: ['M12 3l9.5 17h-19z', 'M12 10v4', 'M12 17v.5'] };
  var GROUPES = [
    { code: 'agenda', libelle: 'Agenda', dessin: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18', 'M8 3v4', 'M16 3v4'] },
    { code: 'documents', libelle: 'Mes documents', dessin: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'] },
    { code: 'unite', libelle: 'Unité', dessin: ['M3 18V6', 'M3 14h18v4', 'M21 14v-2a3 3 0 0 0-3-3h-7v5', 'M7 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'] },
    { code: 'patient', libelle: 'Patient', dessin: ['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M5 21v-1a7 7 0 0 1 14 0v1', 'M12 15v4', 'M10 17h4'] },
    { code: 'equipe', libelle: 'Équipe', dessin: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M2.5 20v-1a6 6 0 0 1 6-6h1a6 6 0 0 1 6 6v1', 'M17 11a3 3 0 1 0 0-6', 'M18 14a5 5 0 0 1 3.5 4.8V20'] },
    { code: 'logistique', libelle: 'Logistique', dessin: ['M2 6h12v10H2z', 'M14 10h4l4 3v3h-8z', 'M6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M17.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'] },
    { code: 'qualite', libelle: 'Qualité', dessin: ['M12 3l8 3v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6z', 'M8.5 12l2.5 2.5 4.5-5'] },
    { code: 'autres', libelle: 'Autres modules', dessin: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'] }
  ];
  // Rang d'un module qui a son propre bouton : entre le patient et l'équipe
  var APRES_PATIENT = 3;
  var A_PART = [
    { code: 'seul', libelle: 'Bouton à part' }, { code: 'entete', libelle: 'En haut de l’écran' }, { code: 'menu', libelle: 'Menu « Plus »' }
  ];
  var PLACES = [SECOURS.code].concat(GROUPES.map(function (g) { return g.code; })).concat(A_PART.map(function (p) { return p.code; }));
  var PAR_THEME = { soins: 'unite', organisation: 'logistique', equipe: 'equipe' };
  var MOTIF_MODULE = /^[a-z][a-z0-9-]{1,30}$/, MOTIF_SERVICE = /^[A-Za-z0-9 _-]{1,40}$/, MOTIF_ONGLET = /^[a-z][a-z0-9-]{0,30}$/;
  var FIXES = ['aujourdhui', 'admin'], MAX = 60;

  function objet(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function uniques(l, ok) {
    var vus = {};
    return (Array.isArray(l) ? l : []).filter(function (c) { return typeof c === 'string' && ok(c) && !vus[c] && (vus[c] = true); }).slice(0, MAX);
  }
  /** Code d'un groupe de la barre : groupe connu, ou « seul:<module> ». */
  function codeGroupe(c) { return GROUPES.some(function (g) { return g.code === c; }) || (c.slice(0, 5) === 'seul:' && MOTIF_MODULE.test(c.slice(5))); }
  function place(c) { return PLACES.indexOf(c) >= 0; }

  /** Contrôle de `groupes` dans un contrat : texte de l'erreur, ou '' ; `codes` : onglets du module. */
  function refus(l, codes) {
    if (!Array.isArray(l) || !l.length) return 'groupes de la barre : liste attendue.';
    for (var i = 0; i < l.length; i++) {
      var x = l[i];
      if (!x || !place(x.groupe)) return 'groupe de la barre inconnu (' + PLACES.join(', ') + ').';
      if (x.libelle !== undefined && (typeof x.libelle !== 'string' || !x.libelle.trim() || x.libelle.length > 60)) return 'groupe « ' + x.groupe + ' » : libellé de 60 caractères au plus.';
      if (x.onglets !== undefined && (!Array.isArray(x.onglets) || !x.onglets.length || x.onglets.some(function (o) { return !MOTIF_ONGLET.test(String(o)) || (o !== 'journal' && codes.indexOf(o) < 0); }))) return 'groupe « ' + x.groupe + ' » : onglets du module attendus.';
    }
    return '';
  }

  /** Disposition validée à la lecture ; null si elle ne change rien. */
  function normaliser(x) {
    x = objet(x);
    var r = { ordre: uniques(x.ordre, codeGroupe), masques: uniques(x.masques, codeGroupe), modules: {} }, m = objet(x.modules);
    Object.keys(m).slice(0, 200).forEach(function (id) { var l = MOTIF_MODULE.test(id) ? uniques(m[id], place) : []; if (l.length) r.modules[id] = l; });
    return r.ordre.length || r.masques.length || Object.keys(r.modules).length ? r : null;
  }
  /** Réglage commun lu et validé : { active, dispositions: { '*' | service } }. */
  function options(config) {
    var v = objet(config && config.groupesBarre), d = objet(v.dispositions), res = {};
    Object.keys(d).forEach(function (k) { var n = normaliser(d[k]); if (n && (k === '*' || MOTIF_SERVICE.test(k))) res[k] = n; });
    return { active: v.active !== false, dispositions: res };
  }
  /** Préférence de l'agent, validée : { mode: '' | 'groupes' | 'modules', ordre, masques, propre (a-t-il sa disposition ?) }. */
  function preference(perso) {
    var p = objet(perso), n = normaliser({ ordre: p.ordre, masques: p.masques });
    return { mode: p.mode === 'groupes' || p.mode === 'modules' ? p.mode : '', ordre: n ? n.ordre : [], masques: n ? n.masques : [], propre: !!n };
  }
  /** La barre par groupes s'applique-t-elle à l'agent ? Son choix, sinon le réglage de l'établissement. */
  function active(config, perso) {
    var m = preference(perso).mode;
    return m ? m === 'groupes' : options(config).active;
  }
  /**
   * Disposition qui s'applique. Ordre et groupes masqués : ceux de l'agent, sinon du service, sinon de l'établissement ;
   * place des modules : celle de l'établissement, remplacée module par module par celle du service.
   */
  function retenue(config, service, perso) {
    var d = options(config).dispositions, e = d['*'] || null, s = service && service !== '*' ? d[service] || null : null, p = preference(perso);
    var a = p.propre ? p : s && (s.ordre.length || s.masques.length) ? s : e;
    return {
      source: p.propre ? 'agent' : s ? 'service' : e ? 'etablissement' : 'tessera',
      ordre: a ? a.ordre : [], masques: a ? a.masques : [],
      modules: Object.assign({}, e ? e.modules : {}, s ? s.modules : {})
    };
  }

  /** Places déclarées par un module ; à défaut, le groupe de son thème, sinon « Autres modules ». */
  function declarees(m) {
    var l = m && Array.isArray(m.groupes) ? m.groupes.filter(function (x) { return x && place(x.groupe); }) : [];
    return l.length ? l : [{ groupe: (m && PAR_THEME[m.theme]) || 'autres' }];
  }
  /** Places d'un module selon la disposition : celles qu'elle nomme (avec le détail déclaré s'il existe), sinon les siennes. */
  function placesDe(m, modules) {
    var d = declarees(m), v = m && objet(modules)[m.id];
    if (!v || !v.length) return d;
    return v.reduce(function (r, c) { var l = d.filter(function (x) { return x.groupe === c; }); return r.concat(l.length ? l : [{ groupe: c }]); }, []);
  }

  /**
   * Barre de l'agent. `o` : { disposition (retenue), fenetres: [{ id, libelle }] ouvertes à l'agent, module(id) → contrat,
   * permis(id, onglet) → l'onglet lui est-il ouvert ? }. Renvoie { groupes: [{ code, libelle, module, entrees: [{ cle,
   * module, libelle, onglets }], masque, fixe }], entete: [id], menu: [id] } ; un groupe sans rien à montrer est absent.
   */
  function construire(o) {
    var d = o.disposition || { ordre: [], masques: [], modules: {} }, parCode = {}, entete = [], menu = [], n = 0;
    var base = [SECOURS].concat(GROUPES).map(function (g, i) { return parCode[g.code] = { code: g.code, libelle: g.libelle, module: null, entrees: [], rang: i - 1 }; });   // rang de GROUPES, Secours avant
    (o.fenetres || []).forEach(function (f) {
      if (FIXES.indexOf(f.id) >= 0) return;
      placesDe(o.module ? o.module(f.id) || { id: f.id } : { id: f.id }, d.modules).forEach(function (p) {
        if (p.groupe === 'entete') { if (entete.indexOf(f.id) < 0) entete.push(f.id); return; }
        if (p.groupe === 'menu') { if (menu.indexOf(f.id) < 0) menu.push(f.id); return; }
        var onglets = p.onglets ? p.onglets.filter(function (x) { return !o.permis || o.permis(f.id, x); }) : null;
        if (onglets && !onglets.some(function (x) { return x !== 'journal'; })) return;   // rien d'ouvert à l'agent dans cette partie du module
        var g = p.groupe === 'seul' ? parCode['seul:' + f.id] : parCode[p.groupe];
        if (!g) base.push(g = parCode['seul:' + f.id] = { code: 'seul:' + f.id, libelle: f.libelle, module: f.id, entrees: [], rang: APRES_PATIENT + 0.5 });
        g.entrees.push({ cle: f.id + (p.onglets ? ':' + p.onglets[0] : ''), module: f.id, libelle: p.libelle || f.libelle, onglets: onglets, rang: p.rang > 0 ? p.rang : 100, n: n++ });
      });
    });
    var rang = {};
    d.ordre.forEach(function (c, i) { rang[c] = i; });
    var groupes = base.filter(function (g) { return g.entrees.length; }).map(function (g, i) { return { g: g, i: i }; })
      .sort(function (a, b) {
        var ra = rang[a.g.code] !== undefined ? rang[a.g.code] : MAX + a.g.rang, rb = rang[b.g.code] !== undefined ? rang[b.g.code] : MAX + b.g.rang;
        return ra - rb || a.i - b.i;
      }).map(function (x) {
        return { code: x.g.code, libelle: x.g.libelle, module: x.g.module, masque: x.g.code !== SECOURS.code && d.masques.indexOf(x.g.code) >= 0, fixe: x.g.code === SECOURS.code,
          entrees: x.g.entrees.sort(function (a, b) { return a.rang - b.rang || a.n - b.n; }).map(function (e) { return { cle: e.cle, module: e.module, libelle: e.libelle, onglets: e.onglets }; }) };
      });
    function fixe(id) {
      return (o.fenetres || []).filter(function (f) { return f.id === id; }).map(function (f) { return { code: id, libelle: f.libelle, module: id, masque: false, fixe: true, entrees: [{ cle: id, module: id, libelle: f.libelle, onglets: null }] }; });
    }
    function est(g) { return g.code === SECOURS.code; }
    return { groupes: groupes.filter(est).concat(fixe('aujourdhui'), groupes.filter(function (g) { return !est(g); }), fixe('admin')), entete: entete, menu: menu };
  }

  /**
   * Groupe et entrée où se trouve l'écran affiché (`fenetre`, `onglet`) : d'abord le groupe déjà ouvert, puis un groupe
   * qui montre cet onglet, puis un groupe qui montre ce module. null si le module n'est dans aucun groupe (icône fixe,
   * menu « Plus »).
   */
  function trouver(barre, groupe, fenetre, onglet) {
    var gs = barre.groupes.filter(function (g) { return g.code === groupe; }).concat(barre.groupes.filter(function (g) { return g.code !== groupe; }));
    function chercher(exact) {
      for (var i = 0; i < gs.length; i++) for (var j = 0; j < gs[i].entrees.length; j++) {
        var e = gs[i].entrees[j];
        if (e.module === fenetre && (!exact || !e.onglets || e.onglets.indexOf(onglet) >= 0)) return { groupe: gs[i], entree: e };
      }
      return null;
    }
    return chercher(true) || chercher(false);
  }

  /**
   * Compteurs des boutons : { <groupe>: somme }. Un module présent dans plusieurs groupes n'est compté que dans un seul :
   * son propre bouton s'il en a un, sinon le premier groupe affiché qui le montre. `n(id)` : informations du module.
   */
  function pastilles(barre, n) {
    var res = {}, fait = {}, visibles = barre.groupes.filter(function (g) { return !g.masque; });
    visibles.filter(function (g) { return g.module; }).concat(visibles.filter(function (g) { return !g.module; })).forEach(function (g) {
      res[g.code] = 0;
      g.entrees.forEach(function (e) { if (!fait[e.module]) { fait[e.module] = true; res[g.code] += +n(e.module) || 0; } });
    });
    return res;
  }

  /** Déplace `code` d'un rang (sens -1 ou 1) ; renvoie une nouvelle liste. */
  function deplacer(ordre, code, sens) {
    var l = ordre.slice(), i = l.indexOf(code), j = i + (sens < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= l.length) return l;
    l[i] = l[j]; l[j] = code;
    return l;
  }

  /**
   * Changement du réglage : l'administrateur change tout ; le cadre ne change que la disposition de ses services (ni
   * l'activation, ni la disposition de l'établissement) ; valeurs mal formées refusées.
   */
  function controler(ancien, nouveau, compte) {
    var roles = (compte && compte.roles) || [], sv = (compte && compte.services) || [];
    if (nouveau !== null && (typeof nouveau !== 'object' || Array.isArray(nouveau))) return false;
    if (roles.indexOf('ADMIN') >= 0) return true;
    if (roles.indexOf('CADRE') < 0) return false;
    var a = objet(ancien), n = objet(nouveau), da = objet(a.dispositions), dn = objet(n.dispositions), autres = {}, cles = {};
    Object.keys(a).concat(Object.keys(n)).forEach(function (k) { if (k !== 'dispositions') autres[k] = 1; });
    if (Object.keys(autres).some(function (k) { return JSON.stringify(a[k]) !== JSON.stringify(n[k]); })) return false;
    Object.keys(da).concat(Object.keys(dn)).forEach(function (k) { cles[k] = 1; });
    return Object.keys(cles).every(function (k) { return JSON.stringify(da[k]) === JSON.stringify(dn[k]) || (k !== '*' && sv.indexOf(k) >= 0); });
  }

  function libelleGroupe(code, nomModule) {
    var g = [SECOURS].concat(GROUPES, A_PART).filter(function (x) { return x.code === code; })[0];
    if (g) return g.libelle;
    var id = code.slice(5);
    return nomModule ? nomModule(id) : id;
  }
  function dessin(code) { var g = [SECOURS].concat(GROUPES).filter(function (x) { return x.code === code; })[0]; return g ? g.dessin : null; }
  /** Description du réglage pour le journal. */
  function decrire(v, nomModule) {
    var o = options({ groupesBarre: v }), nom = function (c) { return libelleGroupe(c, nomModule); };
    return ['barre par groupes ' + (o.active ? 'activée' : 'désactivée')].concat(Object.keys(o.dispositions).map(function (s) {
      var d = o.dispositions[s], p = [];
      if (d.ordre.length) p.push('ordre ' + d.ordre.map(nom).join(', '));
      if (d.masques.length) p.push('masqués ' + d.masques.map(nom).join(', '));
      Object.keys(d.modules).forEach(function (id) { p.push((nomModule ? nomModule(id) : id) + ' dans ' + d.modules[id].map(nom).join(', ')); });
      return (s === '*' ? 'établissement' : 'service ' + s) + ' : ' + p.join(' ; ');
    })).join(' ; ');
  }

  return { GROUPES: GROUPES, A_PART: A_PART, refus: refus, normaliser: normaliser, options: options, preference: preference, active: active, retenue: retenue,
    declarees: declarees, placesDe: placesDe, construire: construire, trouver: trouver, pastilles: pastilles, deplacer: deplacer, controler: controler,
    libelleGroupe: libelleGroupe, dessin: dessin, decrire: decrire };
});
