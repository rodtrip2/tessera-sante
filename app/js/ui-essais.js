// SPDX-License-Identifier: EUPL-1.2
/*
 * Paramètres → Options pour les développeurs (0.156.0, demande du porteur du 24 décembre 2026) : essais de Tessera dans
 * son ensemble, erreurs relevées depuis l'ouverture, essais du poste. Batterie et rapport : essais.js.
 * Accessible aussi avant la connexion (écrans d'accueil et de connexion) et depuis « À propos » : un problème empêche
 * souvent d'aller plus loin. Rien n'est transmis : l'agent enregistre ou copie le rapport, et l'envoie s'il le veut.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, E = SIC.essais;
  var dernier = null, enCours = false, choix = { familles: null, donnees: false };

  function session() { var s = U.App.session; return s && s.cle && s.etat ? s : null; }

  // ------------------------------------------------------------ I. Écrans (demandent l'interface)
  function attendre(n) { return new Promise(function (ok) { setTimeout(ok, n); }); }
  /** Ouvre un écran et rend { ms, erreur, vide, deborde }. Aucun bouton n'est actionné, rien n'est saisi. */
  async function ouvrir(poser) {
    var J = SIC.journalErreurs, avant = J.total(), t = performance.now(), r = { erreur: '' };
    try { poser(); } catch (e) { r.erreur = e.name + ' : ' + e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).join(' ').trim(); J.noter('erreur', e.name + ' : ' + e.message, e.stack); return r; }
    r.ms = performance.now() - t;
    await attendre(40);
    if (J.total() > avant) { var l = J.liste().pop() || {}; r.erreur = l.message + ' ' + String(l.lieu || '').split('\n').slice(1, 3).join(' ').trim(); }
    var z = document.querySelector('main') || document.body;
    r.vide = !z.textContent.trim(); r.deborde = document.documentElement.scrollWidth > document.documentElement.clientWidth + 4;
    return r;
  }
  async function parcourir(ctx) {
    var A = U.App, garde = { fenetre: A.fenetre, onglet: A.onglet, service: A.service, sous: A.sousOngletAdmin, onglets: Object.assign({}, A.ongletsFenetres) }, local = {}, res = [], admin = null, i, k;
    for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (/^sic-(fenetre|module|positions)/.test(k)) local[k] = localStorage.getItem(k); }
    // Certains écrans écrivent en s'ouvrant (message lu, salle remise à jour) : rien n'est enregistré pendant le parcours
    var ses = ctx.session, refus = function () { return Promise.reject(Object.assign(new Error('Essai des écrans : rien n’est enregistré.'), { name: 'AbortError' })); }, gestes = ['enregistrer', 'enregistrerLot', 'enregistrerPreference', 'enregistrerPiece', 'modifierCoffre'];
    gestes.forEach(function (n) { ses[n] = refus; });
    async function voir(nom, poser) { if (ctx.arret && ctx.arret()) return; var r = await ouvrir(poser); r.nom = nom; res.push(r); }
    try {
      var fs = U.fenetres();
      for (i = 0; i < fs.length; i++) {
        var id = fs[i].id;
        await voir(id, function () { U.ouvrirFenetre(id); });
        var os = U.ongletsFenetre().map(function (o) { return o[0]; });
        for (k = 0; k < os.length; k++) {
          var o = os[k], nom = id + ' / ' + o, sous = id === 'admin' && /^admin/.test(o) && o !== 'admin-accueil' && o !== 'admin-installes' ? rubriques(admin = admin || U.rubriquesAdmin(), o) : [];
          if (!sous.length) sous = [null];
          for (var q = 0; q < sous.length; q++) {
            if (sous[q] === 'developpeurs') continue;
            await voir(nom + (sous[q] ? ' / ' + sous[q] : ''), function () { A.onglet = o; if (sous[q]) A.sousOngletAdmin = sous[q]; U.rendreContenu(); });
            if (A.onglet !== o) { res.pop(); break; }   // onglet non permis à cet agent
          }
        }
      }
    } finally {
      await attendre(300); gestes.forEach(function (n) { delete ses[n]; });   // retour aux gestes de la session
      A.ongletsFenetres = garde.onglets;
      if (garde.fenetre) try { U.ouvrirFenetre(garde.fenetre, garde.onglet); } catch (e) { /* écran d'origine : redessiné ensuite */ }
      Object.keys(local).forEach(function (x) { localStorage.setItem(x, local[x]); });
      A.fenetre = garde.fenetre; A.onglet = garde.onglet; A.service = garde.service; A.sousOngletAdmin = garde.sous;
      U.rendreContenu();
    }
    return res;
  }
  function rubriques(g, o) { return (g[o === 'admin' ? 'general' : o.slice(6)] || []).map(function (x) { return x[0]; }); }
  var siSession = function (ctx) { return !ctx.session ? 'aucune session ouverte' : document.querySelector('dialog[open]') ? 'une fenêtre est restée ouverte' : ''; };
  E.ajouter('I01', 'Tous les écrans s’ouvrent', async function (ctx) {
    var l = ctx.ecrans = await parcourir(ctx), ko = l.filter(function (x) { return x.erreur || x.vide; });
    if (ko.length) throw new Error(ko.length + ' écran(s) sur ' + l.length + ' en erreur ; ' + ko.slice(0, 15).map(function (x) { return x.nom + ' : ' + (x.erreur || 'écran vide'); }).join(' ; '));
    return l.length + ' écrans ouverts sans erreur';
  }, { si: siSession, delai: 300000, conseil: 'Les écrans cités sont en cause ; le détail est aussi dans les erreurs relevées.' });
  E.ajouter('I02', 'Vitesse d’affichage', function (ctx) {
    var l = (ctx.ecrans || []).filter(function (x) { return x.ms; }).sort(function (a, b) { return b.ms - a.ms; }), t = l.slice(0, 5).map(function (x) { return x.nom + ' ' + Math.round(x.ms) + ' ms'; }).join(', ');
    return l.length && l[0].ms > 1000 ? E.resultat('attention', 'les plus longs : ' + t, 'Plus d’une seconde : écran lent sur ce poste.') : 'les plus longs : ' + t;
  }, { si: siSession, besoin: 'I01' });
  E.ajouter('I03', 'Écrans dans la largeur de la fenêtre', function (ctx) {
    var l = (ctx.ecrans || []).filter(function (x) { return x.deborde; });
    return l.length ? E.resultat('attention', l.length + ' écran(s) dépassent : ' + l.slice(0, 10).map(function (x) { return x.nom; }).join(', '), 'Affichage à revoir à cette taille de fenêtre.') : 'aucun ne dépasse';
  }, { si: siSession, besoin: 'I01' });

  // ------------------------------------------------------------ Lancement
  async function lancer(codes, apres) {
    if (enCours) return;
    enCours = true;
    var arret = false, s = session(), texte = h('p', { role: 'status', text: 'Préparation…' }), barre = h('progress', { max: 100, value: 0, 'aria-label': 'Avancement des essais' });
    // Voile simple et non une fenêtre : les écrans ne se redessinent pas derrière une fenêtre ouverte
    var voile = h('div', { class: 'essais-voile', role: 'alertdialog', 'aria-label': 'Essais en cours' }, h('div', { class: 'carte pile' }, h('h2', { text: 'Essais en cours' }), texte, barre,
      h('p', { class: 'muted', text: 'Une à trois minutes. Les écrans défilent derrière cette fenêtre : aucune donnée n’est modifiée.' }),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: function (ev) { arret = true; ev.currentTarget.disabled = true; texte.textContent = 'Arrêt après l’essai en cours…'; } }, 'Arrêter'))));
    document.body.appendChild(voile);
    try {
      await SIC.chargement.pret();
      var res = await E.lancer({ session: s, dossier: U.App.dossier || null, chrono: U.App.chronoDemarrage || null, essaiDonnees: choix.donnees, lieuParcours: choix.donnees && U.App.dossier && U.App.dossier.mode === 'reseau' ? 'donnees' : 'navigateur',
        familles: codes ? null : choix.familles, codes: codes, arret: function () { return arret; } },
      function (n, total, e) { barre.max = total; barre.value = n; if (e && !arret) texte.textContent = (n + 1) + ' sur ' + total + ' : ' + e.titre; });
      if (codes && dernier) { var par = {}; res.forEach(function (x) { par[x.code] = x; }); res = dernier.res.map(function (x) { var y = par[x.code]; delete par[x.code]; return y || x; }).concat(Object.keys(par).map(function (c) { return par[c]; })); }
      dernier = { res: res, le: Date.now() };
    } catch (e) { U.alerte('Essais interrompus : ' + (e.message || e)); }
    finally { enCours = false; voile.remove(); if (apres) apres(); }
  }
  /** Essais à refaire : les échecs, avec ceux dont ils dépendent. */
  function aRefaire() {
    var tous = E.liste(), l = dernier.res.filter(function (x) { return x.etat === 'echec' || /^dépend de/.test(x.detail); }).map(function (x) { return x.code; });
    for (var i = 0; i < l.length; i++) { var e = tous.filter(function (x) { return x.code === l[i]; })[0]; if (e && e.besoin && l.indexOf(e.besoin) < 0) l.push(e.besoin); }
    return l.filter(function (c) { return tous.some(function (x) { return x.code === c; }); });
  }
  function nomFichier() { var d = new Date(dernier.le), p = function (n) { return String(n).padStart(2, '0'); }; return 'essais-tessera-' + SIC.VERSION + '-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.txt'; }

  // ------------------------------------------------------------ Affichage
  var CLASSE = { ok: 'ok', attention: 'warn', echec: 'bad', info: '', non: '' };
  function ligne(x) {
    return h('li', { class: 'essai', 'data-essai': x.code, 'data-etat': x.etat }, h('span', { class: ('badge ' + CLASSE[x.etat]).trim(), text: E.LIB[x.etat].toLowerCase() }), h('div', {}, h('b', { text: x.code + ' ' + x.titre }),
      x.detail ? h('div', { class: 'essai-detail', text: x.detail }) : null, x.conseil && x.etat !== 'ok' ? h('div', { class: 'muted', text: x.conseil }) : null));
  }
  function resultats(refaire) {
    if (!dernier) return h('p', { class: 'muted', text: 'Aucun essai fait depuis l’ouverture de la page.' });
    var res = dernier.res, b = E.bilan(res), ko = res.filter(function (x) { return x.etat === 'echec' || x.etat === 'attention'; }).sort(function (a, c) { return (a.etat === 'echec' ? 0 : 1) - (c.etat === 'echec' ? 0 : 1); });
    return h('div', { class: 'pile', 'data-essais-resultats': '' },
      h('p', { class: b.echec ? 'erreur' : b.attention ? 'alerte' : 'info', role: 'status', text: b.ok + ' essai(s) réussi(s), ' + b.attention + ' à surveiller, ' + b.echec + ' échec(s), ' + b.non + ' non essayé(s).' }),
      ko.length ? h('ul', { class: 'liste-essais' }, ko.map(ligne)) : null,
      h('details', {}, h('summary', { text: 'Tout le détail (' + res.length + ')' }), E.FAMILLES.map(function (f) {
        var l = res.filter(function (x) { return x.famille === f.code; });
        return l.length ? h('div', { class: 'pile' }, h('h3', { text: f.libelle }), h('ul', { class: 'liste-essais' }, l.map(ligne))) : null;
      })),
      h('div', { class: 'actions gauche' },
        h('button', { class: 'btn primaire', type: 'button', onclick: function () { U.telechargerOctets(nomFichier(), new TextEncoder().encode('\uFEFF' + E.rapport(res, dernier)), 'text/plain;charset=utf-8'); U.toast('Rapport enregistré dans les téléchargements. Relisez-le avant de l’envoyer.'); } }, 'Enregistrer le rapport'),
        h('button', { class: 'btn', type: 'button', onclick: async function () { try { await navigator.clipboard.writeText(E.rapport(res, dernier)); U.toast('Rapport copié.'); } catch (e) { U.toast('Copie impossible : enregistrez le rapport.'); } } }, 'Copier le rapport'),
        b.echec ? h('button', { class: 'btn', type: 'button', onclick: function () { refaire(aRefaire()); } }, 'Refaire les essais en échec') : null),
      h('small', { class: 'muted', text: 'Le rapport ne contient ni nom de patient, ni nom d’agent, ni nom de serveur ; relisez-le quand même avant de l’envoyer.' }));
  }
  /** Bloc des essais ; `relancer(codes)` : lance puis réaffiche. */
  function bloc(relancer) {
    var reseau = U.App.dossier && U.App.dossier.mode === 'reseau';
    var cases = E.FAMILLES.filter(function (f) { return f.code !== 'E' && f.code !== 'K' && (session() || (f.code !== 'I' && f.code !== 'J')); }).map(function (f) {
      return { code: f.code, el: h('input', { type: 'checkbox', checked: !choix.familles || choix.familles.indexOf(f.code) >= 0 }), libelle: f.libelle };
    });
    var donnees = h('input', { type: 'checkbox', checked: choix.donnees && reseau, disabled: !reseau, 'data-essais-donnees': '' });
    return h('div', { class: 'pile' },
      h('p', { text: 'Vérifie Tessera dans son ensemble sur ce poste, pour trouver d’où vient une erreur. Les essais d’écriture portent sur des données fictives, dans un dossier à part effacé à la fin. Les données en service sont seulement relues.' }),
      h('fieldset', {}, h('legend', { text: 'Essais à faire' }), h('div', { class: 'grille-2' }, cases.map(function (c) { return h('label', { class: 'case' }, c.el, h('span', { text: c.libelle })); }))),
      h('label', { class: 'case' }, donnees, h('span', { text: 'Essayer aussi le dossier des données : un sous-dossier provisoire y est créé, rempli de fichiers fictifs, puis effacé' + (reseau ? '' : ' (aucun dossier réseau ouvert)') })),
      h('div', { class: 'actions gauche' }, h('button', { class: 'btn primaire', type: 'button', 'data-essais-lancer': '', onclick: function () {
        var l = cases.filter(function (c) { return c.el.checked; }).map(function (c) { return c.code; });
        if (!l.length && !donnees.checked) return U.toast('Choisissez au moins un groupe d’essais.');
        choix.donnees = donnees.checked; choix.familles = l.concat(donnees.checked ? ['E'] : [], ['K']);
        relancer(null);
      } }, 'Lancer les essais')),
      resultats(relancer));
  }
  function erreurs() {
    var l = SIC.journalErreurs.liste().reverse(), noms = E.nomsConnus(session());
    return h('section', { class: 'panneau pile', 'data-essais-erreurs': '' }, h('h2', { text: 'Erreurs relevées depuis l’ouverture' }),
      l.length ? h('ul', { class: 'liste-essais' }, l.map(function (x) { return h('li', { class: 'essai' }, h('span', { class: 'badge warn', text: new Date(x.le).toTimeString().slice(0, 5) }), h('div', {}, h('b', { text: E.masquerErreur(x.message, noms) + (x.fois > 1 ? ' (' + x.fois + ' fois)' : '') }), h('div', { class: 'essai-detail', text: E.masquer(x.lieu, noms) }))); }))
        : h('p', { class: 'muted', text: 'Aucune.' }),
      h('small', { class: 'muted', text: 'Gardées en mémoire jusqu’à la fermeture de la page, jamais enregistrées ni transmises.' }),
      l.length ? h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: function () { SIC.journalErreurs.vider(); U.rendreContenu(); } }, 'Vider la liste')) : null);
  }
  /** Rubrique des Paramètres (administrateur). */
  function panneaux() {
    return [h('section', { class: 'panneau pile', 'data-essais': '' }, h('h2', { text: 'Essais de Tessera' }), bloc(function (codes) { lancer(codes, U.rendreContenu); })), erreurs(),
      h('section', { class: 'panneau pile' }, h('h2', { text: 'Essais du poste' }),
        h('p', { text: 'Ce que le navigateur ne voit pas : Windows, PowerShell, droits sur les dossiers, démarrage, copies, gardien, clés USB, sauvegarde du DPI. Dans le dossier réseau de Tessera, double-cliquez sur « tester-ce-poste.cmd », ou utilisez le bouton « Tester ce poste » du gardien (page Réglages). Un second rapport est créé sur le bureau, sans nom d’agent ni de patient.' })),
      h('section', { class: 'panneau pile', 'data-analyse-dpi': '' }, h('h2', { text: 'Structure de la sauvegarde du DPI' }),
        h('p', { text: 'Une page à part lit le dossier de sauvegarde du DPI sur ce poste, sans réseau, et prépare un rapport de structure où les noms, dates et numéros sont masqués. Elle s’essaie d’abord avec une sauvegarde fictive.' }),
        h('div', { class: 'actions gauche' }, h('a', { class: 'btn', href: 'analyse-dpi.html', target: '_blank', rel: 'noopener' }, 'Ouvrir la page d’analyse')))];
  }
  /** Fenêtre des essais : avant la connexion, et depuis « À propos ». */
  async function modale() {
    try { await SIC.chargement.pret(); } catch (e) { /* fichier manquant : les essais le diront */ }
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); d.remove(); });
    var d; U.modale('Essais de Tessera', bloc(function (codes) { d.close(); d.remove(); lancer(codes, modale); }), [{ texte: 'Fermer' }], { large: true });
    d = document.querySelector('dialog[open]');
  }
  function bouton(classe) { return h('button', { class: classe || 'btn lien', type: 'button', onclick: function () { modale(); } }, 'Essais de l’outil sur ce poste'); }

  U.essais = { panneaux: panneaux, modale: modale, bouton: bouton, lancer: lancer, dernier: function () { return dernier; } };
})();
