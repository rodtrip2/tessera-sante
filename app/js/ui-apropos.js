// SPDX-License-Identifier: EUPL-1.2
/* Administration → À propos : licence, crédits, code source, signalement d'un problème ou demande d'amélioration. */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h;
  var DEPOT = 'https://github.com/tessera-sante/tessera-sante';
  var EUPL_FR = 'https://interoperable-europe.ec.europa.eu/collection/eupl/eupl-text-eupl-12';

  function lien(url, texte, classe) {
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: classe || null }, texte);
  }
  function urlSignalement(modele) {
    return DEPOT + '/issues/new?template=' + modele + '&version=' + encodeURIComponent(SIC.VERSION);
  }

  function panneau() {
    var infosTech = 'Version ' + SIC.VERSION + ' — navigateur : ' + navigator.userAgent;
    var copie = h('button', { class: 'btn', type: 'button', onclick: async function () {
      try { await navigator.clipboard.writeText(infosTech); U.toast('Informations copiées : collez-les dans votre signalement.'); }
      catch (e) { U.toast('Copie impossible : recopiez la version ' + SIC.VERSION + '.'); }
    } }, 'Copier la version et le navigateur');

    return [
      h('section', { class: 'panneau' }, h('h2', { text: 'Tessera Santé' }),
        h('p', { text: 'Version ' + SIC.VERSION + '. Plateforme d’organisation d’un service de soins, faite d’un socle commun (comptes, droits, chiffrement, journal, sauvegardes) et de modules activés par service : Patients (fiche commune), Isolement et contention (durées, communications au juge des libertés et de la détention, registre et statistiques, article L. 3222-5-1 du code de la santé publique), Agenda du service.' }),
        h('p', { class: 'muted', text: 'Le module Isolement et contention reprend l’application Suivi des mesures d’isolement et de contention (version 1.67), dont il garde les règles.' }),
        h('p', { class: 'muted', text: 'L’outil ne constitue pas un dispositif médical et ne remplace ni le dossier patient informatisé, ni la prescription médicale, ni le jugement des professionnels.' })),

      h('section', { class: 'panneau' }, h('h2', { text: 'Licence' }),
        h('p', {}, 'Logiciel libre distribué sous la ', h('b', { text: 'Licence publique de l’Union européenne (EUPL) version 1.2' }),
          '. Vous pouvez l’utiliser, l’étudier, le modifier et le redistribuer, y compris dans un autre établissement ; une version modifiée et redistribuée doit rester sous la même licence (ou une licence compatible) et son code source rester accessible.'),
        h('p', { class: 'muted', text: 'Le logiciel est fourni « en l’état », sans garantie ni responsabilité de ses auteurs (articles 7 et 8 de l’EUPL). Chaque établissement reste responsable de son déploiement, de son paramétrage et de la validation des règles par sa direction, son service informatique (DSI ou direction du numérique, selon l’établissement) et son délégué à la protection des données (DPO, référent RGPD).' }),
        h('p', {}, '© 2026 Roddy Ricart et les contributeurs du projet — droits d’auteur, logiciel distribué sous licence EUPL 1.2. ', lien(EUPL_FR, 'Texte officiel de l’EUPL 1.2 en français'), ' — fichiers LICENSE et NOTICE du dépôt.')),

      h('section', { class: 'panneau' }, h('h2', { text: 'Crédits' }),
        h('ul', { class: 'liste-credits' },
          h('li', {}, h('b', { text: 'Conception et pilotage : ' }), 'Roddy Ricart, faisant fonction cadre de santé (CHHA, pôle santé mentale, UHP). Projet réalisé sur son temps libre, à partir du classeur de suivi utilisé dans son service.'),
          h('li', {}, h('b', { text: 'Développement : ' }), 'réalisé avec l’assistance de Claude, assistant d’intelligence artificielle d’Anthropic.'),
          h('li', {}, h('b', { text: 'Contributeurs : ' }), 'toute personne ayant proposé une correction ou une amélioration — liste sur la page du projet.'),
          h('li', {}, h('b', { text: 'Références : ' }), 'article L. 3222-5-1 du code de la santé publique ; instruction ministérielle du 29 mars 2022 ; recommandations de la HAS (2017) sur l’isolement et la contention en psychiatrie générale.'),
          h('li', {}, h('b', { text: 'Composants tiers : ' }), 'aucun. L’application est écrite en HTML, CSS et JavaScript, sans bibliothèque externe ni service en ligne.'))),

      h('section', { class: 'panneau' }, h('h2', { text: 'Code source, signalements et suggestions' }),
        h('p', {}, 'Le code source, la documentation et le kit de déploiement sont publics : ', lien(DEPOT, 'github.com/tessera-sante/tessera-sante'), '.'),
        h('div', { class: 'alerte' }, h('b', { text: 'Aucune donnée réelle dans un signalement. ' }),
          'Les signalements sont publics : n’y mettez jamais de nom, d’IPP, de date de naissance, de capture d’écran de données réelles ni de nom d’agent. Reproduisez le problème en mode démonstration ou formation, avec des données fictives.'),
        h('div', { class: 'actions gauche' },
          lien(urlSignalement('signaler-un-probleme.yml'), 'Signaler un problème', 'btn primaire'),
          lien(urlSignalement('demande-amelioration.yml'), 'Demander une amélioration', 'btn'),
          copie),
        h('small', { class: 'muted', text: 'Les liens s’ouvrent dans un nouvel onglet sur GitHub (compte gratuit nécessaire) et demandent un accès à Internet, souvent indisponible depuis le réseau de l’hôpital : faites alors le signalement depuis un autre poste, en notant la version (' + SIC.VERSION + '). L’outil lui-même n’envoie jamais aucune donnée.' })),
      sectionChrono()
    ];
  }

  /**
   * Chronomètre de l'ouverture sur ce poste (0.116.0, demande du porteur du 15 décembre 2026) : où passe le temps avant
   * l'écran de connexion et pendant la connexion. Mesures gardées en mémoire, jamais écrites ni transmises.
   */
  function sectionChrono() {
    var App = U.App || {}, dem = App.chronoDemarrage ? Object.assign({}, App.chronoDemarrage, { suite: SIC.chargement ? SIC.chargement.etat() : null }) : null;
    var l = SIC.Session.lignesChrono(dem, App.session && App.session.chronometre ? App.session.chronometre() : null);
    function tableau(titre, lignes) {
      if (!lignes.length) return null;
      return h('div', { class: 'pile' }, h('h3', { text: titre }),
        h('table', { class: 'tableau-chrono' }, h('tbody', {}, lignes.map(function (x) {
          return h('tr', {}, h('th', { scope: 'row', text: x.libelle }), h('td', { text: x.duree }), h('td', { class: 'muted', text: x.detail }));
        }))));
    }
    var texte = ['Version ' + SIC.VERSION].concat(l.avant.concat(l.connexion).map(function (x) { return x.libelle + ' : ' + x.duree + (x.detail ? ' (' + x.detail + ')' : ''); }))
      .concat(l.journaux.map(function (j) { return 'Journal ' + j.nom + ' : ' + j.duree; })).join('\n');
    var copie = h('button', { class: 'btn', type: 'button', onclick: async function () {
      try { await navigator.clipboard.writeText(texte); U.toast('Mesures copiées.'); } catch (e) { U.toast('Copie impossible : recopiez les mesures.'); }
    } }, 'Copier les mesures');
    return h('section', { class: 'panneau' }, h('h2', { text: 'Vitesse d’ouverture sur ce poste' }),
      h('p', { class: 'muted', text: 'Temps mesurés à la dernière ouverture de l’outil et à la dernière connexion sur ce poste, pour repérer ce qui ralentit. Ces mesures restent dans le navigateur : elles ne sont ni enregistrées ni transmises.' }),
      tableau('Avant l’écran de connexion', l.avant),
      tableau('Dernière connexion', l.connexion),
      l.journaux.length ? h('p', { class: 'muted', text: 'Lectures les plus longues (journaux lus en même temps) : ' + l.journaux.map(function (j) { return j.nom + ' ' + j.duree; }).join(', ') + '.' }) : null,
      l.avant.length || l.connexion.length ? h('div', { class: 'actions gauche' }, copie, U.essais.bouton('btn')) : h('p', { class: 'muted', text: 'Aucune mesure pour le moment.' }));
  }

  /** Fenêtre « À propos », accessible à tous les agents depuis l'en-tête. */
  function modale() {
    U.modale('À propos', h('div', { class: 'pile' }, panneau()), [{ texte: 'Fermer' }], { large: true });
  }

  U.apropos = { panneau: panneau, modale: modale, DEPOT: DEPOT };
})();
