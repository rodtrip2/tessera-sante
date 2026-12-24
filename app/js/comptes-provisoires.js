// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — comptes provisoires créés pendant un incident (0.147.0, décisions du porteur des 23 et 24 décembre 2026). Logique.
 *
 * Pendant un incident déclaré, le cadre crée pour ses services le compte d'un médecin ou d'un agent qui n'en a pas. Le
 * coffre n'est pas modifié (seul l'administrateur le signe) : le compte tient dans un fichier à part, écrit une fois,
 * `comptes-provisoires/<compte>.json`, signé par le cadre. Il porte la clé personnelle fermée par un mot de passe tiré au
 * hasard (80 bits), et les clés auxquelles la fonction donne droit, parmi celles que le cadre détient. Chaque session
 * vérifie la signature et que son auteur était cadre de ces services. L'administrateur valide (le compte entre au coffre) ou
 * refuse (nouvelles clés). Sans réponse, le compte est suspendu quelques jours après la fin de l'incident.
 * Exception à la règle « Clés à remettre » : fonction soumise à avis, livrée désactivée.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./attestation.js'));
  else (root.SIC = root.SIC || {}).comptesProvisoires = factory(root.SIC.attestation);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';
  var FONCTION = 'comptes-provisoires', FORMAT = 'tessera-compte-provisoire', JOURS = 7, JOUR = 86400000;
  /** Fonctions proposées : jamais cadre ni administrateur. */
  var FONCTIONS = [{ code: 'medecin', libelle: 'Médecin', role: 'MEDECIN' }, { code: 'interne', libelle: 'Interne', role: 'MEDECIN' }, { code: 'ide', libelle: 'Infirmier', role: 'IDE' },
    { code: 'as', libelle: 'Aide-soignant', role: 'AS' }, { code: 'secretaire', libelle: 'Secrétaire', role: 'SECRETAIRE' }];
  var ID = /^u[0-9a-f]{8}$/, LOGIN = /^[a-z0-9._-]{2,40}$/;

  function texte(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n || 80); }
  function fonction(code) { return FONCTIONS.filter(function (f) { return f.code === code; })[0] || null; }
  function inclus(a, b) { return a.every(function (x) { return (b || []).indexOf(x) >= 0; }); }
  /** Délai avant la suspension, en jours (1 à 90). */
  function jours(config) { var j = Math.round(+((config && config.comptesProvisoires) || {}).jours); return j >= 1 && j <= 90 ? j : JOURS; }

  /** L'auteur peut-il créer ou fermer un compte de ces services ? Cadre affecté à chacun d'eux, ou administrateur. */
  function auteurPermis(auteur, services) {
    if (!auteur || auteur.actif === false || auteur.provisoire || !services.length) return false;
    var r = auteur.roles || [];
    return r.indexOf('ADMIN') >= 0 || (r.indexOf('CADRE') >= 0 && inclus(services, auteur.services));
  }
  /** Contrôle avant la création ; `ctx` : { comptes, services (connus), incident (déclaré dans `d.incidentService`) }. Erreur en clair. */
  function controler(d, auteur, ctx) {
    if (!fonction(d.fonction)) throw new Error('Choisissez la fonction.');
    if (!texte(d.nom)) throw new Error('Indiquez le prénom et le nom.');
    if (!LOGIN.test(d.login || '')) throw new Error('Identifiant : lettres minuscules, chiffres, point, tiret (2 à 40 caractères).');
    if (!(d.services || []).length) throw new Error('Choisissez au moins un service.');
    if (!auteurPermis(auteur, d.services)) throw new Error('Un compte provisoire se crée par le cadre, pour ses services.');
    if (!ctx.incident) throw new Error('Un compte provisoire ne se crée que pendant un incident : activez d’abord le mode secours dans le service.');
    if ((ctx.comptes || []).some(function (c) { return c.login === d.login; })) throw new Error('L’identifiant « ' + d.login + ' » existe déjà.');
  }

  /** Texte signé par le cadre : tout le fichier sauf la signature. */
  function texteSigne(o) { var x = {}; Object.keys(o).forEach(function (k) { if (k !== 'signature') x[k] = o[k]; }); return 'Tessera compte provisoire|' + A.canonique(x); }
  /** Forme attendue d'un fichier de compte (avant toute vérification de signature). */
  function forme(o, id) {
    return !!o && typeof o === 'object' && o.format === FORMAT && o.v === 1 && ID.test(o.id || '') && (!id || o.id === id) && typeof o.donnees === 'string' && typeof o.ident === 'string' && typeof o.compte === 'string' &&
      typeof o.par === 'string' && !isNaN(Date.parse(o.le)) && typeof o.signature === 'string' && !!o.emb && o.emb.methode === 'mdp' && !!o.agent && typeof o.agent.publique === 'string' && typeof o.agent.signature === 'string' &&
      Array.isArray(o.enveloppes) && o.enveloppes.length < 5000 && o.enveloppes.every(function (e) { return e && e.pour === o.id && e.g !== 'm' && typeof e.cle === 'string'; });
  }
  /** Compte déchiffré d'un fichier, contrôlé : une fonction connue et ses seuls rôles ; null sinon. */
  function compte(x, o) {
    var f = x && fonction(x.fonction), sv = x && Array.isArray(x.services) ? x.services.filter(function (s) { return typeof s === 'string' && s; }) : [];
    if (!f || x.id !== o.id || !LOGIN.test(x.login || '') || !texte(x.nom) || !sv.length) return null;
    var i = x.incident || {};
    return { id: x.id, login: x.login, nom: texte(x.nom), roles: [f.role], services: sv, fonction: f.code, incident: { id: texte(i.id, 60), service: texte(i.service, 40) } };
  }

  /**
   * Décisions prises sur les comptes : { <compte>: { etat: 'refuse' | 'ferme', le, par, motif } }. `histo` : tous les
   * réglages `comptesProvisoiresDecisions` appliqués, pour qu'une décision prise sans réseau n'en efface pas une autre ;
   * un refus l'emporte sur une fermeture, et la première décision garde sa date.
   */
  function decisions(histo) {
    var r = {};
    (histo || []).forEach(function (e) {
      if (!e || e.cle !== 'comptesProvisoiresDecisions') return;
      var l = (e.valeur || {}).liste || {};
      Object.keys(l).forEach(function (id) {
        var d = l[id];
        if (!d || ['refuse', 'ferme'].indexOf(d.etat) < 0 || isNaN(Date.parse(d.le))) return;
        if (!r[id] || (r[id].etat === 'ferme' && d.etat === 'refuse')) r[id] = { etat: d.etat, le: d.le, par: texte(d.par, 40), motif: texte(d.motif, 200) };
      });
    });
    return r;
  }
  /** Le cadre ferme un compte de ses services ; le refus revient à l'administrateur. Contrôle du changement, à l'écriture et à la lecture. */
  function controlerDecisions(ancien, nouveau, auteur, comptes) {
    var a = (ancien || {}).liste || {}, n = (nouveau || {}).liste;
    if (!n || typeof n !== 'object') return false;
    return Object.keys(n).every(function (id) {
      if (JSON.stringify(a[id]) === JSON.stringify(n[id])) return true;
      var c = (comptes || []).filter(function (x) { return x.id === id && x.provisoire; })[0];
      return !a[id] && !!c && n[id].etat === 'ferme' && n[id].par === auteur.id && auteurPermis(auteur, c.services);
    });
  }
  /**
   * État d'un compte : { etat: 'actif' | 'a-valider' (incident clos) | 'suspendu' | 'ferme' | 'refuse', fin (ms ou null) }.
   * `clos` : fin de l'incident (ms), null s'il est en cours, undefined si l'agent ne peut pas le savoir (il n'a pas la clé du
   * module) : le délai part alors de la création.
   */
  function statut(le, decision, clos, delai, maintenant) {
    if (decision) return { etat: decision.etat, fin: Date.parse(decision.le) };
    var base = clos === undefined ? Date.parse(le) : clos;
    if (base === null) return { etat: 'actif', fin: null };
    var fin = base + delai * JOUR;
    return { etat: maintenant >= fin ? 'suspendu' : clos === undefined ? 'actif' : 'a-valider', fin: fin };
  }
  /** Incident terminé sans décision : à signaler à l'administrateur. */
  function attendDecision(st) { return st.etat === 'a-valider' || st.etat === 'suspendu'; }
  function ouvert(st) { return st.etat === 'actif' || st.etat === 'a-valider'; }
  var LIB = { actif: 'actif pendant l’incident', 'a-valider': 'à valider par l’administrateur', suspendu: 'suspendu, sans réponse de l’administrateur', ferme: 'fermé par le cadre', refuse: 'refusé par l’administrateur' };
  /** Pourquoi ce compte ne s'ouvre pas. */
  function refus(st) {
    return st.etat === 'suspendu' ? 'Ce compte provisoire est suspendu : l’administrateur ne l’a pas validé dans le délai prévu. Adressez-vous au cadre ou à l’administrateur.' : 'Ce compte provisoire a été ' + (st.etat === 'ferme' ? 'fermé par le cadre.' : 'refusé par l’administrateur.') + ' Vos saisies sont conservées.';
  }
  return { FONCTION: FONCTION, FORMAT: FORMAT, FONCTIONS: FONCTIONS, JOURS: JOURS, LIB: LIB, fonction: fonction, jours: jours, auteurPermis: auteurPermis, controler: controler, texteSigne: texteSigne, forme: forme, compte: compte,
    decisions: decisions, controlerDecisions: controlerDecisions, statut: statut, ouvert: ouvert, attendDecision: attendDecision, refus: refus };
});
