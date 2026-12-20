// SPDX-License-Identifier: EUPL-1.2
/*
 * Jeu de démonstration — Documents (0.128.0, ménage interne, point 5 du porteur) : données fictives propres au
 * module, appelées par demo.js dans l’ordre de leur rang, avec la base commune. Chargé à la demande, avec le jeu de
 * démonstration (chargement.js).
 */
(function (root) {
  'use strict';
  var SIC = root.SIC = root.SIC || {};
  (SIC.demoSession = SIC.demoSession || []).push({ id: 'documents', module: 'documents', rang: 40, moment: 'cles', generer: async function (session, c) {
    var now = c.now, J = c.J, at = c.at, jC = c.jC, v = c.v, moiT = c.moiT;
        // Documents (0.34.0) : chaque document a sa propre clé, créée avant ses versions chiffrées. Règlement de salle validé
        // (date de révision), procédure à valider, modèle du cadre, document rattaché à un patient, document à réviser,
        // document d'un autre agent partagé avec l'agent connecté, document dans la corbeille
        var DMd = SIC.documents, SVd = (moiT && moiT.services && moiT.services[0]) || 'U1', demoLiens = null;
        if (moiT && DMd && session.creerCleDocument && !session.clesDocumentManquantes(['k-a.' + moiT.id]).length) {
          var p = function (texte, o) { return Object.assign({ t: 'p', runs: [{ x: texte }] }, o || {}); }, ti = function (n, texte) { return { t: 'h' + n, runs: [{ x: texte }] }; };
          var li = function (texte, liste) { return { t: 'li', liste: liste || 'ul', runs: [{ x: texte }] }; };
          var mqA = { p: 'demo-a', n: 'Agent A (fictif)', le: at(-48) };
          var docD = async function (o) {
            var id = 'DC' + SIC.crypto.hex(SIC.crypto.aleatoire(8)), auteur = o.auteur || moiT.id, part = DMd.partage(o.partage || []);
            await session.creerCleDocument(id, DMd.clesDocument(auteur, part).filter(function (n) { return !session.clesDocumentManquantes([n]).length; }));
            var lotD = [{ at: at(o.h), by: auteur, type: 'DOC', data: { id: id, nom: o.nom || moiT.nom, genre: o.genre || 'texte', modele: !!o.modele, partage: part, services: o.services || [], depuis: '' } }];
            // Images du document (0.42.0) : chiffrées par sa clé, inscrites avant les versions qui les citent
            for (var ki in (o.images || {})) { var ci = await session.chiffrerImageDocument(id, ki, o.images[ki]); lotD.push({ at: at(o.h), by: auteur, type: 'DOC_IMAGE', data: { doc: id, id: ki, g: ci.g, ct: ci.ct } }); }
            for (var i = 0; i < o.versions.length; i++) {
              var vv = o.versions[i], c = await session.chiffrerDocument(id, { meta: DMd.meta({ titre: o.titre, rattaches: o.rattaches || [] }), contenu: DMd.contenu(vv.contenu) });
              lotD.push({ at: at(vv.h), by: vv.par || auteur, type: 'DOC_VERSION', data: { doc: id, g: c.g, ct: c.ct, nom: vv.par === 'demo-a' ? 'Agent A (fictif)' : (o.nom || moiT.nom) } });
            }
            var e = await session.enregistrerLot(lotD, { libelle: 'Document fictif : ' + o.titre, by: 'demo', sansControle: true });
            var suite = (o.suite || []).map(function (x) { var d = Object.assign({ doc: id }, x.data); if (x.data.version !== undefined) d.version = e.id + '.' + String(x.data.version + 1).padStart(5, '0'); return { at: at(x.h), by: x.par || auteur, type: x.type, data: d }; });
            if (suite.length) await session.enregistrerLot(suite, { libelle: 'Suivi du document fictif : ' + o.titre, by: 'demo', sansControle: true });
            return id;
          };
          var regl = { blocs: [ti(1, 'Règlement d’utilisation de la salle de réunion (fictif)'), p('La salle de réunion est réservée dans Tessera (module Salles et bureaux). Elle accueille au plus 14 personnes.'),
            ti(2, 'Avant la réunion'), li('Réserver au moins la veille.'), li('Prévenir le cadre pour toute réunion avec des personnes extérieures.'),
            ti(2, 'Après la réunion'), li('Éteindre l’écran et la visioconférence.'), li('Remettre les tables en place et fermer la fenêtre.'),
            { t: 'table', entete: true, lignes: [[{ runs: [{ x: 'Créneau', g: true }] }, { runs: [{ x: 'Usage prioritaire', g: true }] }], [{ runs: [{ x: 'Mardi 14 h – 15 h' }] }, { runs: [{ x: 'Synthèse clinique hebdomadaire (organisation)' }] }], [{ runs: [{ x: 'Jeudi 9 h – 10 h' }] }, { runs: [{ x: 'Réunion d’équipe' }] }]] },
            p('Document d’exemple, entièrement fictif.', { al: 'd' })], page: { entete: { gauche: '{service}', centre: '', droite: '{version}' } } };
          await docD({ titre: 'Règlement d’utilisation de la salle de réunion (fictif)', h: -24 * 40, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            rattaches: [{ module: 'salles', genre: 'salle', id: 'SA-REU', libelle: 'Salle ou bureau : Salle de réunion', service: SVd }],
            versions: [{ h: -24 * 40, contenu: { blocs: regl.blocs.slice(0, 6) } }, { h: -24 * 35, contenu: regl }],
            suite: [{ h: -24 * 34, type: 'DOC_VALIDATION', data: { version: 1, revision: jC(330), message: '' } }] });
          await docD({ titre: 'Procédure d’accueil d’un nouvel agent (fictif)', h: -24 * 6, partage: [{ genre: 'role', code: 'IDE', service: SVd, droit: 'modifier' }],
            versions: [{ h: -24 * 6, contenu: { blocs: [ti(1, 'Accueil d’un nouvel agent (fictif)'), p('Le premier jour, l’agent est accueilli par le cadre puis par son tuteur.'), li('Remise du badge et des clés', 'ol'), li('Visite du service', 'ol'), li('Présentation de Tessera', 'ol')] } },
              // Suivi des modifications (0.37.0) : ajouts et suppression de l'agent A, à accepter ou refuser
              { h: -24 * 2, par: 'demo-a', contenu: { blocs: [ti(1, 'Accueil d’un nouvel agent (fictif)'), { t: 'p', runs: [{ x: 'Le premier jour, l’agent est accueilli par le cadre ' }, { x: 'puis par son tuteur', del: mqA }, { x: 'puis présenté à l’équipe par son tuteur', ins: mqA }, { x: '.' }] },
                li('Remise du badge et des clés', 'ol'), { t: 'li', liste: 'ol', runs: [{ x: 'Visite du service' }, { x: ' et des sorties de secours', ins: mqA }] }, li('Présentation de Tessera', 'ol'), { t: 'li', liste: 'ol', runs: [{ x: 'Lecture du livret d’accueil', ins: mqA }] }] } }],
            suite: [{ h: -24 * 3, par: 'demo-a', type: 'DOC_OPTIONS', data: { suivi: true, simultane: false } }, { h: -24 * 2 + 1, par: 'demo-a', type: 'DOC_STATUT', data: { statut: 'a-valider', message: 'J’ai ajouté les sorties de secours et le livret, en suivi des modifications. (fictif)' } }] });
          await docD({ titre: 'Compte rendu de réunion d’équipe (modèle fictif)', h: -24 * 60, modele: true, services: [SVd], partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 60, contenu: { blocs: [ti(1, 'Compte rendu de réunion d’équipe'), p('Date : …   Animateur : …   Présents : …'), ti(2, 'Points abordés'), li(''), ti(2, 'Décisions'), li(''), ti(2, 'Prochaine réunion'), p('…')], page: { pied: { gauche: '{titre}', centre: '{date}', droite: 'Page {page}' } } } }] });
          // Modèle rempli automatiquement (lot D, 14 novembre 2026) : champs {{…}} remplacés à la création d'un document
          // rattaché à un patient (ex. depuis sa fiche : « + Document », modèle « Courrier d'information du tiers »)
          await docD({ titre: 'Courrier d’information du tiers (modèle fictif)', h: -24 * 20, modele: true, services: [SVd], partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 20, contenu: { blocs: [p('{{Établissement}} — {{Service}}', { al: 'd' }), p('Le {{Date du jour}}', { al: 'd' }), ti(2, 'Information d’un proche (modèle fictif)'),
              p('Madame, Monsieur,'), p('Nous vous informons que {{Prénom}} {{Nom}}, né(e) le {{Date de naissance}}, est hospitalisé(e) dans le service {{Service}} depuis le {{Date d’entrée}} ({{Mode d’hospitalisation}}).'),
              p('Le médecin qui l’accompagne est {{Médecin de 1re ligne}}. Vous pouvez joindre l’équipe au numéro du service.'), p('Veuillez agréer, Madame, Monsieur, nos salutations distinguées.'),
              p('{{Agent}}', { al: 'd' }), p('Modèle d’exemple, entièrement fictif.', { al: 'd' })] } }] });
          await docD({ titre: 'Organisation de la sortie à la médiathèque (fictif)', h: -24 * 3,
            rattaches: [{ module: 'patients', genre: 'fiche', id: 'P01', libelle: 'Patient : ALPHA Camille', service: SVd }],
            versions: [{ h: -24 * 3, contenu: { blocs: [ti(2, 'Sortie à la médiathèque — jeudi (fictif)'), p('Départ 14 h, retour 16 h 30. Deux accompagnateurs ; véhicule réservé.'), p('Organisation seulement : aucune donnée clinique.', { al: 'c' })] } }] });
          await docD({ titre: 'Protocole de gestion des clés du service (fictif)', h: -24 * 400, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 400, contenu: { blocs: [ti(1, 'Gestion des clés du service (fictif)'), p('Les clés sont rangées dans la boîte à code ; chaque emprunt est noté sur la feuille des emprunts.')] } }],
            suite: [{ h: -24 * 399, type: 'DOC_VALIDATION', data: { version: 0, revision: jC(-5), message: '' } }] });
          await docD({ titre: 'Planning des formations AFGSU (fictif)', h: -24 * 9, auteur: 'demo-a', nom: 'Agent A (fictif)', partage: [{ genre: 'agent', code: moiT.id, droit: 'modifier' }], suite: [{ h: -24 * 9, par: 'demo-a', type: 'DOC_OPTIONS', data: { simultane: true, suivi: false } }],
            versions: [{ h: -24 * 9, contenu: { blocs: [ti(1, 'Formations aux gestes et soins d’urgence (fictif)'), p('Sessions prévues : 3 et 17 du mois prochain. Inscriptions auprès de l’agent A.')] } }] });
          // Validation supplémentaire demandée à l'agent connecté par un autre cadre (0.34.1)
          await docD({ titre: 'Charte d’utilisation du téléphone du service (fictif)', h: -24 * 4, auteur: 'demo-a', nom: 'Agent A (fictif)', partage: [{ genre: 'service', code: SVd, droit: 'lire' }, { genre: 'agent', code: moiT.id, droit: 'lire' }],
            versions: [{ h: -24 * 4, par: 'demo-a', contenu: { blocs: [ti(1, 'Téléphone du service (fictif)'), p('Le téléphone portable du service reste dans le bureau infirmier ; il est rechargé chaque nuit.'), li('Appels professionnels seulement'), li('Messages effacés à la fin de chaque poste')] } }],
            suite: [{ h: -24 * 3, par: 'demo-a', type: 'DOC_STATUT', data: { statut: 'a-valider', message: '' } },
              { h: -24 * 2, par: 'demo-cadre', type: 'DOC_VALIDATION', data: { nom: 'Cadre de santé (fictif)', version: 0, revision: jC(365), message: 'Validé pour l’unité ; avis du cadre de pôle demandé. (fictif)', supplementaire: moiT.id } }] });
          // Document d'un agent dont le compte a été retiré : gestion transférée au cadre (0.34.1)
          await docD({ titre: 'Fiches réflexes de l’équipe de nuit (fictif)', h: -24 * 120, auteur: 'demo-ancien', nom: 'Ancien agent (fictif)', partage: [{ genre: 'agent', code: moiT.id, droit: 'gerer' }],
            versions: [{ h: -24 * 120, contenu: { blocs: [ti(1, 'Fiches réflexes — nuit (fictif)'), p('Appel du médecin de garde : numéro affiché au bureau infirmier.')] } }],
            suite: [{ h: -24 * 30, par: 'demo', type: 'DOC_TRANSFERT', data: { vers: [moiT.id] } }] });
          // Tableur (0.35.0) : budget des activités avec formules, formats, titre fusionné, 1re ligne figée, deux feuilles
          var TBd = SIC.tableur, sd = TBd.serieDepuis, aujd = new Date(now), an = aujd.getFullYear(), mo = aujd.getMonth() + 1;
          var gT = { g: true, f: 'vert', bd: true, al: 'c' }, eur = { fmt: 'eur' }, dt = { fmt: 'date' };
          var cases = { A1: { v: 'Budget des activités du service (fictif)', s: { g: true, z: 14 } },
            A2: { v: 'Activité', s: gT }, B2: { v: 'Date', s: gT }, C2: { v: 'Participants', s: gT }, D2: { v: 'Coût unitaire', s: gT }, E2: { v: 'Total', s: gT }, F2: { v: 'Part du budget', s: gT } };
          [['Sortie au marché', 3, 6, 4.5], ['Atelier cuisine', 8, 5, 7.2], ['Médiathèque', 12, 8, 0], ['Piscine', 17, 4, 3.8], ['Cinéma', 23, 6, 6.5]].forEach(function (x, i) {
            var l = i + 3; cases['A' + l] = { v: x[0] }; cases['B' + l] = { v: sd(an, mo, Math.min(28, x[1])), s: dt }; cases['C' + l] = { v: x[2] }; cases['D' + l] = { v: x[3], s: eur };
            cases['E' + l] = { f: '=C' + l + '*D' + l, s: eur }; cases['F' + l] = { f: '=SIERREUR(E' + l + '/$E$9;0)', s: { fmt: 'pct', dec: 1 } };
          });
          Object.assign(cases, { A9: { v: 'Total', s: { g: true, bd: true } }, C9: { f: '=SOMME(C3:C7)', s: { g: true, bd: true } }, E9: { f: '=SOMME(E3:E7)', s: { g: true, bd: true, fmt: 'eur' } },
            A10: { v: 'Budget mensuel' }, E10: { f: '=Réglages!B1', s: eur }, A11: { v: 'Reste' }, E11: { f: '=E10-E9', s: { g: true, fmt: 'eur', c: 'vert' } },
            A12: { v: 'Activités sans coût' }, E12: { f: '=NB.SI(D3:D7;0)' } });
          await docD({ titre: 'Budget des activités (fictif)', genre: 'tableur', h: -24 * 5, partage: [{ genre: 'role', code: 'IDE', service: SVd, droit: 'modifier' }],
            versions: [{ h: -24 * 5, contenu: { genre: 'tableur', feuilles: [{ nom: 'Activités', cellules: cases, largeurs: { 0: 170, 1: 95, 2: 95, 3: 105, 4: 95, 5: 115 }, fusions: [{ l: 0, c: 0, nl: 1, nc: 6 }], figer: { l: 0 } },
              { nom: 'Réglages', cellules: { A1: { v: 'Budget mensuel' }, B1: { v: 150, s: eur }, A2: { v: 'Mis à jour le' }, B2: { v: sd(an, mo, 1), s: dt } }, largeurs: { 0: 140 } },
              // Graphiques (lot D, 14 novembre 2026) : participants et coût par activité, tirés de la feuille Activités
              { nom: 'Synthèse', cellules: (function () { var x = { A1: { v: 'Activité', s: gT }, B1: { v: 'Participants', s: gT }, C1: { v: 'Coût total', s: gT } }; for (var i = 0; i < 5; i++) { x['A' + (i + 2)] = { f: '=Activités!A' + (i + 3) }; x['B' + (i + 2)] = { f: '=Activités!C' + (i + 3) }; x['C' + (i + 2)] = { f: '=Activités!E' + (i + 3), s: eur }; } return x; })(),
                largeurs: { 0: 160 }, graphiques: [{ id: 'gPart', type: 'barres', plage: { l1: 0, c1: 0, l2: 5, c2: 1 }, titre: 'Participants par activité (fictif)', entetes: true, largeur: 440, hauteur: 260 },
                  { id: 'gCout', type: 'secteurs', plage: { l1: 0, c1: 0, l2: 5, c2: 1 }, titre: 'Répartition des participants (fictif)', entetes: true, largeur: 440, hauteur: 260 }] }], page: { entete: { gauche: '{service}', centre: '{titre}', droite: '{date}' } } } }] });
          // Suivi des formations (0.36.0) : échéances en couleur (date passée, dans les 60 jours), liste de choix, filtre
          var jd = TBd.serieDepuis(an, mo, aujd.getDate()), cf = { A1: { v: 'Agent', s: gT }, B1: { v: 'Formation', s: gT }, C1: { v: 'Échéance', s: gT }, D1: { v: 'Statut', s: gT } };
          [['Agent A (fictif)', 'AFGSU', 200, 'À jour'], ['Agent B (fictif)', 'AFGSU', -10, 'À planifier'], ['Agent C (fictif)', 'Incendie', 25, 'Inscrit'], ['Agent D (fictif)', 'Incendie', 400, 'À jour'],
            ['Agent A (fictif)', 'Gestes et postures', 45, 'À planifier'], ['Agent C (fictif)', 'AFGSU', -40, 'Inscrit']].forEach(function (x, i) {
            var l = i + 2; cf['A' + l] = { v: x[0] }; cf['B' + l] = { v: x[1] }; cf['C' + l] = { v: jd + x[2], s: dt }; cf['D' + l] = { v: x[3] };
          });
          await docD({ titre: 'Suivi des formations obligatoires (fictif)', genre: 'tableur', h: -24 * 7, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 7, contenu: { genre: 'tableur', feuilles: [{ nom: 'Formations', cellules: cf, largeurs: { 0: 160, 1: 160, 2: 110, 3: 120 }, figer: { l: 1 },
              conditions: [{ plage: { l1: 1, c1: 2, l2: 200, c2: 2 }, op: 'passe', style: { f: 'rose', c: 'rouge', g: true } }, { plage: { l1: 1, c1: 2, l2: 200, c2: 2 }, op: 'proche', v1: 60, style: { f: 'orange' } },
                { plage: { l1: 1, c1: 3, l2: 200, c2: 3 }, op: '=', v1: 'À jour', style: { c: 'vert' } }],
              validations: [{ plage: { l1: 1, c1: 3, l2: 200, c2: 3 }, genre: 'liste', valeurs: ['À jour', 'À planifier', 'Inscrit'] }, { plage: { l1: 1, c1: 2, l2: 200, c2: 2 }, genre: 'date', bloquant: true }],
              filtre: { l: 0, c1: 0, c2: 3, masques: {} } }] } }] });
          await docD({ titre: 'Inventaire du matériel (modèle fictif)', genre: 'tableur', h: -24 * 50, modele: true, services: [SVd], partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 50, contenu: { genre: 'tableur', feuilles: [{ nom: 'Inventaire', cellules: { A1: { v: 'Matériel', s: gT }, B1: { v: 'Quantité', s: gT }, C1: { v: 'Seuil', s: gT }, D1: { v: 'À commander', s: gT },
              D2: { f: '=SI(B2<C2;"oui";"")' }, D3: { f: '=SI(B3<C3;"oui";"")' }, D4: { f: '=SI(B4<C4;"oui";"")' } }, largeurs: { 0: 200 }, figer: { l: 1 } }] } }] });
          // Onglets (0.39.0) : livret d'accueil en trois onglets
          await docD({ titre: 'Livret d’accueil du service (fictif)', h: -24 * 15, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
            versions: [{ h: -24 * 15, contenu: { onglets: [
              { id: 'presentation', titre: 'Présentation', blocs: [ti(1, 'Bienvenue dans le service (fictif)'), p('Le service accueille des patients adultes. Ce livret présente l’organisation de l’équipe.')] },
              { id: 'organisation', titre: 'Organisation', blocs: [ti(2, 'Horaires des équipes'), li('Matin : 6 h 45 – 14 h 15'), li('Après-midi : 13 h 45 – 21 h 15'), li('Nuit : 21 h – 7 h'), ti(2, 'Transmissions'), p('Transmissions orales à chaque relève, au bureau infirmier.')] },
              { id: 'contacts', titre: 'Contacts utiles', blocs: [{ t: 'table', entete: true, lignes: [[{ runs: [{ x: 'Qui', g: true }] }, { runs: [{ x: 'Poste', g: true }] }], [{ runs: [{ x: 'Cadre de santé' }] }, { runs: [{ x: '4500' }] }], [{ runs: [{ x: 'Secrétariat' }] }, { runs: [{ x: '4520' }] }]] }, p('Numéros fictifs.')] }] } }] });
          // Images et masques de fond (0.42.0) : papier à en-tête de l'établissement et filigrane du service (bibliothèque des
          // masques), note aux familles avec un plan d'accès et le papier à en-tête en première page
          if (typeof document !== 'undefined' && document.createElement('canvas').getContext) {
            var dessin = function (l, ht, f) { var cv = document.createElement('canvas'); cv.width = l; cv.height = ht; var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, l, ht); f(x, l, ht); return { donnees: cv.toDataURL('image/png'), largeur: l, hauteur: ht }; };
            var entete = dessin(1654, 2339, function (x, l, ht) {
              x.fillStyle = '#1f4e9c'; x.fillRect(0, 0, l, 26); x.beginPath(); x.arc(190, 170, 70, 0, 2 * Math.PI); x.fill();
              x.fillStyle = '#fff'; x.fillRect(178, 120, 24, 100); x.fillRect(140, 158, 100, 24);
              x.fillStyle = '#1f4e9c'; x.font = 'bold 54px sans-serif'; x.fillText('Centre hospitalier de démonstration', 300, 160); x.font = '36px sans-serif'; x.fillStyle = '#555'; x.fillText('Établissement fictif — exemple de papier à en-tête', 300, 215);
              x.fillStyle = '#c55a11'; x.fillRect(150, 270, l - 300, 5);
              x.fillStyle = '#777'; x.fillRect(150, ht - 150, l - 300, 3); x.font = '28px sans-serif'; x.textAlign = 'center'; x.fillText('1 rue de l’Exemple — 00000 Ville-Fictive — Standard : 00 00 00 00 00 (fictif)', l / 2, ht - 100);
            });
            var filigrane = dessin(1654, 2339, function (x, l, ht) { x.translate(l / 2, ht / 2); x.rotate(-Math.PI / 4); x.fillStyle = 'rgba(31, 78, 156, 0.16)'; x.font = 'bold 120px sans-serif'; x.textAlign = 'center'; x.fillText('DOCUMENT INTERNE', 0, -40); x.font = 'bold 80px sans-serif'; x.fillText('Unité de démonstration (fictif)', 0, 90); });
            var plan = dessin(1200, 700, function (x, l, ht) {
              x.strokeStyle = '#333'; x.lineWidth = 6; x.strokeRect(40, 40, l - 80, ht - 80);
              [['Accueil', 80, 80, 300, 200, '#bfe3f5'], ['Salon des visites', 420, 80, 360, 200, '#c5e8b7'], ['Bureau infirmier', 820, 80, 300, 200, '#fff176'], ['Couloir des chambres', 80, 340, 1040, 120, '#eeeeee'], ['Jardin', 80, 500, 500, 140, '#c5e8b7']].forEach(function (z) {
                x.fillStyle = z[5]; x.fillRect(z[1], z[2], z[3], z[4]); x.strokeStyle = '#555'; x.lineWidth = 3; x.strokeRect(z[1], z[2], z[3], z[4]); x.fillStyle = '#222'; x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillText(z[0], z[1] + z[3] / 2, z[2] + z[4] / 2 + 12);
              });
              x.fillStyle = '#c00000'; x.beginPath(); x.moveTo(760, ht - 40); x.lineTo(730, ht - 100); x.lineTo(790, ht - 100); x.fill(); x.font = '28px sans-serif'; x.textAlign = 'left'; x.fillText('Entrée (fictif)', 810, ht - 60);
            });
            var mqE = 'mqetab01', mqS = 'mqsrv' + String(SVd).toLowerCase().replace(/[^0-9a-z]/g, '').slice(0, 10) + '01', bib = {};
            bib[mqE] = { nom: 'Papier à en-tête de l’établissement (fictif)', services: [], image: entete, pages: 'premiere', opacite: 1, orientation: 'portrait', marges: { h: 45, b: 25, g: 20, d: 20 } };
            bib[mqS] = { nom: 'Filigrane « Document interne » (fictif)', services: [SVd], image: filigrane, pages: 'toutes', opacite: 1, orientation: 'portrait', marges: null };
            await session.enregistrerLot([{ at: at(-24 * 20), by: 'demo', type: 'CONFIG', data: { cle: 'masquesDocuments', valeur: bib } }], { libelle: 'Masques de fond fictifs', by: 'demo', sansControle: true });
            await docD({ titre: 'Note aux familles : horaires de visite (fictif)', h: -24 * 8, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
              images: { im0000e1e1e1: Object.assign({ nom: 'papier-a-en-tete (fictif).png' }, entete), im0000a1a1a1: Object.assign({ nom: 'plan-acces (fictif).png' }, plan) },
              versions: [{ h: -24 * 8, contenu: { blocs: [ti(1, 'Horaires de visite (fictif)'), p('Les visites ont lieu tous les jours de 14 h à 19 h, au salon des visites ou au jardin. Merci de vous présenter à l’accueil.'),
                { t: 'img', id: 'im0000a1a1a1', l: 80, al: 'c', leg: 'Plan d’accès au salon des visites (fictif)' },
                ti(2, 'À savoir'), li('Deux visiteurs au plus en même temps.'), li('Les objets apportés sont remis à l’équipe à l’accueil.'), p('Document d’exemple, entièrement fictif.', { al: 'd' })],
                page: { marges: { h: 45, b: 25, g: 20, d: 20 }, pied: { gauche: '{titre}', centre: '', droite: 'Page {page}' }, masque: { image: 'im0000e1e1e1', pages: 'premiere', opacite: 1, source: mqE, nom: bib[mqE].nom } } } }] });
          }
          await docD({ titre: 'Ancienne note sur les visites (fictif)', h: -24 * 90,
            versions: [{ h: -24 * 90, contenu: { blocs: [p('Note remplacée par le règlement intérieur. (fictif)')] } }],
            suite: [{ h: -24 * 25, type: 'DOC_CORBEILLE', data: { corbeille: true } }] });
          // Repères (23 novembre 2026) : compte rendu de réunion dont deux passages sont liés à une tâche personnelle, à une
          // tâche de l'équipe et à un événement de l'agenda (créés plus bas)
          var idCR = await docD({ titre: 'Compte rendu de la réunion d’équipe (fictif)', h: -24 * 2, partage: [{ genre: 'service', code: SVd, droit: 'modifier' }],
            versions: [{ h: -24 * 2, contenu: { blocs: [ti(1, 'Réunion d’équipe du mardi (fictif)'), p('Présents : équipe de jour, cadre de santé (fictif).'), ti(2, 'Décisions'),
              { t: 'p', runs: [{ x: '1. ' }, { x: 'Mettre à jour le classeur des protocoles avant la fin du mois', an: 'an0demo01' }, { x: ' ; le cadre en fait le point à la prochaine réunion.' }] },
              { t: 'p', runs: [{ x: '2. ' }, { x: 'Organiser une séance de rappel sur le chariot d’urgence pour les nouveaux agents', an: 'an0demo02' }, { x: '.' }] },
              p('3. Prochaine réunion d’équipe le ' + jC(9).split('-').reverse().join('/') + ' à 14h30 en salle de réunion.'),
              p('Document d’exemple, entièrement fictif.', { al: 'd' })] } }] });
          demoLiens = { doc: idCR, a1: { module: 'documents', genre: 'extrait', id: idCR, ancre: 'an0demo01', libelle: 'Classeur des protocoles', service: '' }, a2: { module: 'documents', genre: 'extrait', id: idCR, ancre: 'an0demo02', libelle: 'Rappel chariot d’urgence', service: '' } };
          try {
            await session.enregistrerLot([
              { at: at(-24), by: moiT.id, type: 'TACHE_EQUIPE', data: { id: 'T-DEMO-LIEN', titre: 'Préparer la séance de rappel du chariot d’urgence (fictif)', consigne: '', service: SVd, debut: jC(3), heure: '14:00', regularite: { type: 'aucune' }, pour: { roles: [], agents: [], groupes: [] }, liens: [demoLiens.a2] } },
              { at: at(-24), by: moiT.id, type: 'RDV', data: { id: 'R-DEMO-LIEN', nature: 'reunion', titre: 'Point sur le classeur des protocoles (fictif)', debut: Date.parse(jC(7) + 'T13:30:00'), fin: Date.parse(jC(7) + 'T14:00:00'), lieu: 'Salle de réunion', service: SVd, patients: [], professionnels: [], regularite: { type: 'aucune' }, checklist: [], liens: [demoLiens.a1] } }
            ], { libelle: 'Tâche et événement fictifs liés à un compte rendu', by: 'demo', sansControle: true });
          } catch (e) { /* démonstration sans liens */ }
          // Fichiers joints (23 novembre 2026) : attestation PDF rattachée à un agent sans lui être partagée (privée au
          // cadre), plan en image partagé avec le service ; octets chiffrés par la clé du document, rangés avec les pièces
          if (session.chiffrerFichierDocument && session.enregistrerPiece && !session.formation) {
            var docF = async function (o) {
              var id = 'DC' + SIC.crypto.hex(SIC.crypto.aleatoire(8)), part = DMd.partage(o.partage || []);
              await session.creerCleDocument(id, DMd.clesDocument(moiT.id, part).filter(function (n) { return !session.clesDocumentManquantes([n]).length; }));
              var emp = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', o.octets))).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
              var ch = await session.chiffrerFichierDocument(id, o.octets), piece = await session.enregistrerPiece('documents', ch.octets);
              var c = await session.chiffrerDocument(id, { meta: DMd.meta({ titre: o.titre, rattaches: o.rattaches || [] }), contenu: DMd.contenu({ genre: 'fichier', nom: o.nom, type: o.type, taille: o.octets.length, empreinte: emp, piece: piece, g: ch.g }) });
              await session.enregistrerLot([{ at: at(o.h), by: moiT.id, type: 'DOC', data: { id: id, nom: moiT.nom, genre: 'fichier', modele: false, partage: part, services: [], depuis: '' } },
                { at: at(o.h), by: moiT.id, type: 'DOC_VERSION', data: { doc: id, g: c.g, ct: c.ct, nom: moiT.nom } }], { libelle: 'Fichier joint fictif : ' + o.titre, by: 'demo', sansControle: true });
            };
            // Petit PDF d'une page écrit à la main (texte fictif), avec sa table des renvois
            var pdfDemo = (function () {
              var flux = 'BT /F1 14 Tf 72 760 Td (Attestation de formation AFGSU niveau 2 - fictif) Tj 0 -24 Td (Agent A - document entierement fictif) Tj ET';
              var objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
                '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', '<< /Length ' + flux.length + ' >>\nstream\n' + flux + '\nendstream'];
              var t = '%PDF-1.4\n', pos = [];
              objs.forEach(function (x, i) { pos.push(t.length); t += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; });
              var xref = t.length;
              t += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + pos.map(function (n) { return String(n).padStart(10, '0') + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
              return new TextEncoder().encode(t);
            })();
            try {
              await docF({ titre: 'Attestation AFGSU 2 — Agent A (fictif)', nom: 'Attestation AFGSU agent A (fictif).pdf', type: 'application/pdf', octets: pdfDemo, h: -24 * 6,
                rattaches: [{ module: 'equipe', genre: 'agent', id: 'demo-a', libelle: 'Agent : Agent A (fictif)', service: '' }] });
              await docF({ titre: 'Plan d’évacuation de l’unité (fictif)', nom: 'Plan evacuation (fictif).png', type: 'image/png', h: -24 * 3, partage: [{ genre: 'service', code: SVd, droit: 'lire' }],
                octets: SIC.crypto.deb64('iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAVElEQVR42u3WsQ0AIAgEQDZxMAsXdwATl3ABLI0Fl1CScNXz0UZPZ+6Vzuv9AAICKgf6dfi2DwQEVA8kqYGAgPQhrwMISB+S1EBAQPqQ1wEEVBp0AOAC5OIP3b9UAAAAAElFTkSuQmCC') });
            } catch (e) { /* démonstration sans fichiers joints */ }
          }
        }
    c.demoLiens = demoLiens;
  } });
})(typeof self !== 'undefined' ? self : this);
