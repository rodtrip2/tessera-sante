// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Prescriptions et surveillance — listes, interface (0.132.0). Logique : listes-soins.js.
 * Une liste à la fois (traitements, dispositifs médicaux, soins, surveillances, examens, protocoles), pour
 * l'établissement (administrateur) ou pour un service (cadre) : ajout, modification, retrait, export et import en
 * tableur. Le fichier importé est lu dans le navigateur, jamais copié sur le partage. Même écran dans la fenêtre du
 * module et dans l'administration (les listes se préparent avant l'activation de la fonction).
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, P = SIC.prescriptions, PA = SIC.pancarte, L = SIC.listesSoins, C = SIC.crypto;
  var choix = { liste: 'traitements', portee: null, recherche: '' }, MONTRES = 200;

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function etat() { try { return s().detientCle('prescriptions') && s().etatModule('prescriptions') || P.reduire([]); } catch (e) { return P.reduire([]); } }
  function admin() { return s().roles().indexOf('ADMIN') >= 0; }
  function peutEcrire() { try { return s().peut('PRESCRIPTIONS_LISTE') && s().detientCle('prescriptions') && !s().apercu; } catch (e) { return false; } }
  function portees() { return (admin() ? [{ code: '*', libelle: 'Tout l’établissement' }] : []).concat(s().mesServices().map(function (c) { return { code: c, libelle: U.libService(c) }; })); }
  function libPortee(c) { return c === '*' ? 'Établissement' : U.libService(c); }

  // ------------------------------------------------------------ Un élément
  function champ(c, v) {
    if (c.type === 'oui') return h('input', { type: 'checkbox', checked: !!v });
    if (c.type === 'choix') return h('select', {}, c.choix.map(function (x) { return h('option', { value: x.code, text: x.libelle, selected: x.code === (v || c.defaut) }); }));
    if (c.type === 'voies') return h('div', { class: 'rx-voies-choix', role: 'group', 'aria-label': c.libelle }, L.VOIES.map(function (x) { return h('label', { class: 'case' }, h('input', { type: 'checkbox', value: x.code, checked: (v || []).indexOf(x.code) >= 0 }), h('span', { text: x.libelle })); }));
    if (c.type === 'mesures') return h('div', { class: 'rx-voies-choix', role: 'group', 'aria-label': c.libelle }, PA.MESURES.map(function (x) { return h('label', { class: 'case' }, h('input', { type: 'checkbox', value: x.code, checked: (v || []).indexOf(x.code) >= 0 }), h('span', { text: x.libelle })); }));
    if (c.cle === 'unite') { var id = 'unites-' + C.hex(C.aleatoire(4)); return h('span', {}, h('input', { type: 'text', maxlength: c.max, list: id, value: v || '', 'aria-label': c.libelle }), h('datalist', { id: id }, L.UNITES.map(function (u) { return h('option', { value: u }); }))); }
    return h('input', { type: 'text', maxlength: c.max, value: v || '', autocomplete: 'off' });
  }
  function valeur(c, el) {
    if (c.type === 'oui') return el.checked;
    if (c.type === 'voies' || c.type === 'mesures') return Array.prototype.filter.call(el.querySelectorAll('input'), function (x) { return x.checked; }).map(function (x) { return x.value; });
    return (el.querySelector('input') || el).value;
  }
  function modaleElement(portee, e, apres) {
    var l = L.liste(choix.liste), herite = e && e.portee !== portee;
    var champs = l.colonnes.map(function (c) { var el = champ(c, e ? e[c.cle] : undefined); if (c.cle === 'code' && e) el.disabled = true; return { c: c, el: el }; });
    return U.modale((e ? 'Modifier' : 'Ajouter') + ' ' + l.un, h('div', { class: 'pile' },
      herite ? h('p', { class: 'info', text: 'Cet élément vient de l’établissement : votre version ne s’appliquera qu’à ' + libPortee(portee) + '.' }) : null,
      champs.map(function (x) { return x.c.type === 'voies' || x.c.type === 'mesures' ? h('div', {}, h('b', { text: x.c.libelle }), x.el) : x.c.type === 'oui' ? h('label', { class: 'case' }, x.el, h('span', { text: x.c.libelle })) : h('label', {}, x.c.libelle + (x.c.requis ? ' (obligatoire)' : ''), x.el); })),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var b = {}; champs.forEach(function (x) { b[x.c.cle] = valeur(x.c, x.el); });
        if (!e && L.trouver(etat().listes, l.code, portee, b.code)) throw new Error('Le code ' + L.cleCode(b.code) + ' existe déjà dans cette liste.');
        await s().enregistrer('PRESCRIPTIONS_LISTE', { liste: l.code, service: portee, mode: 'ajouter', elements: [b] });
        U.toast('Liste « ' + l.libelle + ' » mise à jour.'); if (apres) apres();
      } }]);
  }

  // ------------------------------------------------------------ Export et import
  function exporter(portee, format) {
    var l = L.liste(choix.liste), lignes = L.versLignes(l.code, L.elements(etat().listes, l.code, portee)), nom = 'liste_' + l.code + (portee === '*' ? '' : '_' + portee) + '_' + P.local(Date.now()).slice(0, 10);
    if (format === 'xlsx' && lignes.length > 1900) { U.toast('Liste trop longue pour l’export Excel : export au format CSV, lisible par Excel.'); format = 'csv'; }
    if (format === 'csv') return U.exporter('reglages', nom + '.csv', SIC.csv.ecrire(lignes), 'text/csv;charset=utf-8');
    var cellules = {};
    lignes.forEach(function (x, i) { x.forEach(function (v, j) { if (v !== '') cellules[SIC.tableur.nom(i, j)] = { v: v, s: i ? { fmt: 'texte' } : { g: 1 } }; }); });
    var octets = SIC.documentsExport.xlsx({ feuilles: [{ nom: l.libelle.replace(/[^\wÀ-ÿ ]/g, '').slice(0, 30), cellules: cellules }] }, { titre: l.libelle });
    return U.exporter('reglages', nom + '.xlsx', octets, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function modaleImport(portee, apres) {
    var l = L.liste(choix.liste), lignes = null, titres = 0, res = null, zone = h('div', { class: 'pile' }), selects = {}, mode = 'ajouter', nomFichier = '';
    var actuels = L.elements(etat().listes, l.code, portee).filter(function (e) { return e.portee === portee; });
    var fichier = h('input', { type: 'file', accept: '.xlsx,.csv,.txt', 'aria-label': 'Fichier de la liste', onchange: function () { ouvrir(fichier.files && fichier.files[0]); } });
    async function ouvrir(f) {
      U.vider(zone); lignes = null; res = null;
      if (!f) return;
      nomFichier = f.name;
      try {
        if (/\.xlsx$/i.test(f.name)) { var cl = (await SIC.xlsx.lire(await f.arrayBuffer())).feuilles; lignes = cl[Object.keys(cl)[0]] || []; }
        else { var o = new Uint8Array(await f.arrayBuffer()), t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(o); } catch (e) { t = new TextDecoder('windows-1252').decode(o); } lignes = SIC.xlsx.lireCSV(t); }
      } catch (e) { zone.appendChild(h('p', { class: 'alerte', role: 'alert', text: 'Fichier illisible : ' + (e.message || e) })); return; }
      if (!lignes.length) { zone.appendChild(h('p', { class: 'alerte', role: 'alert', text: 'Ce fichier est vide.' })); lignes = null; return; }
      titres = L.ligneTitres(lignes, l.code);
      var autre = L.autreListe(l.code, lignes[titres]) || L.autreListe(l.code, lignes[0]);
      if (autre) { zone.appendChild(h('p', { class: 'alerte', role: 'alert', text: 'Ce fichier ressemble à la liste « ' + L.liste(autre).libelle + ' », pas à « ' + l.libelle + ' ». Les listes restent séparées : ouvrez la bonne liste pour l’importer.' })); lignes = null; return; }
      dessiner();
    }
    function dessiner() {
      var rec = L.reconnaitre(l.code, lignes[titres]), bilan = h('div', { class: 'pile', 'aria-live': 'polite' });
      l.colonnes.forEach(function (c) {
        selects[c.cle] = h('select', { onchange: function () { calculer(bilan); } }, [h('option', { value: '', text: c.requis ? 'À choisir' : 'Absente du fichier' })].concat((lignes[titres] || []).map(function (t, i) { return h('option', { value: String(i), text: String(t == null || t === '' ? 'Colonne ' + (i + 1) : t).slice(0, 60), selected: rec[c.cle] === i }); })));
      });
      U.vider(zone);
      zone.append(h('p', { text: 'Vérifiez à quelle colonne du fichier correspond chaque information.' }),
        h('div', { class: 'grille-2' }, l.colonnes.map(function (c) { return h('label', {}, c.libelle + (c.requis ? ' (obligatoire)' : ''), selects[c.cle]); })),
        h('fieldset', {}, h('legend', { text: 'Que faire des éléments déjà dans la liste ?' }),
          [['ajouter', 'Compléter : ajouter les nouveaux, mettre à jour ceux qui ont le même code'], ['remplacer', 'Remplacer : retirer aussi ceux qui ne sont pas dans le fichier']].map(function (m) {
            return h('label', { class: 'case' }, h('input', { type: 'radio', name: 'rx-mode-import', checked: mode === m[0], onchange: function () { mode = m[0]; calculer(bilan); } }), h('span', { text: m[1] }));
          })), bilan);
      calculer(bilan);
    }
    function calculer(bilan) {
      var col = {}; l.colonnes.forEach(function (c) { if (selects[c.cle].value !== '') col[c.cle] = +selects[c.cle].value; });
      res = L.lireTableau(l.code, lignes, titres, col, actuels, L.codesPris(etat().listes, l.code));
      U.vider(bilan);
      bilan.append(h('p', { class: 'info', text: res.elements.length + ' élément(s) lu(s) : ' + res.nouveaux + ' nouveau(x), ' + res.modifies + ' modifié(s), ' + res.inchanges + ' inchangé(s)' + (mode === 'remplacer' ? ', ' + res.absents.length + ' à retirer' : '') + '.' }));
      if (res.rejets.length) bilan.append(h('details', { open: true }, h('summary', { text: res.rejets.length + ' ligne(s) écartée(s)' }), h('ul', {}, res.rejets.slice(0, 50).map(function (r) { return h('li', { text: 'Ligne ' + r.ligne + ' : ' + r.raison }); }), res.rejets.length > 50 ? h('li', { text: '… et ' + (res.rejets.length - 50) + ' autres' }) : null)));
      if (res.elements.length) bilan.append(h('div', { class: 'table-wrap' }, tableau(l, res.elements.slice(0, 5), null)));
    }
    return U.modale('Importer la liste « ' + l.libelle + ' » (' + libPortee(portee) + ')', h('div', { class: 'pile' },
      h('p', { class: 'muted', text: 'Fichier Excel (.xlsx) ou CSV, une ligne par élément avec un code propre à chacun. Il est lu dans le navigateur, jamais copié sur le partage. Le plus simple : exporter la liste, la compléter, puis l’importer.' }), fichier, zone),
      [{ texte: 'Annuler' }, { texte: 'Importer', classe: 'primaire', action: async function () {
        if (!lignes || !res) throw new Error('Choisissez d’abord un fichier.');
        if (!res.elements.length) throw new Error('Aucun élément à importer.');
        if (mode === 'remplacer' && res.absents.length && !(await U.confirmer('Remplacer la liste ? ' + res.absents.length + ' élément(s) absent(s) du fichier ne seront plus proposés. Les prescriptions déjà faites ne changent pas.'))) return false;
        await s().enregistrer('PRESCRIPTIONS_LISTE', { liste: l.code, service: portee, mode: mode, elements: res.elements, fichier: nomFichier.slice(0, 160) });
        U.toast(res.elements.length + ' élément(s) importé(s).'); if (apres) apres();
      } }], { large: true });
  }

  // ------------------------------------------------------------ Tableau
  function cellule(c, e) {
    if (c.type === 'voies') return h('td', {}, (e.voies || []).map(etiquetteVoie));
    if (c.type === 'oui') return h('td', { text: e[c.cle] ? 'Oui' : '' });
    return h('td', { text: L.valeurTableur(c, e[c.cle]) });
  }
  function etiquetteVoie(code) { var v = L.voie(code); return v ? h('span', { class: 'voie voie-' + v.famille, title: v.libelle }, h('b', { text: v.code }), ' ' + v.libelle) : null; }
  function tableau(l, els, actions) {
    return h('table', { class: 'rx-liste' }, h('thead', {}, h('tr', {}, l.colonnes.map(function (c) { return h('th', { scope: 'col', text: c.libelle }); }), actions ? [h('th', { scope: 'col', text: 'Portée' }), h('th', { scope: 'col', text: 'Actions' })] : null)),
      h('tbody', {}, els.map(function (e) { return h('tr', {}, l.colonnes.map(function (c) { return cellule(c, e); }), actions ? [h('td', { text: libPortee(e.portee) }), h('td', { class: 'actions-ligne' }, actions(e))] : null); })));
  }

  /** Écran des listes, qui se redessine seul (fenêtre du module et administration). */
  function ecran() {
    var racine = h('div', { class: 'pile rx-listes' });
    function dessiner() {
      var ps = portees(), l = L.liste(choix.liste), ecrit = peutEcrire();
      if (!ps.some(function (p) { return p.code === choix.portee; })) choix.portee = (ps[0] || { code: U.App.service }).code;
      if (U.App.service !== '*' && !admin() && ps.some(function (p) { return p.code === U.App.service; })) choix.portee = U.App.service;
      var tous = L.elements(etat().listes, l.code, choix.portee), corps = h('div', { class: 'pile' });
      function lignes() {
        var els = choix.recherche ? L.chercher(tous, l.code, choix.recherche, 100000) : tous;
        U.vider(corps);
        if (!els.length) { corps.appendChild(h('p', { class: 'muted', text: tous.length ? 'Aucun élément ne correspond à la recherche.' : 'Cette liste est vide.' })); return; }
        corps.appendChild(h('div', { class: 'table-wrap' }, tableau(l, els.slice(0, MONTRES), function (e) {
          return !ecrit ? null : [h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Modifier ' + e[l.nom], onclick: function () { modaleElement(choix.portee, e, dessiner); } }, 'Modifier'),
            h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer ' + e[l.nom], onclick: async function () {
              if (!(await U.confirmer('Retirer « ' + e[l.nom] + ' » de la liste' + (choix.portee === '*' ? '' : ' de ' + libPortee(choix.portee)) + ' ? Il ne sera plus proposé ; les prescriptions déjà faites ne changent pas.'))) return;
              try { await s().enregistrer('PRESCRIPTIONS_LISTE', { liste: l.code, service: choix.portee, mode: 'retrait', codes: [e.code] }); dessiner(); } catch (x) { U.alerte(x.message); }
            } }, 'Retirer')];
        })));
        if (els.length > MONTRES) corps.appendChild(h('p', { class: 'muted', text: MONTRES + ' premiers éléments sur ' + els.length + ' : précisez la recherche.' }));
      }
      U.vider(racine);
      racine.append(h('div', { class: 'segment rx-segment', role: 'group', 'aria-label': 'Listes' }, L.LISTES.map(function (x) {
        return h('button', { type: 'button', class: 'segment-choix' + (x.code === l.code ? ' actif' : ''), 'aria-pressed': x.code === l.code ? 'true' : 'false', 'data-liste': x.code, onclick: function () { choix.liste = x.code; choix.recherche = ''; dessiner(); } }, x.libelle);
      })), h('p', { class: 'muted', text: l.aide }),
      h('div', { class: 'barre' },
        ps.length > 1 ? h('label', { class: 'en-ligne' }, 'Portée', h('select', { onchange: function (e) { choix.portee = e.target.value; dessiner(); } }, ps.map(function (p) { return h('option', { value: p.code, text: p.libelle, selected: p.code === choix.portee }); }))) : null,
        h('label', { class: 'en-ligne' }, 'Rechercher', h('input', { type: 'search', value: choix.recherche, oninput: function (e) { choix.recherche = e.target.value; lignes(); } })),
        ecrit ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleElement(choix.portee, null, dessiner); } }, 'Ajouter ' + l.un) : null,
        ecrit ? h('button', { class: 'btn', type: 'button', onclick: function () { modaleImport(choix.portee, dessiner); } }, 'Importer…') : null,
        !s().apercu ? h('button', { class: 'btn', type: 'button', onclick: function () { exporter(choix.portee, 'xlsx'); } }, 'Exporter (Excel)') : null,
        !s().apercu ? h('button', { class: 'btn', type: 'button', onclick: function () { exporter(choix.portee, 'csv'); } }, 'Exporter (CSV)') : null,
        ecrit && choix.portee === '*' && L.DEPART[l.code] && !tous.length ? h('button', { class: 'btn', type: 'button', onclick: async function () {
          try { await s().enregistrer('PRESCRIPTIONS_LISTE', { liste: l.code, service: '*', mode: 'ajouter', elements: L.DEPART[l.code] }); dessiner(); } catch (x) { U.alerte(x.message); }
        } }, 'Partir d’une liste proposée') : null), corps);
      if (l.code === 'traitements') racine.append(h('small', { class: 'muted', text: 'Tessera ne fournit aucune liste de médicaments et ne contrôle ni les doses ni les interactions : l’établissement importe son livret.' }));
      if (!s().detientCle('prescriptions')) racine.append(h('p', { class: 'alerte', text: 'La clé de ce module n’est pas encore créée ou remise : elle le sera à la prochaine connexion d’un administrateur.' }));
      lignes();
    }
    dessiner();
    return racine;
  }
  function panneauObligatoires() {
    var o = P.options(cfg()).obligatoires, cases = P.CHAMPS_OBLIGATOIRES.map(function (c) { return { c: c, cb: h('input', { type: 'checkbox', checked: o[c.code], disabled: !admin() }) }; });
    return h('section', { class: 'panneau' }, h('h2', { text: 'Champs obligatoires des prescriptions' }), h('p', { class: 'muted', text: 'Champs qu’aucun texte n’impose : cochés, ils sont demandés avant d’enregistrer.' }),
      cases.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: x.c.libelle })); }),
      admin() ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', onclick: async function () {
        var r = {}; cases.forEach(function (x) { r[x.c.code] = x.cb.checked; });
        try { await U.enregistrerConfig([['prescriptions', { obligatoires: r }]]); } catch (e) { U.alerte(e.message); }
      } }, 'Enregistrer')) : null);
  }
  function panneauListes() { return h('section', { class: 'panneau' }, h('h2', { text: 'Listes des prescriptions' }), ecran()); }

  U.listesSoins = { ecran: ecran, etiquetteVoie: etiquetteVoie, panneauListes: panneauListes, panneauObligatoires: panneauObligatoires, choisir: function (l) { choix.liste = l; } };
})();
