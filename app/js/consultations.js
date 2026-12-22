// SPDX-License-Identifier: EUPL-1.2
/*
 * Socle — traçabilité des consultations des dossiers patients (lot ANS-3 de l'audit, 0.101.0 ; décisions du porteur du
 * 13 décembre 2026).
 *
 * Jusqu'ici, seules les écritures étaient tracées (journal). Désormais, chaque ouverture du dossier d'un patient laisse
 * une trace : qui, quand, quel patient, depuis quel écran et pour quel service, avec la mention « hors de ses services ».
 * Les listes (liste des patients, chambres, agenda, tableau d'Isocont) ne sont pas tracées : seules les fiches le sont.
 *
 * Choix du porteur (13 décembre 2026) :
 *   - traces hors du journal (qui est en ajout seul) pour pouvoir les purger à la fin de leur durée de conservation :
 *     dossier `consultations\AAAA\MM\` du partage, un fichier par lot (un agent, quelques minutes de travail) ;
 *   - fonction « tracabilite-consultations » de l'onglet Validations, livrée désactivée (elle trace l'activité des
 *     agents : délégué à la protection des données, représentants du personnel, responsable de la sécurité informatique) ;
 *   - conservation par défaut : 5 ans, réglable par l'administrateur.
 *
 * Sécurité : chaque lot a sa propre clé, emballée pour les clés de lecture des traces (« r-c.<service> » pour le cadre du
 * service, « r-e » pour les rôles qui voient tous les services) avec leur partie publique attestée : l'agent qui écrit
 * ne peut pas relire les traces des autres. Le lot est signé par son auteur (signature des saisies) et numéroté : un lot
 * supprimé hors de l'outil laisse un trou dans la numérotation, signalé à l'écran. Limite : seule l'application trace ;
 * une personne qui détient une clé et lit les fichiers du partage sans passer par Tessera ne laisse pas de trace.
 *
 * Ce fichier ne contient que des règles, testables sous Node ; l'écriture et la lecture sont dans session.js et store.js,
 * l'interface dans ui-consultations.js.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).consultations = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FONCTION = 'tracabilite-consultations';
  /** Écrans tracés, réglables par l'administrateur (le registre des consultations est toujours tracé). */
  var ECRANS = [
    { code: 'fiche', libelle: 'Fiche du patient (Patients)' },
    { code: 'isocont', libelle: 'Mesures d’isolement et de contention du patient' },
    { code: 'clinique', libelle: 'Données cliniques du séjour' },
    { code: 'prescriptions', libelle: 'Prescriptions du patient' },
    { code: 'export', libelle: 'Exports et impressions au nom du patient (décompte, droit d’accès)' }
  ];
  var AUTRES = { registre: 'Registre des consultations', purge: 'Purge des traces échues' };
  var LECTEURS_DEFAUT = ['CADRE', 'CADRE_SUP', 'DIRECTEUR_SOINS'];
  var CONSERVATION_DEFAUT = 5;   // années (décision du porteur du 13 décembre 2026)
  var CONSERVATION_MAX = 30;
  var CLE_ETAB = 'r-e', PREFIXE_SERVICE = 'r-c.';
  var LOT_MAX = 25;              // traces par fichier au plus
  var DELAI_LOT = 20000;         // ms : un lot est écrit au plus tard 20 secondes après la première trace en attente

  function V() {
    if (typeof self !== 'undefined' && self.SIC && self.SIC.validations) return self.SIC.validations;
    try { return require('./validations.js'); } catch (e) { return null; }
  }
  function texte(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max || 200) : ''; }
  function codes(l) { return ECRANS.map(function (e) { return e.code; }).filter(function (c) { return l.indexOf(c) >= 0; }); }

  /** Réglage `consultations` lu et validé : { conservationAns, ecrans: [codes], lecteurs: [rôles] }. */
  function options(config) {
    var r = (config && config.consultations) || {};
    var ans = Math.round(+r.conservationAns);
    return {
      conservationAns: ans >= 1 && ans <= CONSERVATION_MAX ? ans : CONSERVATION_DEFAUT,
      ecrans: Array.isArray(r.ecrans) ? codes(r.ecrans) : ECRANS.map(function (e) { return e.code; }),
      lecteurs: Array.isArray(r.lecteurs) ? r.lecteurs.filter(function (x) { return typeof x === 'string' && x && x !== 'ADMIN'; }) : LECTEURS_DEFAUT.slice()
    };
  }
  /** La fonction est-elle activée dans l'établissement (onglet Validations) ? */
  function actif(config) { var v = V(); return !!v && v.actif(config, FONCTION); }
  /** Cet écran est-il tracé ? */
  function aTracer(config, ecran) {
    if (!actif(config)) return false;
    if (AUTRES[ecran]) return true;
    return options(config).ecrans.indexOf(ecran) >= 0;
  }
  function libelleEcran(code) { var e = ECRANS.filter(function (x) { return x.code === code; })[0]; return e ? e.libelle : (AUTRES[code] || code); }

  // ------------------------------------------------------------ Clés de lecture des traces
  function cleService(sv) { return PREFIXE_SERVICE + sv; }
  function estCle(nom) { return nom === CLE_ETAB || String(nom).indexOf(PREFIXE_SERVICE) === 0; }
  /** Clés à créer par l'administrateur : une par service, une pour l'établissement (fonction activée seulement). */
  function clesNecessaires(config) {
    if (!actif(config)) return [];
    return [CLE_ETAB].concat(((config && config.services) || []).map(function (x) { return cleService(x.code); }));
  }
  /**
   * Remise d'une clé de lecture à un compte (l'administrateur l'a toujours, règle commune) : rôle lecteur (réglage
   * `lecteurs`) ; « r-e » aux rôles qui voient tous les services, « r-c.<service> » aussi aux agents affectés au service.
   */
  function aDroitCle(nom, compte, config, voitTous) {
    if (!compte || !estCle(nom) || !actif(config)) return false;
    var lect = options(config).lecteurs;
    if (!(compte.roles || []).some(function (r) { return lect.indexOf(r) >= 0; })) return false;
    if (nom === CLE_ETAB) return !!voitTous;
    return !!voitTous || (compte.services || []).indexOf(nom.slice(PREFIXE_SERVICE.length)) >= 0;
  }
  /** Clés pour lesquelles un lot est chiffré : l'établissement et chaque service concerné par ses traces. */
  function clesPour(traces) {
    var res = [CLE_ETAB];
    (traces || []).forEach(function (t) { if (t.service && res.indexOf(cleService(t.service)) < 0) res.push(cleService(t.service)); });
    return res;
  }

  // ------------------------------------------------------------ Traces
  /**
   * Trace normalisée : { at (ISO), ecran, patient (identifiant ; vide pour le registre), service, hors (patient hors des
   * services de l'agent), detail (précision courte : séjour, export…) } ; null si elle est incomplète.
   */
  function trace(x, maintenant) {
    if (!x || typeof x !== 'object') return null;
    var ecran = texte(x.ecran, 30);
    if (!ecran || !(AUTRES[ecran] || ECRANS.some(function (e) { return e.code === ecran; }))) return null;
    var patient = texte(x.patient, 80);
    if (!patient && !AUTRES[ecran]) return null;
    var at = x.at && !isNaN(Date.parse(x.at)) ? new Date(x.at).toISOString() : new Date(maintenant || Date.now()).toISOString();
    return { at: at, ecran: ecran, patient: patient, service: texte(x.service, 40), hors: !!x.hors, detail: texte(x.detail, 200) };
  }
  /** Mois d'une date ISO : « AAAA-MM ». */
  function moisDe(iso) { return String(iso || '').slice(0, 7); }
  /** Traces regroupées par mois (un fichier par mois et par lot). */
  function parMois(traces) {
    var r = {};
    (traces || []).forEach(function (t) { (r[moisDe(t.at)] = r[moisDe(t.at)] || []).push(t); });
    return r;
  }
  function sur(agent) { return String(agent || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'inconnu'; }
  /** Nom du fichier d'un lot : <agent>-<numéro sur 6 chiffres>-<aléa>.json. */
  function nomFichier(agent, n, alea) { return sur(agent) + '-' + String(n).padStart(6, '0') + '-' + String(alea || '').replace(/[^a-f0-9]/g, '').slice(0, 12) + '.json'; }
  var MOTIF_NOM = /^([a-zA-Z0-9_-]+)-(\d{6,})-([a-f0-9]{1,12})\.json$/;
  function lireNom(nom) { var m = MOTIF_NOM.exec(nom || ''); return m ? { agent: m[1], n: +m[2] } : null; }

  // ------------------------------------------------------------ Lots supprimés hors de l'outil
  /**
   * Trous de la numérotation des lots de chaque agent. `lots` : [{ agent, n }] des mois relus ; `reperes` : { agent: n }
   * (dernier numéro écrit par l'agent) ; `complet` : la période relue couvre toutes les traces conservées (sinon, seuls
   * les trous entre le premier et le dernier lot lus comptent, et le repère n'est comparé qu'au dernier mois).
   * Retourne [{ agent, manquants: [n…] }] (au plus 50 numéros par agent).
   */
  function ecarts(lots, reperes, complet) {
    var par = {};
    (lots || []).forEach(function (l) { if (l && l.agent && l.n > 0) (par[l.agent] = par[l.agent] || {})[l.n] = true; });
    var agents = Object.keys(par);
    if (complet) Object.keys(reperes || {}).forEach(function (a) { if (agents.indexOf(a) < 0 && reperes[a] > 0) agents.push(a); });
    var res = [];
    agents.sort().forEach(function (a) {
      var vus = Object.keys(par[a] || {}).map(Number).sort(function (x, y) { return x - y; });
      var min = vus.length ? vus[0] : 1, max = vus.length ? vus[vus.length - 1] : 0, haut = complet ? Math.max(max, (reperes || {})[a] || 0) : max, manque = [];
      for (var n = min; n <= haut && manque.length < 50; n++) if (!(par[a] || {})[n]) manque.push(n);
      if (manque.length) res.push({ agent: a, manquants: manque });
    });
    return res;
  }

  // ------------------------------------------------------------ Conservation
  /** Premier mois conservé (« AAAA-MM ») : les mois antérieurs sont échus. */
  function premierMoisConserve(maintenant, ans) {
    var d = new Date(maintenant || Date.now());
    return String(d.getFullYear() - ans).padStart(4, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  /** Mois échus parmi `mois` (« AAAA-MM ») pour une conservation de `ans` années. */
  function moisAPurger(mois, maintenant, ans) {
    var p = premierMoisConserve(maintenant, ans);
    return (mois || []).filter(function (m) { return /^\d{4}-\d{2}$/.test(m) && m < p; }).sort();
  }

  // ------------------------------------------------------------ Consultation du registre
  /** Mois de `du` à `au` inclus (« AAAA-MM »), 120 au plus. */
  function moisEntre(du, au) {
    var r = [], a = /^(\d{4})-(\d{2})$/.exec(du || ''), b = /^(\d{4})-(\d{2})$/.exec(au || '');
    if (!a || !b) return r;
    var y = +a[1], m = +a[2];
    while ((y < +b[1] || (y === +b[1] && m <= +b[2])) && r.length < 120) { r.push(y + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; y++; } }
    return r;
  }
  /**
   * Traces filtrées (patient, agent, service, écran ; services lisibles du lecteur, null = tous), de la plus récente à
   * la plus ancienne.
   */
  function filtrer(traces, f) {
    f = f || {};
    return (traces || []).filter(function (t) {
      if (f.services && t.service && f.services.indexOf(t.service) < 0) return false;
      if (f.patient && t.patient !== f.patient) return false;
      if (f.agent && t.agent !== f.agent) return false;
      if (f.service && t.service !== f.service) return false;
      if (f.ecran && t.ecran !== f.ecran) return false;
      if (f.hors && !t.hors) return false;
      return true;
    }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  }
  /** Lignes du CSV (en-tête compris) ; `noms` : { agent(id), patient(id), service(code) } → libellés. */
  function lignes(traces, noms) {
    noms = noms || {};
    function n(fn, v) { try { return (fn && fn(v)) || v || ''; } catch (e) { return v || ''; } }
    return [['Date', 'Heure', 'Agent', 'Patient', 'Service', 'Écran', 'Hors de ses services', 'Précision', 'Signature']].concat((traces || []).map(function (t) {
      var d = new Date(t.at);
      return [isNaN(d) ? '' : d.toLocaleDateString('fr-FR'), isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }), n(noms.agent, t.agent), t.patient ? n(noms.patient, t.patient) : '', t.service ? n(noms.service, t.service) : '',
        libelleEcran(t.ecran), t.hors ? 'oui' : '', t.detail || '', t.verifie === 'ok' ? 'vérifiée' : t.verifie === 'provisoire' || t.verifie === 'ancienne' ? 'à confirmer' : 'non vérifiée'];
    }));
  }
  /** Résumé lisible du réglage (journal). */
  function resume(v) {
    var o = options({ consultations: v });
    return 'conservation ' + o.conservationAns + ' an' + (o.conservationAns > 1 ? 's' : '') + ' ; écrans : ' + (o.ecrans.map(libelleEcran).join(', ') || 'aucun') + ' ; lecteurs : ' + (o.lecteurs.join(', ') || 'administrateur seul');
  }

  return {
    FONCTION: FONCTION, ECRANS: ECRANS, AUTRES: AUTRES, LECTEURS_DEFAUT: LECTEURS_DEFAUT, CONSERVATION_DEFAUT: CONSERVATION_DEFAUT, CONSERVATION_MAX: CONSERVATION_MAX,
    CLE_ETAB: CLE_ETAB, LOT_MAX: LOT_MAX, DELAI_LOT: DELAI_LOT,
    options: options, actif: actif, aTracer: aTracer, libelleEcran: libelleEcran, cleService: cleService, estCle: estCle, clesNecessaires: clesNecessaires,
    aDroitCle: aDroitCle, clesPour: clesPour, trace: trace, moisDe: moisDe, parMois: parMois, nomFichier: nomFichier, lireNom: lireNom, ecarts: ecarts,
    premierMoisConserve: premierMoisConserve, moisAPurger: moisAPurger, moisEntre: moisEntre, filtrer: filtrer, lignes: lignes, resume: resume
  };
});
