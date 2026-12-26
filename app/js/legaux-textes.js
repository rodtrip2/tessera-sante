// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Documents légaux — catalogue des documents, destinataires proposés et modèles fournis (0.164.0).
 *
 * Textes de référence : code de la santé publique, articles L. 3211-1 et suivants (soins sans consentement), L. 3222-5-1
 * et R. 3211-31 et suivants (isolement et contention). Les modèles fournis sont une base : l'établissement les remplace
 * par les siens. Aucun texte clinique n'est proposé : les rubriques médicales sont écrites par le médecin.
 *
 * Écriture d'un modèle : une ligne qui commence par « # » est un titre centré, « ## » un intertitre en gras ; un champ
 * s'écrit entre doubles accolades, comme dans le module Documents (remplissage.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SIC = root.SIC || {}).legauxTextes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PATIENT = '{{Nom}} {{Prénom}}, né(e) le {{Date de naissance}}, identifiant {{IPP}}';
  var MESURE = 'Admis(e) en soins psychiatriques sans consentement le {{Date et heure d’admission}} ({{Mode de soins}}).';
  var TETE = '{{Destinataire}}\n{{Adresse du destinataire}}\n\nRéférence : {{Référence}}\n\n';
  var FIN_MED = '\n\nExamen du {{Date de l’examen}}\n{{Signataire}}';
  var FIN_DIR = '\n\nFait le {{Date de l’examen}}\n{{Signataire}}';
  function certificat(titre, article, rubriques, plus) {
    return '# ' + titre + '\n' + article + '\n\nJe soussigné(e), {{Signataire}}, certifie avoir examiné le {{Date de l’examen}} :\n' + PATIENT + '\n' + MESURE + '\n' + (plus ? '\n' + plus + '\n' : '')
      + rubriques.map(function (r) { return '\n## ' + r + '\n{{' + r + '}}\n'; }).join('') + FIN_MED;
  }
  function decision(titre, article, corps) { return TETE + '# ' + titre + '\n' + article + '\n\nConcernant : ' + PATIENT + '\n' + MESURE + '\n\n' + corps + FIN_DIR; }

  // `sig` : qui signe (« med » : médecin, « dir » : directeur ou délégataire) ; `ext` : pièce reçue, jamais produite ici ;
  // `tx` : rubriques médicales ; `iso` : isolement et contention ; `demande` : créé à la demande ;
  // `nouveau` : information du préfet créée par la loi du 27 juillet 2026 (réglage)
  var TYPES = {
    adm: { l: 'Décision d’admission', sig: 'dir', art: 'art. L. 3212-1 et L. 3212-5', delai: 'À l’admission' },
    arra: { l: 'Arrêté d’admission du préfet', ext: true, art: 'art. L. 3213-1', delai: 'À l’admission sur décision du préfet' },
    notif: { l: 'Notification de la décision et des droits', sig: 'dir', art: 'art. L. 3211-3', delai: 'Dès que l’état du patient le permet, et à chaque décision', tx: ['Observations du patient'] },
    c24: { l: 'Certificat des 24 heures', sig: 'med', art: 'art. L. 3211-2-2', delai: '24 h après l’admission, d’heure à heure', tx: ['État mental constaté', 'Nécessité de maintenir les soins sans consentement', 'Observations du patient'] },
    c72: { l: 'Certificat des 72 heures', sig: 'med', art: 'art. L. 3211-2-2', delai: '72 h après l’admission, d’heure à heure', tx: ['État mental constaté', 'Nécessité de maintenir les soins sans consentement', 'Forme de prise en charge proposée', 'Observations du patient'] },
    maint: { l: 'Décision de maintien pour un mois', sig: 'dir', art: 'art. L. 3212-4 et L. 3212-7', delai: 'Après le certificat des 72 heures, puis chaque mois' },
    avis: { l: 'Avis motivé pour le juge', sig: 'med', art: 'art. L. 3211-12-1, II', delai: 'Avec la saisine du juge', tx: ['État mental et évolution', 'Motifs qui rendent nécessaire l’hospitalisation complète', 'Le patient peut-il être entendu par le juge ?'] },
    req: { l: 'Saisine du juge, hospitalisation complète', sig: 'dir', art: 'art. L. 3211-12-1 et R. 3211-12', delai: '8 jours après l’admission ou la réintégration ; 15 jours avant la fin des 6 mois', pieces: true, juge: true },
    reqp: { l: 'Saisine du juge par le préfet', ext: true, art: 'art. L. 3211-12-1', delai: 'Soins sur décision du préfet : le préfet saisit le juge, l’établissement prépare les pièces', juge: true },
    juge: { l: 'Décision du juge, hospitalisation complète', ext: true, art: 'art. L. 3211-12-1', delai: '12 jours après l’admission ou la réintégration, puis tous les 6 mois ; prolongé si le juge ordonne une expertise', juge: true, sens: true },
    mens: { l: 'Certificat mensuel', sig: 'med', art: 'art. L. 3212-7 ou L. 3213-3', delai: 'Trois derniers jours du mois (tiers, péril imminent) ; dans le mois qui suit l’examen précédent (préfet)', tx: ['Évolution depuis le dernier certificat', 'Soins toujours nécessaires', 'Forme de prise en charge toujours adaptée', 'Observations du patient'] },
    arrete: { l: 'Arrêté de maintien du préfet', ext: true, art: 'art. L. 3213-4', delai: 'Fin du premier mois, puis à 4 mois, puis tous les 6 mois au plus' },
    college: { l: 'Avis du collège, soins de plus d’un an', sig: 'med', art: 'art. L. 3212-7 et L. 3211-9', delai: 'Un an après l’admission, puis chaque année', tx: ['Évaluation approfondie de l’état mental', 'Avis du patient', 'Conclusion du collège'] },
    prog: { l: 'Programme de soins', sig: 'med', art: 'art. L. 3211-2-1 et R. 3211-1', delai: 'À la demande', demande: true, tx: ['Types de soins', 'Lieux et périodicité', 'Avis du patient recueilli pendant l’entretien'] },
    reint: { l: 'Certificat proposant l’hospitalisation complète (réintégration)', sig: 'med', art: 'art. L. 3211-11', delai: 'À la demande ; relance le contrôle du juge', demande: true, tx: ['Ce qui ne permet plus les soins dans le cadre du programme', 'État mental constaté'] },
    levee: { l: 'Certificat de levée des soins sans consentement', sig: 'med', art: 'art. L. 3212-8 ou L. 3213-4', delai: 'À la demande, puis information dans les 24 h', demande: true, tx: ['État mental constaté', 'Motifs de la levée'] },
    forme: { l: 'Décision de changement de forme des soins', sig: 'dir', art: 'art. L. 3212-5', delai: 'Sans délai après un programme de soins ou une réintégration (tiers, péril imminent)', nouveau: true },
    linfo: { l: 'Information de la levée des soins', sig: 'dir', art: 'art. L. 3212-8 et L. 3212-9', delai: '24 h après la levée (tiers, péril imminent)' },
    sortie: { l: 'Information d’une sortie non accompagnée', sig: 'dir', art: 'art. L. 3211-11-1', delai: 'Avant la sortie ; 48 h avant si le préfet est informé', demande: true, nouveau: true },
    iinfo: { l: 'Information du juge', sig: 'dir', art: 'art. L. 3222-5-1, II', delai: 'Calculé par Isocont', iso: true, juge: true },
    iproche: { l: 'Information des proches', appel: true, art: 'art. L. 3222-5-1, II et R. 3211-31-1', delai: 'Par appel, à chaque renouvellement exceptionnel', iso: true },
    icert: { l: 'Certificat médical pour la saisine', sig: 'med', art: 'art. L. 3222-5-1, II', delai: 'Avant la saisine, si l’établissement le demande', iso: true, juge: true, tx: ['État clinique constaté', 'Pourquoi la mesure reste nécessaire', 'Autres moyens essayés ou écartés'] },
    isais: { l: 'Saisine du juge', sig: 'dir', art: 'art. L. 3222-5-1, II et R. 3211-33-1', delai: 'Calculé par Isocont', iso: true, pieces: true, juge: true },
    iaud: { l: 'Avis médical sur l’audition par le juge', sig: 'med', art: 'art. R. 3211-33-1', delai: 'Dans les 10 h après la saisine, si le patient veut être entendu', iso: true, juge: true, tx: ['Obstacle médical à l’audition, ou absence d’obstacle'] },
    ijuge: { l: 'Décision du juge', ext: true, art: 'art. L. 3222-5-1, II', delai: 'Calculé par Isocont', iso: true, juge: true }
  };

  var PLEX = 'PLEX (ministère de la Justice)', APPEL = 'Appel téléphonique';
  var MOYENS = [PLEX, APPEL, 'Messagerie sécurisée', 'Messagerie interne', 'Courriel', 'Courrier', 'Remis en main propre', 'Tracé au dossier'];
  // Fournis sans adresse : l'établissement les complète. `t` : libellé, `svc` : service ou personne
  var DESTINATAIRES = {
    dir: { l: 'Direction de l’établissement', svc: '', moyen: 'Messagerie interne' },
    pref: { l: 'Préfet', svc: 'Service des soins sans consentement', moyen: 'Messagerie sécurisée' },
    cdsp: { l: 'Commission départementale des soins psychiatriques (CDSP)', svc: '', moyen: 'Messagerie sécurisée' },
    greffe: { l: 'Greffe du juge', svc: 'Tribunal judiciaire', moyen: PLEX },
    tiers: { l: 'Personne ayant demandé les soins', svc: '', moyen: APPEL },
    pat: { l: 'Patient', svc: '', moyen: 'Remis en main propre' }
  };
  /** Destinataires proposés d'après les textes ; `s` : soins sur décision du représentant de l'État. */
  function proposes(ty, s) {
    var c = s ? ['pref', 'cdsp'] : ['dir', 'cdsp'];
    return ({ adm: ['pref', 'cdsp'], notif: ['pat'], c24: c, c72: c, mens: c, maint: ['pat', 'cdsp'], avis: [s ? 'pref' : 'greffe'], req: ['greffe'], college: ['dir', 'cdsp'], prog: [s ? 'pref' : 'dir', 'pat'], reint: [s ? 'pref' : 'dir'], levee: [s ? 'pref' : 'dir'],
      forme: ['pref', 'tiers', 'pat'], linfo: ['pref', 'cdsp', 'tiers'], sortie: ['pref', 'tiers'], iinfo: ['greffe'], icert: ['greffe'], iaud: ['greffe'], isais: ['greffe'] }[ty] || []).slice();
  }

  var CS = ' du code de la santé publique';
  function cert(ty, titre, plus) { return certificat(titre, TYPES[ty].art + CS, TYPES[ty].tx, plus); }
  var MODELES = {
    adm: decision('Décision d’admission en soins psychiatriques', TYPES.adm.art + CS, 'Vu la demande et les certificats médicaux joints au dossier,\n\n## Décision\nLe patient est admis en soins psychiatriques sans consentement, sous la forme d’une hospitalisation complète, à compter du {{Date et heure d’admission}}.\n\nLe patient peut demander à tout moment au juge du tribunal judiciaire la levée de la mesure (article L. 3211-12).'),
    notif: '# Notification de la décision et des droits\n' + TYPES.notif.art + CS + '\n\n' + PATIENT + '\n' + MESURE + '\n\nLe patient a été informé de la décision et des raisons qui la motivent, de sa situation juridique, de ses droits et des voies de recours qui lui sont ouvertes : communiquer avec le préfet, le juge, le maire ; saisir la commission départementale des soins psychiatriques et la commission des usagers ; porter une réclamation au Contrôleur général des lieux de privation de liberté ; prendre conseil d’un médecin ou d’un avocat de son choix ; émettre et recevoir des courriers ; consulter le règlement intérieur de l’établissement et recevoir les explications qui s’y rapportent ; exercer son droit de vote ; se livrer aux activités religieuses ou philosophiques de son choix.\n\n## Observations du patient\n{{Observations du patient}}\n\nSignature du patient, ou motif de l’absence de signature :\n' + FIN_DIR,
    c24: cert('c24', 'Certificat médical des 24 heures'), c72: cert('c72', 'Certificat médical des 72 heures'),
    maint: decision('Décision de maintien en soins psychiatriques', TYPES.maint.art + CS, 'Vu le certificat médical concluant à la nécessité de poursuivre les soins,\n\n## Décision\nLes soins psychiatriques sans consentement sont maintenus pour une durée d’un mois.\n\nLe patient peut demander à tout moment au juge du tribunal judiciaire la levée de la mesure (article L. 3211-12).'),
    avis: cert('avis', 'Avis motivé d’un psychiatre sur la poursuite de l’hospitalisation complète'),
    req: decision('Saisine du juge', TYPES.req.art + CS, 'J’ai l’honneur de vous saisir aux fins de contrôle de la mesure d’hospitalisation complète de ce patient.\n\n## Pièces jointes\n{{Pièces jointes}}'),
    mens: cert('mens', 'Certificat médical mensuel'), college: certificat('Avis du collège', TYPES.college.art + CS, TYPES.college.tx, 'Composition du collège : {{Composition du collège}}'),
    prog: cert('prog', 'Programme de soins'), reint: cert('reint', 'Certificat proposant une hospitalisation complète'), levee: cert('levee', 'Certificat de levée des soins sans consentement'),
    forme: decision('Changement de la forme des soins', TYPES.forme.art + CS, 'La forme de la prise en charge est modifiée à compter du {{Date du changement}} : {{Nouvelle forme des soins}}.'),
    linfo: decision('Information de la levée des soins sans consentement', TYPES.linfo.art + CS, 'La mesure de soins psychiatriques sans consentement a été levée le {{Date du changement}}.'),
    sortie: decision('Information d’une sortie non accompagnée', TYPES.sortie.art + CS, 'Une sortie non accompagnée est prévue le {{Date de la sortie}}.'),
    iinfo: decision('Information du juge : {{Type de mesure}}', TYPES.iinfo.art + CS, 'J’ai l’honneur de vous informer du renouvellement, au-delà de la durée totale prévue par la loi, de la mesure suivante : {{Type de mesure}}, commencée le {{Début de la mesure}}.\n\n## Pièces jointes\n{{Pièces jointes}}'),
    icert: cert('icert', 'Certificat médical : {{Type de mesure}}', 'Mesure concernée : {{Type de mesure}}, commencée le {{Début de la mesure}}.'),
    isais: decision('Saisine du juge : {{Type de mesure}}', TYPES.isais.art + CS, 'J’ai l’honneur de vous saisir du maintien de la mesure suivante : {{Type de mesure}}, commencée le {{Début de la mesure}}.\n\n## Pièces jointes\n{{Pièces jointes}}'),
    iaud: cert('iaud', 'Avis médical sur l’audition du patient', 'Mesure concernée : {{Type de mesure}}, commencée le {{Début de la mesure}}.')
  };
  // Champs propres aux documents légaux, en plus de ceux de la fiche du patient (remplissage.js)
  var CHAMPS = ['Mode de soins', 'Date et heure d’admission', 'Échéance', 'Référence', 'Destinataire', 'Adresse du destinataire', 'Date de l’examen', 'Signataire', 'Pièces jointes', 'Type de mesure', 'Date du changement', 'Nouvelle forme des soins', 'Date de la sortie'];
  // Champs des modèles fournis qui ne se calculent pas : complétés sur le document
  var A_SAISIR = { 'Composition du collège': 'sec' };

  return { TYPES: TYPES, MOYENS: MOYENS, PLEX: PLEX, DESTINATAIRES: DESTINATAIRES, proposes: proposes, MODELES: MODELES, CHAMPS: CHAMPS, A_SAISIR: A_SAISIR };
});
