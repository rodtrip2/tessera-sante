// SPDX-License-Identifier: EUPL-1.2
/*
 * Analyse de la sauvegarde du DPI (0.159.0, demande du porteur du 25 décembre 2026) : masquage. Tout ce qui vient d'un
 * document (contenu, nom de fichier, propriété, nom de colonne ou de balise) passe par `masquer` avant d'entrer dans le rapport.
 * Règle : tout est masqué, sauf une liste fermée de mots. Chaque suite de lettres devient « A », chaque chiffre « 9 »
 * (« DUPONT Jean 12/03/1980 » → « A A 99/99/9999 »). Restent lisibles : le vocabulaire du soin ci-dessous et quelques valeurs
 * techniques publiques. Un mot ajouté ici ne doit être ni un nom de famille ni un prénom courant, ni un mois
 * (« Avril » est aussi un nom) : tests/analyse-dpi.test.js le contrôle.
 */
(function (root, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else { root.SIC = root.SIC || {}; (root.SIC.analyseDpi = root.SIC.analyseDpi || {}).masque = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MOTS = [
    // Identité et séjour (intitulés, jamais les valeurs)
    'patient patients patiente identité identifiant identifiants nom noms prénom prénoms naissance né née usuel usage sexe âge mois jour jours semaine semaines adresse téléphone tél portable courriel mail ville postal code codes IPP IEP INS NDA NIP numéro num dossier dossiers séjour séjours venue entrée sortie admission admis hospitalisation hospitalisé mutation transfert provenance destination unité unités UF UM service services pôle établissement hôpital centre hospitalier secteur chambre chambres lit lits étage localisation personne confiance prévenir contact entourage tuteur tutelle curatelle curateur protection juridique mesure mesures référent référents médecin médecins traitant psychiatre infirmier infirmière infirmiers infirmières IDE AS ASH aide soignant soignante soignants cadre pharmacien interne praticien prescripteur assistante sociale psychologue diététicienne kinésithérapeute ergothérapeute intervenant professionnel fonction RPPS ADELI signature signé validé validée validation auteur équipe',
    // Prescriptions, administrations, plan de soins
    'prescription prescriptions prescrit prescrite ordonnance ordonnances médicament médicaments médicamenteux médicamenteuse traitement traitements personnel habituel DCI spécialité produit produits substance principe actif dosage dose doses posologie posologies quantité unitaire forme galénique comprimé comprimés gélule gélules sachet sachets gouttes ampoule ampoules flacon solution suspension sirop patch injection injectable perfusion perfusions poche poches seringue débit volume dilution soluté voie voies orale per os sublinguale intraveineuse intramusculaire cutanée inhalée rectale IV IM SC PO IVL IVD PSE fréquence horaire horaires heure heures moment moments prise prises midi soir coucher nuit réveil repas début fin durée arrêt arrêté suspendu suspension reprise renouvellement systématique besoin si maximum minimum intervalle indication protocole protocoles administration administrations administré administrée administrer réalisé réalisée réalisation fait faite prévu prévue planifié planification plan soins soin tâche tâches acte actes surveillance surveillances commentaire commentaires consigne consignes remarque remarques observation observations refus refusé motif raison statut état actif active cours terminé terminée annulé annulée livret stupéfiant stupéfiants pharmacie validation pharmaceutique substitution',
    // Clinique (intitulés)
    'allergie allergies allergique intolérance antécédent antécédents diagnostic diagnostics principal associé associés pathologie problème problèmes histoire maladie examen examens clinique cliniques paraclinique biologie biologique biologiques laboratoire analyse analyses résultat résultats valeur valeurs norme normes référence imagerie radiologie consultation consultations compte rendu comptes rendus conclusion synthèse évolution transmission transmissions ciblée ciblées cible cibles donnée données action actions constantes constante paramètre paramètres vitaux pancarte température pouls tension artérielle systolique diastolique saturation oxygène respiratoire cardiaque poids taille IMC glycémie glycémies diurèse selles urines urinaire hydratation alimentation régime alimentaire texture douleur échelle EVA EN EVS score conscience sommeil humeur comportement risque risques chute escarre suicidaire fugue isolement contention programme libre consentement SDRE SDTU SDT SPI SSC HL autorisation permission permissions activité activités entretien entretiens rendez vous agenda autonomie toilette mobilité mobilisation pansement pansements plaie plaies cathéter sonde drain dispositif dispositifs médical médicale médicaux médicales paramédical infectieux infectieuses précaution précautions BMR BHR vaccination directives anticipées niveau urgence urgent',
    // Mise en page et fichiers
    'document documents titre date dates édition édité imprimé imprimée impression généré générée création créé modification modifié mise jour période total nombre liste listes tableau légende colonne ligne lignes type types catégorie catégories libellé description détail détails information informations note notes version fichier fichiers index sommaire sauvegarde sauvegardes secours dégradé dégradée procédure panne export exports archive archives historique dernière dernier dernières nouveau nouvelle oui non aucun aucune néant inconnu inconnue autre autres tous toutes DPI service informatique confidentiel',
    // Unités de mesure
    'mg µg mcg kg ml mmHg mmol UI bpm kcal SpO2',
    // Balises et champs des formats d'échange (CDA, FHIR, HL7, bureautique), logiciels producteurs de documents
    'id uid uuid ref key value name family given birth gender address phone telecom city country postal zip identifier identifiers system use text status intent subject encounter location ward room bed admission discharge start end period time datetime timestamp created updated modified author performer practitioner organization role code codes coding display concept class category reason note notes comment comments medication medications request statement dispense order orders item items entry entries bundle resource resources reference extension url meta profile language dosage instruction timing repeat frequency route method rate quantity unit units sequence allergy intolerance condition severity observation observations component interpretation range diagnostic report reports procedure device care plan goal activity document clinical structured body section title header footer record target custodian authenticator participant assigned person represented informant effective high low center width nested root list table row rows cell column columns count total index number version encoding count field fields data dataset set info information type types patient patients visit birthdate sex age weight height service unit department physician doctor nurse prescription prescriptions drug drugs dose doses administration administrations schedule scheduled given date dates file files path size image images binary content attachment format mime xml html json csv pdf rtf txt doc docx xls xlsx lang style script link href src alt template schema xsi xmlns nil true false null',
    'Microsoft Word Excel Access Office LibreOffice OpenOffice Writer Calc Adobe Acrobat Distiller InDesign SAP BusinessObjects JasperReports iText iTextSharp BIRT Apache FOP POI PDFBox Oracle Reporting SQL Server Aspose Telerik DevExpress wkhtmltopdf Chromium Chrome Skia Qt Ghostscript PDFCreator PDFsharp MigraDoc ReportLab TCPDF FPDF Cairo Quartz Windows Java NET Edge Firefox Sillage Numih Print Printer Library'
  ].join(' ');
  // Petits mots : lisibles seulement si tout le reste de l'intitulé l'est aussi (« A de la A » trahirait une particule), et
  // en minuscules ou entre deux mots connus (« Le » est aussi un nom de famille)
  var LIAISONS = 'de du des la le les l d et en par pour à au aux un une ou avec sans dans n s ce cette vos votre';
  // Unités courtes : seulement en minuscule, juste après un chiffre (une initiale ou un nom de deux lettres reste masqué)
  var UNITES = Object.create(null); 'g l h j an ans min sec cl dl cm mm cp gél amp'.split(' ').forEach(function (u) { UNITES[u] = 1; });
  // Valeurs techniques publiques, reconnues en entier
  var CONSTANTES = ('urn:hl7-org:v3 urn:hl7-org:sdtc urn:ihe:pharm http://hl7.org/fhir http://www.w3.org/2001/XMLSchema-instance http://www.w3.org/2001/XMLSchema http://www.w3.org/1999/xhtml ' +
    'http://loinc.org http://snomed.info/sct http://unitsofmeasure.org http://www.whocc.no/atc 2.16.840.1.113883.6.1 2.16.840.1.113883.6.96 2.16.840.1.113883.6.73 2.16.840.1.113883.6.3 1.2.250.1.213.1.4.8 ' +
    'MSH EVN PID PD1 NK1 PV1 PV2 OBR OBX ORC RXA RXE RXO RXR RXC RXD TQ1 NTE AL1 DG1 PR1 ZBE ZFA ZFV ZFM ZFD ZFP ZFS IN1 ACC ROL MRG SCH AIS AIG AIL AIP TXA BHS BTS FHS FTS ' +
    'ADT ORU ORM OMP RDE RAS RDS SIU MDM BAR ACK ADT^A01 ADT^A02 ADT^A03 ADT^A04 ADT^A05 ADT^A08 ADT^A11 ADT^A12 ADT^A13 ADT^A28 ADT^A31 ADT^A40 ORU^R01 ORM^O01 OMP^O09 RDE^O11 RAS^O17 RDS^O13 SIU^S12 MDM^T02 ' +
    'Patient Encounter MedicationRequest MedicationAdministration MedicationStatement MedicationDispense Medication Observation Condition AllergyIntolerance CarePlan Practitioner PractitionerRole Organization Location Bundle Composition DocumentReference DiagnosticReport ServiceRequest Procedure Appointment Flag Consent').split(' ').concat(['Crystal Reports', 'Powered By Crystal']);

  function norme(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  var VOCABULAIRE = Object.create(null), PETITS = Object.create(null), FIXES = Object.create(null);
  MOTS.split(/\s+/).forEach(function (m) { var n = norme(m); if (n && !VOCABULAIRE[n]) VOCABULAIRE[n] = m; });
  LIAISONS.split(' ').forEach(function (m) { PETITS[norme(m)] = m; });
  CONSTANTES.forEach(function (c) { FIXES[c] = 1; });

  var JETON = /[\p{L}\p{M}\p{N}]+/gu, SIGNES = /[^\p{L}\p{M}\p{N}\x20-\x7e°%€µ²«»–—…•·’‘“”☐☑☒✓✔→]/gu;
  // Mots d'un jeton : lettres et chiffres séparés, « dateNaissance » coupé en « date » et « Naissance »
  var PARTIES = /\p{N}+|\p{Lu}+(?!\p{Ll})\p{M}*|\p{Lu}?[\p{Ll}\p{M}]+|[\p{L}\p{M}]+/gu;
  function connu(m) { return VOCABULAIRE[norme(m)] || ''; }
  function chiffres(s) { return '9'.repeat(Math.min(Array.from(s).length, 14)); }

  /** Morceaux d'un texte : [texte affiché, sorte] ; sortes : 0 masqué, 1 signe ou chiffre, 2 petit mot, 3 mot connu. */
  function decouper(brut, casse) {
    var r = [], fin = 0;
    function signes(s) { if (s) r.push([s.replace(SIGNES, '·'), 1]); }
    brut.replace(JETON, function (jeton, ou) {
      signes(brut.slice(fin, ou)); fin = ou + jeton.length;
      var avant = brut.slice(Math.max(0, ou - 2), ou), apres = brut.slice(fin, fin + 2), entier = connu(jeton);
      if (entier) { r.push([casse ? jeton.replace(SIGNES, '·') : entier, 3]); return jeton; }
      if (/^es?$/.test(jeton) && /\($/.test(avant) && /^\)/.test(apres)) { r.push([jeton, 1]); return jeton; }   // « Né(e) »
      if (/^pages?$/i.test(jeton) && /^ \p{N}/u.test(apres)) { r.push(['page', 3]); return jeton; }   // « Page » est aussi un nom
      (jeton.match(PARTIES) || [jeton]).forEach(function (p, i, l) {
        if (/^\p{N}/u.test(p)) { r.push([chiffres(p), 1]); return; }
        if (UNITES[p] && (i ? /\p{N}$/u.test(l[i - 1]) : /\p{N} ?$/u.test(avant))) { r.push([p, 3]); return; }
        var c = Array.from(p).length > 1 ? connu(p) : '', petit = PETITS[norme(p)];
        if (c) r.push([casse ? p : i && /\p{L}$/u.test(l[i - 1]) ? c[0].toUpperCase() + c.slice(1) : c, 3]);   // « dateNaissance » garde sa majuscule
        else if (petit && l.length === 1 && (p.length > 1 || p === 'à' || /^['’]/.test(apres))) r.push([petit, 2, p === p.toLowerCase()]);
        else r.push(['A', 0]);
      });
      return jeton;
    });
    signes(brut.slice(fin));
    var mots = r.filter(function (m) { return m[1] !== 1; }), lisible = mots.some(function (m) { return m[1] === 3; }) && mots.every(function (m) { return m[1]; });
    mots.forEach(function (m, i) { if (m[1] === 2 && !(lisible && (m[2] || (i && i < mots.length - 1)))) { m[0] = 'A'; m[1] = 0; } });
    return r;
  }
  function propre(texte) { return String(texte == null ? '' : texte).normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 4000); }
  /**
   * Texte masqué, tel qu'il peut entrer dans le rapport. `max` : longueur gardée (160 par défaut). `casse` : garder les
   * majuscules des mots connus, seulement pour un nom de colonne, de balise ou de champ (l'import en aura besoin).
   */
  function masquer(texte, max, casse) {
    var brut = propre(texte); if (FIXES[brut]) return brut;
    var r = decouper(brut, casse).map(function (m) { return m[0]; }).join('').replace(/A{2,}/g, 'A').replace(/\s+/g, ' ').trim();
    max = max || 160;
    return r.length > max ? r.slice(0, max) + '…' : r;
  }
  /** Vrai si l'intitulé contient au moins un mot masqué : il faut alors demander à la personne qui relit. */
  function estMasque(texte) { var b = propre(texte); return !FIXES[b] && decouper(b).some(function (m) { return !m[1]; }); }
  /** Intitulé accepté par la personne qui relit : lettres lisibles, chiffres toujours masqués. */
  function accepte(texte) { return String(texte).normalize('NFC').replace(/\s+/g, ' ').trim().replace(/\p{N}+/gu, chiffres).replace(SIGNES, '·').slice(0, 160); }
  /** Clé de comparaison d'un intitulé (sans accent ni casse, espaces réduits). */
  function cle(texte) { return norme(texte).replace(/\s+/g, ' ').trim(); }
  /** Mots connus d'un nom de fichier, sans doublon : servent à ranger les documents par sorte. */
  function motsConnus(texte) {
    var r = []; (String(texte).normalize('NFC').match(JETON) || []).forEach(function (j) { (connu(j) ? [j] : j.match(PARTIES) || []).forEach(function (p) { var c = p.length > 1 ? connu(p) : ''; if (c && r.indexOf(c) < 0) r.push(c); }); });
    return r;
  }
  return { masquer: masquer, estMasque: estMasque, accepte: accepte, cle: cle, motsConnus: motsConnus, connu: connu, VOCABULAIRE: VOCABULAIRE };
});
