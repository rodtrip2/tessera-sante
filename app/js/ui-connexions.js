// SPDX-License-Identifier: EUPL-1.2
/*
 * Historique des connexions et postes vus par Tessera — interface (0.158.0). Règles : connexions.js ; écriture et lecture :
 * session.js. Paramètres → Agents et accès → « Postes et connexions » : administrateur (réglages compris) et rôles lecteurs.
 * `inscrire` est appelé une fois après chaque connexion ; il n'empêche jamais d'entrer dans Tessera.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, CX = SIC.connexions, CLE_POSTE = 'sic-id-poste', DELAI = 4000;
  var vue = { resultat: null, enCours: false, session: null, du: '', au: '', poste: '', agent: '' };

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function roles() { try { return s().roles() || []; } catch (e) { return []; } }
  function estAdmin() { return roles().indexOf('ADMIN') >= 0; }
  /** L'historique est-il à montrer à cet agent ? Un cadre ne le voit que si la fonction est activée. */
  function lecteur() { var l = CX.options(cfg()).lecteurs; return !!s() && !!s().etat && !s().formation && (estAdmin() || (CX.actif(cfg()) && roles().some(function (r) { return l.indexOf(r) >= 0; }))); }
  function fr(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
  function nomAgent(id) { var d = s().dossier.mode === 'demo' && /^demo-([a-z])$/.exec(id); if (d) return 'Agent ' + d[1].toUpperCase() + ' (fictif)'; try { return s().nomAuteur(id) || id; } catch (e) { return id; } }
  function services(l) { return l.map(U.libService).join(', ') || 'Aucun service'; }

  // ------------------------------------------------------------ Inscription
  /** Repère de ce poste : celui de sa copie locale s'il en a une, sinon un repère tiré au hasard et gardé par le navigateur. */
  function reperePoste() {
    if (s().posteLocal) return s().posteLocal;
    try {
      var id = localStorage.getItem('sic-id-copie-locale') || localStorage.getItem(CLE_POSTE);
      if (!id) { id = 'p' + SIC.crypto.hex(SIC.crypto.aleatoire(6)); localStorage.setItem(CLE_POSTE, id); }
      return id;
    } catch (e) { return ''; }
  }
  async function inscrire() {
    try {
      if (!s() || s().formation || !CX.actif(cfg())) return;
      var t = s().tracerConnexion({ poste: reperePoste(), nom: U.miroir.nomPoste(), mode: U.App.secours === 'local' ? 'local' : U.App.secours ? 'secours' : 'reseau', version: SIC.VERSION });
      await Promise.race([t, new Promise(function (ok) { setTimeout(ok, DELAI); })]);   // partage lent : l'agent n'attend pas
      t.catch(function () { /* la connexion n'est jamais empêchée */ });
      if (estAdmin()) setTimeout(function () { if (s() && s().cle && !s().formation) s().purgerConnexions().catch(function () { /* à la prochaine connexion */ }); }, 8000);
    } catch (e) { /* la connexion n'est jamais empêchée */ }
  }

  // ------------------------------------------------------------ Lecture
  function bornes() { var a = SIC.model.dateLocaleISO(Date.now()).slice(0, 7), d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); if (!vue.au) { vue.au = a; vue.du = SIC.model.dateLocaleISO(d.getTime()).slice(0, 7); } }
  async function charger() {
    if (vue.enCours) return;
    if (vue.du > vue.au) { U.toast('La période est inversée.'); return; }
    vue.enCours = true;
    var qui = s();
    try { var r = await qui.lireConnexions(vue.du, vue.au); if (s() === qui) { r.liste = CX.nommer(CX.connexions(r.traces), cfg()); vue.resultat = r; vue.session = qui.utilisateur; } } catch (e) { U.toast('Historique illisible : ' + e.message); vue.resultat = null; vue.session = qui.utilisateur; }
    vue.enCours = false; U.rendreContenu();
  }
  function nommerPoste(p) {
    var nom = h('input', { type: 'text', maxlength: 40, value: p.nomme ? p.nom : '', placeholder: 'Ex. Poste de soins 1' });
    return U.modale('Nommer le poste', h('div', { class: 'pile' }, h('p', { text: 'Le navigateur ne donne pas le nom de l’ordinateur. Un ordinateur ouvert dans plusieurs sessions Windows apparaît plusieurs fois : donnez-lui chaque fois le même nom pour le réunir.' }), h('label', {}, 'Nom du poste', nom)),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        if (!nom.value.trim()) throw new Error('Donnez un nom au poste.');
        var r = Object.assign({}, cfg().connexions), noms = Object.assign({}, CX.options(cfg()).noms);
        p.ids.forEach(function (id) { noms[id] = nom.value.trim(); });
        r.noms = noms; await U.enregistrerConfig([['connexions', r]]);
        if (vue.resultat) vue.resultat.liste = CX.nommer(vue.resultat.liste, cfg());
        U.toast('Poste nommé.');
      } }]);
  }
  function panneauPostes(l) {
    var ps = CX.postes(l);
    return h('section', { class: 'panneau pile', 'data-panneau': 'postes-vus' }, h('h2', { text: 'Postes vus par Tessera' }),
      h('p', { class: 'muted', text: (estAdmin() ? 'Tous les services.' : 'Postes utilisés par les agents de vos services.') + ' Un poste apparaît dès qu’un agent s’y connecte, l’historique étant activé.' }),
      ps.length ? h('ul', { class: 'rx-lignes' }, ps.map(function (p) {
        return h('li', { class: 'se-ligne', 'data-poste-vu': p.ids[0] }, h('div', { class: 'se-corps' }, h('b', { text: p.nom }), h('span', { text: 'Vu le ' + fr(p.vu) + ', ' + CX.MODES[p.mode] + (p.version ? ', version ' + p.version : '') }), h('span', { class: 'muted', text: services(p.services) })),
          estAdmin() ? h('div', { class: 'en-ligne se-actions' }, h('button', { class: 'btn petit', type: 'button', 'aria-label': (p.nomme ? 'Renommer ' : 'Nommer ') + p.nom, onclick: function () { nommerPoste(p); } }, p.nomme ? 'Renommer…' : 'Nommer…')) : null);
      })) : h('p', { class: 'muted', text: vue.resultat ? 'Aucun poste sur cette période.' : 'Lecture…' }));
  }
  function panneauHistorique(l) {
    var o = CX.options(cfg()), r = vue.resultat;
    function sel(cle, libelle, valeurs) { return h('label', {}, libelle, h('select', { onchange: function (e) { vue[cle] = e.target.value; U.rendreContenu(); } }, [['', 'Tous']].concat(valeurs).map(function (v) { return h('option', { value: v[0], text: v[1], selected: vue[cle] === v[0] }); }))); }
    function mois(cle, libelle) { return h('label', {}, libelle, h('input', { type: 'month', value: vue[cle], onchange: function (e) { if (e.target.value) { vue[cle] = e.target.value; charger(); } } })); }
    var agents = l.map(function (c) { return c.agent; }).filter(function (x, i, t) { return t.indexOf(x) === i; }).map(function (x) { return [x, nomAgent(x)]; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); });
    var vus = CX.filtrer(l, { poste: vue.poste, agent: vue.agent }), fins = vus.some(function (c) { return c.fin; });
    return h('section', { class: 'panneau pile', 'data-panneau': 'connexions' }, h('h2', { text: 'Historique des connexions' }),
      h('p', { class: 'muted', text: 'Sert à la sécurité des accès, jamais au contrôle du temps de travail. Les agents doivent en être informés. Conservation : ' + o.conservationMois + ' mois.' }),
      r && r.ecarts.length ? h('p', { class: 'alerte', role: 'alert', text: 'Fichiers manquants (supprimés hors de Tessera ?) pour ' + r.ecarts.map(function (x) { return nomAgent(x.agent); }).join(', ') + '. Prévenez le responsable de la sécurité informatique.' }) : null,
      r && (r.nonVerifiees || r.illisibles) ? h('p', { class: 'alerte', role: 'alert', text: (r.nonVerifiees + r.illisibles) + ' fichier(s) illisible(s) ou dont la signature n’est pas vérifiée. Prévenez le responsable de la sécurité informatique.' }) : null,
      h('div', { class: 'grille-2' }, mois('du', 'Du mois'), mois('au', 'Au mois'), sel('poste', 'Poste', CX.postes(l).map(function (p) { return [p.cle, p.nom]; })), sel('agent', 'Agent', agents)),
      vus.length ? h('div', { class: 'table-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Agent', 'Poste', 'Données ouvertes'].concat(fins ? ['Fin'] : []).map(function (t) { return h('th', { text: t }); }))),
        h('tbody', {}, vus.slice(0, 500).map(function (c) { return h('tr', { 'data-connexion': c.agent }, h('td', { class: 'nowrap', text: fr(c.at) }), h('td', { text: nomAgent(c.agent) }), h('td', { text: c.nomPoste }), h('td', { text: CX.MODES[c.mode] }), fins ? h('td', { class: 'nowrap', text: c.fin ? fr(c.fin) : '' }) : null); })))) : h('p', { class: 'muted', text: r ? 'Aucune connexion pour ce choix.' : 'Lecture…' }),
      vus.length > 500 ? h('p', { class: 'muted', text: 'Les 500 plus récentes sont affichées : réduisez la période ou choisissez un poste ou un agent.' }) : null);
  }
  function panneauReglages() {
    var o = CX.options(cfg()), n = h('input', { type: 'number', min: 1, max: CX.CONSERVATION_MAX, value: o.conservationMois }), fin = h('input', { type: 'checkbox', checked: o.fin });
    var rs = SIC.model.rolesConfig(cfg()).filter(function (r) { return !r.admin; }).map(function (r) { return { r: r, cb: h('input', { type: 'checkbox', checked: o.lecteurs.indexOf(r.code) >= 0 }) }; });
    return h('section', { class: 'panneau pile' }, h('h2', { text: 'Réglages de l’historique' }),
      h('label', {}, 'Conservation (mois, de 1 à ' + CX.CONSERVATION_MAX + ')', n), h('small', { class: 'muted', text: 'Les mois échus sont supprimés à la connexion d’un administrateur. Durée à inscrire au registre des traitements.' }),
      h('label', { class: 'case' }, fin, h('span', { text: 'Garder aussi l’heure de fin de connexion' })), h('small', { class: 'muted', text: 'Utile pour savoir qui était connecté à un moment donné. À justifier auprès du délégué à la protection des données : elle rapproche l’historique d’un relevé de présence. Inconnue si le navigateur est fermé sans se déconnecter.' }),
      h('fieldset', {}, h('legend', { text: 'Rôles qui lisent l’historique, pour les agents de leurs services' }), h('div', { class: 'actions gauche' }, rs.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: x.r.libelle })); })), h('small', { class: 'muted', text: 'L’administrateur le lit toujours.' })),
      U.boutonEnregistrer(async function () {
        var m = Math.round(+n.value);
        if (!(m >= 1 && m <= CX.CONSERVATION_MAX)) throw new Error('Conservation : de 1 à ' + CX.CONSERVATION_MAX + ' mois.');
        await U.enregistrerConfig([['connexions', { conservationMois: m, fin: fin.checked, lecteurs: rs.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.r.code; }), noms: CX.options(cfg()).noms }]]);
      }));
  }
  function panneaux() {
    if (!lecteur()) return [h('section', { class: 'panneau' }, h('p', { class: 'muted', text: 'Réservé à l’administrateur et aux rôles choisis par l’établissement, sur les données réelles.' }))];
    if (vue.session !== s().utilisateur) { vue.resultat = null; vue.poste = vue.agent = ''; }
    bornes();
    var actif = CX.actif(cfg()), l = (vue.resultat && vue.resultat.liste) || [], visible = U.App.onglet === 'cadre-connexions' || U.App.sousOngletAdmin === 'connexions';
    if (!vue.resultat && !vue.enCours && visible && vue.session !== s().utilisateur) setTimeout(charger, 0);
    return [actif ? null : h('section', { class: 'panneau', 'data-connexions': 'inactif' }, h('p', { text: 'L’historique des connexions est désactivé. Il suit l’activité des agents : son activation, dans l’onglet Validations, demande l’avis du délégué à la protection des données, du responsable de la sécurité informatique et des représentants du personnel. Ce qui a déjà été inscrit reste lisible jusqu’à son échéance.' }),
        h('div', { class: 'actions gauche' }, h('button', { class: 'btn', type: 'button', onclick: function () { U.ouvrirFenetre('admin', 'validations'); } }, 'Ouvrir Validations'))),
      actif || l.length ? panneauPostes(l) : null, actif || l.length ? panneauHistorique(l) : null, estAdmin() ? panneauReglages() : null].filter(Boolean);
  }

  U.connexions = { inscrire: inscrire, lecteur: lecteur, panneaux: panneaux };
})();
