// SPDX-License-Identifier: EUPL-1.2
/*
 * Interface — comptes provisoires créés pendant un incident (0.147.0) : partie du cadre (Secours du DPI) et partie de
 * l'administrateur (Paramètres → Comptes). Règles : comptes-provisoires.js ; droits et clés : session.js.
 */
(function () {
  'use strict';
  var U = SIC.ui, h = U.h, CP = SIC.comptesProvisoires;
  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function actif() { return SIC.validations.actif(cfg(), CP.FONCTION); }
  function quand(iso) { return U.prescriptions.quand(iso); }
  function libFonction(c) { return (CP.fonction(c.fonction) || {}).libelle || ''; }
  function services(l) { return l.map(U.libService).join(', '); }
  function etat(c) {
    var p = c.provisoire, fin = p.fin ? new Date(p.fin).toISOString() : '';
    return CP.LIB[p.etat] + (p.etat === 'a-valider' ? ', suspendu le ' + quand(fin) + ' sans réponse' : p.etat === 'actif' ? '' : ' le ' + quand(fin)) + (p.motif ? ' (' + p.motif + ')' : '');
  }
  function ligne(c, actions) {
    return h('div', { class: 'se-ligne', 'data-compte': c.login }, h('div', { class: 'se-corps' }, h('b', { text: c.provisoire.nom }),
      h('span', { text: libFonction(c) + ', ' + services(c.services) + ' ; identifiant ' + c.login + ' ; créé le ' + quand(c.provisoire.le) + ' par ' + s().nomAuteur(c.provisoire.par) }),
      h('span', { class: 'badge ' + (c.provisoire.etat === 'actif' ? 'ok' : c.provisoire.etat === 'a-valider' ? 'warn' : ''), text: etat(c) })), h('div', { class: 'en-ligne se-actions' }, actions));
  }
  function bouton(texte, classe, nom, action) { return h('button', { class: 'btn petit ' + classe, type: 'button', 'aria-label': texte.replace('…', '') + ' : ' + nom, onclick: action }, texte); }
  function dialogueMotif(titre, texte, libelle, action) {
    var motif = h('input', { type: 'text', maxlength: 200 });
    return U.modale(titre, h('div', { class: 'pile' }, h('p', { text: texte }), h('label', {}, 'Motif (obligatoire)', motif)), [{ texte: 'Annuler' }, { texte: libelle, classe: 'danger', action: async function () { await action(motif.value); U.rendreContenu(); } }]);
  }

  // ------------------------------------------------------------ Cadre
  /** Compte lui-même, sans les droits prêtés : un prêt ne permet pas de créer un compte. */
  function moi() { return s().utilisateur || {}; }
  /** `incidents` : incidents en cours des services affichés. */
  function dialogueCreer(incidents) {
    var miens = (cfg().services || []).map(function (x) { return x.code; }).filter(function (x) { return CP.auteurPermis(moi(), [x]); }), possibles = incidents.map(function (i) { return i.service; });
    var nom = h('input', { type: 'text', maxlength: 80, autocomplete: 'off' }), login = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', autocapitalize: 'none', spellcheck: false });
    var fonction = h('select', {}, [h('option', { value: '', text: 'À choisir' })].concat(CP.FONCTIONS.map(function (f) { return h('option', { value: f.code, text: f.libelle }); })));
    var cases = miens.map(function (x) { return { code: x, cb: h('input', { type: 'checkbox', checked: possibles.length === 1 && possibles[0] === x }) }; });
    return U.modale('Créer un compte provisoire', h('div', { class: 'pile' },
      h('p', { class: 'info', text: 'Vérifiez l’identité de la personne. Son compte s’ouvre tout de suite sur ce poste, et sur les autres après le prochain échange. L’administrateur le valide ou le refuse après l’incident.' }),
      h('div', { class: 'grille-2' }, h('label', {}, 'Prénom et nom', nom), h('label', {}, 'Identifiant', login), h('label', {}, 'Fonction', fonction)),
      h('fieldset', {}, h('legend', { text: 'Services' }), cases.map(function (x) { return h('label', { class: 'case' }, x.cb, h('span', { text: U.libService(x.code) })); }))),
    [{ texte: 'Annuler' }, { texte: 'Créer le compte', classe: 'primaire', action: async function () {
      var svs = cases.filter(function (x) { return x.cb.checked; }).map(function (x) { return x.code; });
      if (svs.length && !svs.some(function (x) { return possibles.indexOf(x) >= 0; })) throw new Error('Choisissez au moins un service où le mode secours est activé.');
      var r = await s().creerCompteProvisoire({ nom: nom.value, login: login.value, fonction: fonction.value, services: svs, incidentService: svs.filter(function (x) { return possibles.indexOf(x) >= 0; })[0] });
      setTimeout(function () { montrer(nom.value.trim(), r); U.rendreContenu(); }, 0);
    } }], { large: true });
  }
  function montrer(nom, r) {
    U.modale('Compte provisoire créé', h('div', { class: 'pile' }, h('p', { text: 'Mot de passe de ' + nom + ', à lui remettre en main propre. Il n’est affiché qu’une fois.' }), h('p', { text: 'Identifiant : ' + r.login }), h('p', { class: 'code-secours', text: r.motDePasse }),
      r.manquantes.length ? h('p', { class: 'info', text: 'Vous n’avez pas vous-même accès à : ' + r.manquantes.join(', ') + '. Ce compte n’y aura pas accès avant sa validation.' }) : null), [{ texte: 'J’ai noté le mot de passe', classe: 'primaire' }]);
  }
  function panneauCadre(incidents) {
    if (!actif() || s().formation) return null;
    var l = s().comptesProvisoires(), ici = incidents.filter(function (i) { return CP.auteurPermis(moi(), [i.service]); });
    if (!l.length && !ici.length) return null;
    return h('section', { class: 'panneau pile', 'data-panneau': 'comptes-provisoires' }, h('h2', { text: 'Comptes provisoires' }),
      h('p', { class: 'muted', text: 'Pour un médecin ou un agent sans compte, pendant l’incident. Après l’incident, l’administrateur valide ou refuse ; sans réponse après ' + CP.jours(cfg()) + ' jour(s), le compte est suspendu. Les saisies faites sont gardées.' }),
      l.map(function (x) { return ligne(x, !s().apercu && CP.ouvert(x.provisoire) && CP.auteurPermis(moi(), x.services) ? [bouton('Fermer…', '', x.provisoire.nom, function () {
        dialogueMotif('Fermer le compte provisoire', x.provisoire.nom + ' ne pourra plus se connecter sur ce poste, ni sur les autres dès qu’ils auront reçu l’information. Ses saisies sont gardées.', 'Fermer le compte', function (m) { return s().fermerCompteProvisoire(x.id, m); });
      })] : null); }),
      ici.length && !s().apercu ? h('div', { class: 'en-ligne' }, h('button', { class: 'btn', type: 'button', onclick: function () { dialogueCreer(ici); } }, 'Créer un compte provisoire…')) : null);
  }

  // ------------------------------------------------------------ Administrateur
  function dialogueValider(x) {
    var login = h('input', { type: 'text', maxlength: 40, value: x.login, autocomplete: 'off' }), fin = h('input', { type: 'date' });
    return U.modale('Valider le compte', h('div', { class: 'pile' }, h('p', { text: x.provisoire.nom + ' (' + libFonction(x) + ', ' + services(x.services) + ') reçoit un compte ordinaire. Son mot de passe reste le même et devra être changé à la prochaine connexion. Ses rôles et ses services se modifient ensuite dans la liste des comptes.' }),
      h('div', { class: 'grille-2' }, h('label', {}, 'Identifiant', login), h('label', {}, 'Fin de validité (facultatif)', fin))),
    [{ texte: 'Annuler' }, { texte: 'Valider le compte', classe: 'primaire', action: async function () { await s().validerCompteProvisoire(x.id, { login: login.value, finValidite: fin.value }); U.toast('Compte validé : ' + x.provisoire.nom + '.'); U.rendreContenu(); } }]);
  }
  function panneauAdmin() {
    if (s().formation || !s().comptesProvisoires || !(s().roles() || []).some(function (r) { return r === 'ADMIN'; })) return null;
    var l = s().comptesProvisoires();
    if (!actif() && !l.length) return null;
    var jours = h('input', { type: 'number', min: 1, max: 90, value: CP.jours(cfg()), 'aria-label': 'Jours avant la suspension' });
    return h('section', { class: 'panneau pile', 'data-panneau': 'comptes-provisoires' }, h('h2', { text: 'Comptes provisoires' }),
      h('p', { class: 'muted', text: 'Créés par un cadre pendant un incident. Vérifiez l’identité et la fonction avec le cadre. Un refus ferme le compte et remplace les clés qu’il avait reçues ; ses saisies sont gardées.' }),
      actif() ? null : h('p', { class: 'info', text: 'Fonction désactivée (onglet « Validations ») : ces comptes ne s’ouvrent plus.' }),
      l.length ? l.map(function (x) { return ligne(x, x.provisoire.etat === 'refuse' ? null : [bouton('Valider…', 'primaire', x.provisoire.nom, function () { dialogueValider(x); }), bouton('Refuser…', 'danger', x.provisoire.nom, function () {
        dialogueMotif('Refuser le compte', x.provisoire.nom + ' ne pourra plus se connecter, et les clés reçues seront remplacées pour la suite. Le motif est montré au cadre.', 'Refuser le compte', function (m) { return s().refuserCompteProvisoire(x.id, m); });
      })]); }) : h('p', { text: 'Aucun compte provisoire.' }),
      h('div', { class: 'en-ligne' }, h('label', {}, 'Suspension sans réponse, en jours après l’incident', jours), h('button', { class: 'btn', type: 'button', onclick: async function () {
        var n = +jours.value;
        if (!(n >= 1 && n <= 90 && n === Math.round(n))) return U.alerte('Indiquez un nombre de jours entre 1 et 90.');
        try { await U.enregistrerConfig([['comptesProvisoires', { jours: n }]]); U.toast('Délai enregistré.'); U.rendreContenu(); } catch (e) { U.alerte(e.message); }
      } }, 'Enregistrer le délai')));
  }
  U.comptesProvisoires = { panneauCadre: panneauCadre, panneauAdmin: panneauAdmin };
})();
