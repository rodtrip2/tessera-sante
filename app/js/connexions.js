// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — historique des connexions (0.158.0, demandes du porteur des 23 et 25 décembre 2026) : qui s'est connecté, quand,
 * depuis quel poste, sur le dossier habituel ou sur la copie du poste. Les postes vus par Tessera en sont tirés.
 *
 * Fonction « historique-connexions » de l'onglet Validations, livrée désactivée : elle suit l'activité des agents (délégué
 * à la protection des données, responsable de la sécurité informatique, représentants du personnel). Elle sert à la
 * sécurité des accès, jamais au contrôle du temps de travail :
 *   - l'heure de fin n'est gardée que si l'établissement le choisit ; aucune durée n'est calculée ni affichée ;
 *   - conservation de 6 mois, réglable de 1 à 12 (la CNIL conseille de 6 mois à 1 an pour les journaux), puis purge ;
 *   - lecture par le cadre pour les agents de ses services, et par l'administrateur.
 *
 * Mêmes protections que les traces des consultations (consultations.js, dont les règles communes sont reprises) : dossier
 * `connexions\AAAA\MM\` à part du journal, pour pouvoir purger ; une clé par fichier, emballée pour les clés de lecture
 * (« h-c.<service> », « h-e ») ; fichiers signés et numérotés. L'agent qui se connecte ne relit pas l'historique.
 * Un échec de connexion n'est pas inscrit : sans mot de passe juste, aucune clé n'est ouverte pour l'écrire.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./consultations.js'));
  else (root.SIC = root.SIC || {}).connexions = factory(root.SIC.consultations);
})(typeof self !== 'undefined' ? self : this, function (CS) {
  'use strict';
  var FONCTION = 'historique-connexions', DOSSIER = 'connexions';
  var CLE_ETAB = 'h-e', PREFIXE_SERVICE = 'h-c.';
  var LECTEURS_DEFAUT = ['CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'];
  var CONSERVATION_DEFAUT = 6, CONSERVATION_MAX = 12;   // mois
  var MODES = { reseau: 'dossier habituel', local: 'copie du poste, sans réseau', secours: 'dossier de secours' };
  var MOTIF_POSTE = /^[\w-]{4,60}$/;

  function V() {
    if (typeof self !== 'undefined' && self.SIC && self.SIC.validations) return self.SIC.validations;
    try { return require('./validations.js'); } catch (e) { return null; }
  }
  function texte(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max || 200) : ''; }

  /** Réglage `connexions` lu et validé : { conservationMois, fin, lecteurs: [rôles], noms: { poste: nom } }. */
  function options(config) {
    var r = (config && config.connexions) || {}, n = Math.round(+r.conservationMois), noms = {};
    Object.keys(r.noms && typeof r.noms === 'object' ? r.noms : {}).forEach(function (id) { var x = MOTIF_POSTE.test(id) && texte(r.noms[id], 40); if (x) noms[id] = x; });
    return {
      conservationMois: n >= 1 && n <= CONSERVATION_MAX ? n : CONSERVATION_DEFAUT, fin: r.fin === true,
      lecteurs: Array.isArray(r.lecteurs) ? r.lecteurs.filter(function (x) { return typeof x === 'string' && x && x !== 'ADMIN'; }) : LECTEURS_DEFAUT.slice(), noms: noms
    };
  }
  function actif(config) { var v = V(); return !!v && v.actif(config, FONCTION); }

  // ------------------------------------------------------------ Clés de lecture
  function cleService(sv) { return PREFIXE_SERVICE + sv; }
  function estCle(nom) { return nom === CLE_ETAB || String(nom).indexOf(PREFIXE_SERVICE) === 0; }
  function clesNecessaires(config) { return actif(config) ? [CLE_ETAB].concat(((config && config.services) || []).map(function (x) { return cleService(x.code); })) : []; }
  /** Remise d'une clé de lecture : rôle lecteur ; « h-e » aux rôles qui voient tous les services, sinon ceux du compte. */
  function aDroitCle(nom, compte, config, voitTous) {
    if (!compte || !estCle(nom) || !actif(config)) return false;
    var lect = options(config).lecteurs;
    if (!(compte.roles || []).some(function (r) { return lect.indexOf(r) >= 0; })) return false;
    return !!voitTous || (nom !== CLE_ETAB && (compte.services || []).indexOf(nom.slice(PREFIXE_SERVICE.length)) >= 0);
  }
  function clesPour(traces) {
    var res = [CLE_ETAB];
    (traces || []).forEach(function (t) { t.services.forEach(function (sv) { if (res.indexOf(cleService(sv)) < 0) res.push(cleService(sv)); }); });
    return res;
  }

  // ------------------------------------------------------------ Traces
  /**
   * { at, quoi ('debut' | 'fin'), session (repère qui réunit début et fin), poste (repère du poste), nom (du poste),
   * mode, version, services (ceux de l'agent) } ; null si elle est incomplète.
   */
  function trace(x, maintenant) {
    if (!x || typeof x !== 'object' || ['debut', 'fin'].indexOf(x.quoi) < 0 || !/^[a-f0-9]{8,32}$/.test(x.session || '')) return null;
    return { at: new Date(!isNaN(Date.parse(x.at)) ? x.at : maintenant || Date.now()).toISOString(), quoi: x.quoi, session: x.session, poste: MOTIF_POSTE.test(x.poste || '') ? x.poste : '', nom: texte(x.nom, 40),
      mode: Object.prototype.hasOwnProperty.call(MODES, x.mode) ? x.mode : 'reseau', version: texte(x.version, 20), services: (Array.isArray(x.services) ? x.services : []).filter(function (s) { return typeof s === 'string' && s; }).slice(0, 100) };
  }
  /** Connexions, de la plus récente à la plus ancienne : { at, fin, agent, poste, nom, mode, version, services, verifie }. */
  function connexions(traces) {
    var fins = {}, res = [];
    (traces || []).forEach(function (t) { if (t.quoi === 'fin') fins[t.agent + ' ' + t.session] = t.at; });
    (traces || []).forEach(function (t) { if (t.quoi === 'debut') res.push(Object.assign({}, t, { fin: fins[t.agent + ' ' + t.session] || '' })); });
    return res.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
  }
  /**
   * Nom du poste de chaque connexion : celui donné par l'administrateur, sinon le dernier saisi sur le poste, sinon son repère.
   * Un ordinateur ouvert dans plusieurs sessions Windows a plusieurs repères : le même nom les réunit (`cle`).
   */
  function nommer(liste, config) {
    var noms = Object.create(null), donnes = options(config).noms;
    (liste || []).forEach(function (c) { if (c.poste && c.nom && !(noms[c.poste] && noms[c.poste].le > c.at)) noms[c.poste] = { nom: c.nom, le: c.at }; });
    return (liste || []).map(function (c) {
      var n = c.poste ? (Object.prototype.hasOwnProperty.call(donnes, c.poste) && donnes[c.poste]) || (noms[c.poste] && noms[c.poste].nom) || '' : '';
      return Object.assign({}, c, { nomme: !!n, nomPoste: n || (c.poste ? 'Poste sans nom (repère ' + c.poste.slice(-4).toUpperCase() + ')' : 'Poste inconnu'), cle: n ? 'n:' + n.toLowerCase() : c.poste });
    });
  }
  /** Postes vus, d'après les connexions nommées : { cle, ids, nom, nomme, vu, version, mode, services }, le plus récemment vu d'abord. */
  function postes(liste) {
    var par = Object.create(null), res = [];
    (liste || []).forEach(function (c) {
      if (!c.cle) return;
      var p = par[c.cle];
      if (!p) res.push(p = par[c.cle] = { cle: c.cle, ids: [], nom: c.nomPoste, nomme: c.nomme, vu: '', services: [] });
      if (p.ids.indexOf(c.poste) < 0) p.ids.push(c.poste);
      if (c.at > p.vu) { p.vu = c.at; p.version = c.version; p.mode = c.mode; }
      c.services.forEach(function (sv) { if (p.services.indexOf(sv) < 0) p.services.push(sv); });
    });
    return res.sort(function (a, b) { return a.vu < b.vu ? 1 : -1; });
  }
  function filtrer(liste, f) {
    return (liste || []).filter(function (c) { return !(f.poste && c.cle !== f.poste) && !(f.agent && c.agent !== f.agent) && !(f.service && c.services.indexOf(f.service) < 0); });
  }

  // ------------------------------------------------------------ Conservation
  /** Mois échus parmi `mois` (« AAAA-MM ») pour une conservation de `n` mois : un mois part quand il est entièrement échu. */
  function moisAPurger(mois, maintenant, n) {
    var d = new Date(maintenant || Date.now()), p = new Date(d.getFullYear(), d.getMonth() - n, 1), seuil = p.getFullYear() + '-' + String(p.getMonth() + 1).padStart(2, '0');
    return (mois || []).filter(function (m) { return /^\d{4}-\d{2}$/.test(m) && m < seuil; }).sort();
  }
  function resume(v) {
    var o = options({ connexions: v }), n = Object.keys(o.noms).length;
    return 'conservation ' + o.conservationMois + ' mois ; heure de fin : ' + (o.fin ? 'gardée' : 'non gardée') + ' ; lecteurs : ' + (o.lecteurs.join(', ') || 'administrateur seul') + (n ? ' ; ' + n + ' poste(s) nommé(s)' : '');
  }

  return {
    FONCTION: FONCTION, DOSSIER: DOSSIER, MODES: MODES, LECTEURS_DEFAUT: LECTEURS_DEFAUT, CONSERVATION_DEFAUT: CONSERVATION_DEFAUT, CONSERVATION_MAX: CONSERVATION_MAX, CLE_ETAB: CLE_ETAB,
    options: options, actif: actif, cleService: cleService, estCle: estCle, clesNecessaires: clesNecessaires, aDroitCle: aDroitCle, clesPour: clesPour, trace: trace, connexions: connexions, nommer: nommer, postes: postes,
    filtrer: filtrer, moisAPurger: moisAPurger, resume: resume,
    // Règles communes à tout registre de traces
    parMois: CS.parMois, moisDe: CS.moisDe, moisEntre: CS.moisEntre, nomFichier: CS.nomFichier, lireNom: CS.lireNom, ecarts: CS.ecarts
  };
});
