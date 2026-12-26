// SPDX-License-Identifier: EUPL-1.2
/*
 * Module Documents légaux — page d'un document (0.164.0) : partie administrative, partie médicale, pièces, envoi, aperçu,
 * signature dans Tessera ou sur papier, contreseing, fichier PDF (courrier, pièces signées dans Tessera, décompte des heures).
 * Ce qui est tapé reste dans un brouillon (`V.b`) jusqu'à l'enregistrement : une actualisation de l'écran ne l'efface pas.
 */
(function () {
  'use strict';
  var SIC = self.SIC, U = SIC.ui, h = U.h, L = SIC.legaux, RX = U.prescriptions, TC = U.transmissionsCiblees, RP = SIC.remplissage, M = SIC.model, G = U.legaux, V = G.V, local = SIC.transmissionsCiblees.local;
  var POINTS = '……………………………………';

  function s() { return U.App.session; }
  function cfg() { return U.config(); }
  function coche(texte, valeur, change, off) { return h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: !!valeur, disabled: !!off, onchange: function (e) { change(e.target.checked); } }), h('span', { text: texte })); }
  function nomFichier(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 80); }
  function minuscule(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

  // ------------------------------------------------------------ Brouillon et contenu
  function brouillon(x) {
    var e = x.e, d = e.doc || {}, id = e.cle + '|' + (d.id || '') + '|' + (d.version || '') + '|' + (d.signature ? 1 : 0) + (d.contreseing ? 1 : 0) + (d.envoi ? 1 : 0);
    if (V.b && (V.b.id === id || (V.b.modifie && V.b.cle === e.cle && !d.signature))) return V.b;
    V.b = { id: id, cle: e.cle, version: d.version, ref: d.ref || '', note: d.note || '', textes: Object.assign({}, d.textes), champs: Object.assign({}, d.champs), dictee: d.dictee === true, prevue: d.prevue || '', plus: (d.plus || []).slice(), moins: (d.moins || []).slice(),
      decompte: x.r.options.decompte, sans: {}, depot: '', modifie: false };
    return V.b;
  }
  function decomptable(x) { return (x.e.ty === 'iinfo' || x.e.ty === 'isais') && !!x.e.mesure && !!G.isocont() && !!U.decomptePdf; }
  function pieces(x, b) { return L.pieces(x.e, x.r.documents, x.r.options, { decompte: b.decompte && decomptable(x) }); }
  function contexte(x, b) {
    var meds = cfg().medecins && cfg().medecins.liste || [];
    var t = x.e.mesure ? x.e.mesure.debut : null, soins = t !== null && (x.r.mesures || []).filter(function (p) { return p.debut <= t && (p.fin === null || p.fin >= t); }).pop() || null;
    return { patient: x.f, soins: soins, service: U.libService(x.e.service), etablissement: U.etablissement(), agent: RX.moi(), maintenant: Date.now(), libMode: G.libMode, libMedecin: function (nom, id) { var m = id && meds.filter(function (y) { return y.id === id; })[0]; return m ? m.nom : nom; },
      pieces: pieces(x, b).filter(function (p) { return p.etat !== 'manque'; }).map(function (p) { return p.libelle; }) };
  }
  /** Modèle et valeurs du document : figés à la signature, sinon calculés avec le brouillon. */
  function contenu(x, b) {
    var g = x.e.doc && x.e.doc.signature;
    if (g && g.fige.modele) { var v = Object.assign({}, g.fige.valeurs); if (x.e.doc.contreseing) L.signer(v, g, x.e.doc.contreseing); return { modele: g.fige.modele, valeurs: v }; }
    return { modele: L.modele(x.r.options, x.e.ty), valeurs: L.valeurs(Object.assign({}, x.e, { doc: Object.assign({}, x.e.doc, { ref: b.ref, textes: b.textes, champs: b.champs, prevue: b.prevue }) }), contexte(x, b)) };
  }
  /** Destinataires du document : [{ id, l, svc, adr, mail, moyen }], la personne ayant demandé les soins étant nommée. */
  function destinataires(x, b) {
    var op = x.r.options, dem = x.e.periode && x.e.periode.suivi && x.e.periode.suivi.demandeur;
    return L.destinataires(op, x.e.ty, x.e.mode, b).map(function (k) {
      var d = Object.assign({ id: k }, op.destinataires[k]);
      if (k === 'tiers' && dem && dem.nom) { d.l = dem.nom; d.svc = dem.lien; d.adr = dem.contact; }
      if (k === 'pat') { d.l = RX.nomP(x.f); d.svc = ''; }
      return d;
    });
  }
  function libDest(op, k) { return op.destinataires[k] ? op.destinataires[k].l : k; }

  // ------------------------------------------------------------ Enregistrement
  /** Enregistre le brouillon ; `etape` : 'prep', ou 'sign' quand il est prêt pour le signataire. Rend l'identifiant du document. */
  async function enregistrer(x, b, etape) {
    var e = x.e, d = e.doc, st = G.etat(), n = Object.keys(st.docs).filter(function (k) { var y = st.docs[k]; return y.cle === e.cle && y.patientId === x.f.id && y.annule; }).length, donnees = G.base(x.f, e);
    var medecin = G.peut(x.f, 'LEGAUX_SIGNATURE'), id = d ? d.id : L.identifiant(x.f.id, donnees.adm, e.cle, n);
    if (d) donnees.adm = d.adm;
    await s().enregistrer('LEGAUX_DOC', Object.assign(donnees, { doc: id, cle: e.cle, ty: e.ty, mode: e.mode, version: b.version, ref: b.ref, note: b.note, textes: b.textes, champs: b.champs, dictee: b.dictee && !medecin, etape: etape, prevue: b.prevue, plus: b.plus, moins: b.moins }));
    V.b = null;
    return id;
  }
  async function tenter(fn) { try { await fn(); } catch (e) { U.alerte(e.message); } }

  // ------------------------------------------------------------ Signature
  /** `genre` : 'tessera' ou 'papier' ; `contre` : contreseing d'un psychiatre. */
  async function modaleSigner(x0, genre, contre) {
    var b0 = brouillon(x0), papier = genre === 'papier';
    if (!contre && (b0.modifie || !x0.e.doc)) { try { await enregistrer(x0, b0, 'sign'); } catch (e) { return U.alerte(e.message); } }
    var x = G.courant(); if (!x || !x.e.doc) return null;
    var e = x.e, d = e.doc, op = x.r.options, med = e.type.sig === 'med', moi = SIC.medecins.parCompte(cfg(), s().utilisateur.id), meds = G.medecins(e.service), b = brouillon(x);
    var q = RX.champDate(med ? 'Date et heure de l’examen' : 'Date et heure de la décision', local(Date.now()), true);
    var qui = papier ? TC.champListe('Signé par', med ? meds.map(function (m) { return m.nom; }) : op.delegataires, '', true) : null;
    var fixe = !papier && moi && (moi.fonction === 'psychiatre' || moi.fonction === 'interne') ? G.qualiteDe(moi) : '', init = fixe || (!papier && moi ? G.qualiteDe(moi) : '');
    var qual = h('select', { disabled: !!fixe }, [h('option', { value: '', text: 'À choisir' })].concat(L.QUALITES.map(function (y) { return h('option', { value: y.code, text: y.libelle, selected: y.code === init }); })));
    var avis = h('div', { class: 'pile', 'aria-live': 'polite' }), zone = null;
    function donnees() { return { examen: q.lire(), signataire: papier ? qui.lire() : RX.moi(), qualite: med ? qual.value : 'directeur', papier: papier, contre: contre === true }; }
    function verifier() { return L.verifier(Object.assign(L.contexte(G.etat(), d, cfg(), Date.now()), { due: e.due, ouv: e.ouv, debut: e.periode ? e.periode.debut : null }), donnees()); }
    function maj() { var r = verifier(); avis.replaceChildren(...r.bloque.map(function (t) { return h('p', { class: 'alerte', text: t }); }).concat(r.avertit.map(function (t) { return h('p', { class: 'info', text: t }); }))); }
    if (qui) qui.sel.addEventListener('change', function () { var m = meds.filter(function (y) { return y.nom === qui.sel.value; })[0]; if (m && med) qual.value = m.qualite; maj(); });
    zone = h('div', { class: 'pile' }, h('p', { class: 'muted', text: RX.nomP(x.f) + (papier ? '. Le document est signé sur papier : notez ici qui l’a signé et quand.' : contre ? '. Signé par ' + d.signature.signataire + ' le ' + L.frH(L.ms(d.signature.examen)) + '.' : '. Vous signez avec votre compte, au nom de ' + RX.moi() + '. Le contenu ne sera plus modifiable.') }),
      contre ? null : q.el, qui ? qui.el : null, med ? h('label', {}, 'Qualité', qual) : null, avis);
    zone.addEventListener('change', maj); zone.addEventListener('input', maj); maj();
    return U.modale((contre ? 'Contresigner : ' : papier ? 'Signature sur papier : ' : 'Signer : ') + e.libelle, zone, [{ texte: 'Annuler' }, { texte: papier ? 'Enregistrer' : contre ? 'Contresigner' : 'Signer', classe: 'primaire', action: async function () {
      var g = donnees(), r = verifier(); if (r.bloque.length) throw new Error(r.bloque[0]);
      var data = Object.assign(G.base(x.f, e), { doc: d.id, patientId: d.patientId, version: d.version, examen: g.examen, signataire: g.signataire, qualite: g.qualite });
      if (contre) data.contre = true;
      else { var c = contenu(x, b); data.aContresigner = r.aContresigner; data.fige = { modele: c.modele, valeurs: L.signer(c.valeurs, g) }; }
      await s().enregistrer(papier ? 'LEGAUX_PAPIER' : med ? 'LEGAUX_SIGNATURE' : 'LEGAUX_DECISION', data);
      V.b = null; U.toast(r.aContresigner ? 'Signé. Un psychiatre doit contresigner.' : 'Signé. Le document est à envoyer.');
    } }]);
  }

  // ------------------------------------------------------------ Envoi
  function modaleEnvoi(x) {
    var b = brouillon(x), e = x.e, l = destinataires(x, b), q = RX.champDate('Date et heure de l’envoi', local(Date.now()), true), depot = h('input', { type: 'text', maxlength: 120, value: b.depot }), plex = l.some(function (d) { return d.moyen === L.PLEX; });
    var choix = l.map(function (d) { var c = h('input', { type: 'checkbox', checked: true }), m = h('select', { 'aria-label': 'Moyen d’envoi : ' + d.l }, L.MOYENS.map(function (y) { return h('option', { value: y, text: y, selected: y === d.moyen }); })); return { d: d, c: c, m: m }; });
    var manque = pieces(x, b).filter(function (p) { return p.etat === 'manque'; });
    return U.modale('Noter l’envoi : ' + e.libelle, h('div', { class: 'pile' }, h('p', { class: 'muted', text: 'Tessera n’envoie rien : notez l’envoi une fois le document parti.' }), manque.length ? h('p', { class: 'alerte', text: 'Pièces manquantes : ' + manque.map(function (p) { return minuscule(p.libelle); }).join(', ') + '.' }) : null,
      choix.length ? choix.map(function (y) { return h('div', { class: 'grille-2' }, h('label', { class: 'case' }, y.c, h('span', { text: y.d.l })), y.m); }) : h('p', { class: 'alerte', text: 'Aucun destinataire : ajoutez-en un sur la page du document.' }), q.el, plex ? h('label', {}, 'Référence du dépôt ou de l’accusé de réception (facultatif)', depot) : null),
      [{ texte: 'Annuler' }, { texte: 'Enregistrer', classe: 'primaire', action: async function () {
        var dest = choix.filter(function (y) { return y.c.checked; }).map(function (y) { return { l: y.d.l, moyen: y.m.value }; }), av = e.avant && e.avant.statut === 'signe' && e.type.juge ? [e.avant.doc.id] : [], date = q.lire();
        await s().enregistrer('LEGAUX_ENVOI', Object.assign(G.base(x.f, e), { doc: e.doc.id, patientId: e.doc.patientId, date: date, destinataires: dest, depot: depot.value, pieces: contexte(x, b).pieces, avec: av }));
        V.b = null; U.toast('Envoi noté.');
        // L'envoi au juge se note une seule fois : formulaire d'Isocont prérempli
        if ((e.ty === 'iinfo' || e.ty === 'isais') && e.mesure && typeof e.ailleurs !== 'number' && G.peutIsocont('isocont.jld')) setTimeout(function () { G.dansIsocont('isocont.jld', { mesure: e.mesure.mesure, nature: e.ty === 'iinfo' ? 'INFO' : 'SAISINE', date: L.ms(date) }); }, 150);
      } }], { large: true });
  }

  // ------------------------------------------------------------ Fichier PDF
  /** Lignes d'un document écrites dans le PDF ; un champ vide laisse une place à remplir à la main. */
  function ecrire(doc, c, op, ty, dest) {
    L.fusion(c.modele, L.avecDestinataire(c.valeurs, dest)).forEach(function (l) {
      var t = l.segs.map(function (g) { if (g.etat !== 'manque') return g.t; var n = L.nature(op, ty, g.t.slice(1, -1)); return n === 'med' || n === 'medetab' ? '\n' + [POINTS, POINTS, POINTS].map(function (p) { return p + p; }).join('\n\n') : POINTS; }).join('');
      if (l.style === 'titre') doc.paragraphe(t, { taille: 14, style: 'gras', aligne: 'centre', avant: 6, apres: 4 }); else if (l.style === 'gras') doc.paragraphe(t, { taille: 10.5, style: 'gras', avant: 4, apres: 1 }); else doc.paragraphe(t || ' ', { taille: 10.5, apres: t ? 2 : 0 });
    });
  }
  function nouveau(sv, titre) {
    var masque = M.masqueDecompte(cfg(), sv), im = cfg().imagesDecompte || {}, fond = masque.fond && im[masque.fond];
    var doc = new SIC.pdf.Document({ titre: titre, auteur: '', marges: masque.marges, fond: fond ? fond.donnees : null, fondPages: masque.fondPages, nb: U.impressionNB(), piedDePage: function (n, total) { return 'Page ' + n + ' / ' + total; } });
    return { doc: doc, entete: function () { if (masque.entete) doc.paragraphe(masque.entete, { taille: 9, largeur: doc.largeurUtile * 0.55, apres: 8 }); else if (!fond) doc.paragraphe([U.etablissement(), U.libService(sv)].filter(Boolean).join('\n'), { taille: 9, apres: 8 }); } };
  }
  /** Fichiers du document : un seul PDF (courrier, pièces signées dans Tessera, décompte) ou un par pièce, selon le réglage. */
  function fichiers(x, b, dests) {
    var e = x.e, op = x.r.options, c = contenu(x, b), titre = e.libelle + ' ' + (x.f.ipp || ''), P = nouveau(e.service, titre), l = [], nom = nomFichier(titre), premier = true;
    (dests.length ? dests : [null]).forEach(function (d) { if (!premier) P.doc.nouvellePage(); premier = false; P.entete(); ecrire(P.doc, c, op, e.ty, d); });
    var jointes = pieces(x, b).filter(function (p) { return p.doc && p.doc.signature && !p.doc.signature.papier && !b.sans[p.doc.id]; }), dec = b.decompte && decomptable(x);
    function piece(Q, p) { var g = p.doc.signature, v = Object.assign({}, g.fige.valeurs); if (p.doc.contreseing) L.signer(v, g, p.doc.contreseing); Q.entete(); ecrire(Q.doc, { modele: g.fige.modele, valeurs: v }, op, p.doc.ty, null); }
    if (op.unPdf) { jointes.forEach(function (p) { P.doc.nouvellePage(); piece(P, p); }); if (dec) U.decomptePdf(e.mesure.mesure, Date.now(), P.doc); }
    l.push({ nom: nom + '.pdf', octets: P.doc.octets() });
    if (!op.unPdf) { jointes.forEach(function (p) { var Q = nouveau(e.service, p.libelle); piece(Q, p); l.push({ nom: nom + '_' + nomFichier(p.libelle) + '.pdf', octets: Q.doc.octets() }); }); if (dec) l.push({ nom: nom + '_decompte.pdf', octets: U.decomptePdf(e.mesure.mesure, Date.now()) }); }
    return l;
  }
  function produire(x, b) {
    var l = destinataires(x, b), un = l.filter(function (d) { return d.id === V.exemplaire; });
    if (U.tracerConsultation) U.tracerConsultation(x.f, 'export', x.e.libelle + ' (PDF)');
    var f = fichiers(x, b, un.length ? un : l);
    f.forEach(function (y) { U.telechargerOctets(y.nom, y.octets, 'application/pdf'); });
    U.toast(f.length > 1 ? f.length + ' fichiers enregistrés sur ce poste.' : 'Fichier enregistré sur ce poste.');
  }

  // ------------------------------------------------------------ Page
  function apercu(x, b) {
    var l = destinataires(x, b), d = l.filter(function (y) { return y.id === V.exemplaire; })[0] || l[0] || null, c = contenu(x, b);
    return h('div', { class: 'lg-papier' }, h('div', { class: 'lg-entete', text: [U.etablissement(), U.libService(x.e.service)].filter(Boolean).join('\n') }), lignes(L.fusion(c.modele, L.avecDestinataire(c.valeurs, d))));
  }
  function lignes(l) { return l.map(function (y) { return h('p', { class: y.style ? 'lg-' + y.style : null }, y.segs.length ? y.segs.map(function (g) { return h('span', { class: g.etat ? 'lg-' + g.etat : null, text: g.t }); }) : ' '); }); }
  function pageDocument(x) {
    var e = x.e, f = x.f, d = e.doc, op = x.r.options, t = e.type, b = brouillon(x), med = t.sig === 'med', signe = !!(d && d.signature), pret = L.pret(d), envoye = !!(d && d.envoi), prepare = G.peut(f, 'LEGAUX_ENVOI'), medecin = G.peut(f, 'LEGAUX_SIGNATURE'), ecrit = !signe && G.peut(f, 'LEGAUX_DOC'), signataire = G.aSigner(x), ou = L.reglageOu(op, e.ty);
    var feuille = h('div', { class: 'lg-apercu' }), champs = L.champsDe(L.modele(op, e.ty)), p = e.periode;
    function dessiner() { feuille.replaceChildren(apercu(x, b)); }
    function noter() { b.modifie = true; dessiner(); }
    function saisie(objet, nom, rows, off) { var z = h(rows ? 'textarea' : 'input', rows ? { rows: rows, maxlength: 6000, disabled: off } : { type: 'text', maxlength: 300, disabled: off }); z.value = objet[nom] || ''; z.addEventListener('input', function () { objet[nom] = z.value; noter(); }); return z; }
    var auto = [['Patient', RX.nomP(f)], ['Né(e) le', (f.naissance || '').split('-').reverse().join('/')], ['Identifiant', f.ipp], ['Mode de soins', G.libMode(e.mode)], ['Admission', p ? (p.heureConnue ? L.frH(p.debut) : L.fr(p.debut) + ' (heure inconnue)') : ''], ['Mesure', e.mesure ? e.mesure.type + ' depuis le ' + L.frH(e.mesure.debut) : ''], ['Échéance', e.due === null ? '' : G.echeance(e) + ' (' + e.base + ')']].filter(function (y) { return y[1]; });
    var secs = champs.filter(function (n) { return L.nature(op, e.ty, n) === 'sec'; }), meds = (t.tx || []).filter(function (n) { return champs.some(function (y) { return RP.cle(y) === RP.cle(n); }); }).concat(champs.filter(function (n) { return L.nature(op, e.ty, n) === 'medetab'; }));
    var inconnus = signe ? [] : champs.filter(function (n) { return !L.nature(op, e.ty, n); }), tape = medecin || (prepare && (b.dictee || !med)), dest = destinataires(x, b), jp = pieces(x, b);
    var ajouts = Object.keys(op.destinataires).filter(function (k) { return !dest.some(function (y) { return y.id === k; }) && !L.interdit(op, e.ty, e.prefet, k) && !(k === 'tiers' && e.mode === 'SPI'); });
    dessiner();

    var actions = [
      ecrit && !e.fini ? h('button', { class: 'btn', type: 'button', onclick: function () { tenter(async function () { await enregistrer(x, b, d && d.etape === 'sign' ? 'sign' : 'prep'); U.toast('Enregistré.'); }); } }, 'Enregistrer') : null,
      ecrit && prepare && !e.fini && !(d && d.etape === 'sign') ? h('button', { class: 'btn' + (signataire ? '' : ' primaire'), type: 'button', onclick: function () { tenter(async function () { await enregistrer(x, b, 'sign'); U.toast('Le document est prêt pour le signataire.'); }); } }, 'Prêt à signer') : null,
      !signe && !e.fini && signataire && ou !== 'papier' ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleSigner(x, 'tessera'); } }, 'Signer dans Tessera') : null,
      !signe && !e.fini && prepare && ou !== 'tessera' ? h('button', { class: 'btn', type: 'button', onclick: function () { modaleSigner(x, 'papier'); } }, 'Noter une signature sur papier') : null,
      signe && !pret && signataire && ou !== 'papier' ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleSigner(x, 'tessera', true); } }, 'Contresigner') : null,
      signe && !pret && prepare && ou !== 'tessera' ? h('button', { class: 'btn', type: 'button', onclick: function () { modaleSigner(x, 'papier', true); } }, 'Noter un contreseing sur papier') : null,
      pret && !envoye && prepare ? h('button', { class: 'btn primaire', type: 'button', onclick: function () { modaleEnvoi(x); } }, 'Noter l’envoi') : null,
      h('button', { class: 'btn', type: 'button', onclick: function () { tenter(async function () { produire(x, b); }); } }, 'Enregistrer en PDF'),
      !signe && !e.fini && prepare && !t.demande ? h('button', { class: 'btn', type: 'button', onclick: function () { G.modaleFait(x, 'fait'); } }, 'Fait hors de Tessera') : null,
      !signe && !e.fini && prepare && !t.demande ? h('button', { class: 'btn', type: 'button', onclick: function () { G.modaleFait(x, 'sansobjet'); } }, 'Sans objet') : null,
      d && G.peut(f, 'LEGAUX_ANNULATION') && (signe || t.demande) ? h('button', { class: 'btn danger', type: 'button', onclick: function () { G.modaleAnnuler(x); } }, signe ? 'Remplacer ce document' : 'Abandonner') : null
    ];
    return h('div', { class: 'pile', 'data-page-document': e.cle },
      h('div', { class: 'barre' }, h('button', { class: 'btn', type: 'button', onclick: async function () { if (b.modifie && !await U.confirmer('Quitter sans enregistrer ce que vous avez saisi ?')) return; G.fermer(); } }, '‹ Retour'), h('h1', { text: e.libelle }), h('span', { class: 'badge ' + (G.NIVEAUX[e.niveau] || ''), text: G.echeance(e) }), G.badgeStatut(e)),
      e.attend && !signe ? h('p', { class: 'info', text: 'Le psychiatre signe d’abord : ' + minuscule(e.avant.libelle) + '. Vous pouvez préparer ce document en attendant.' }) : null,
      inconnus.length ? h('p', { class: 'alerte', text: 'Champs du modèle non reconnus : ' + inconnus.join(', ') + '. Rattachez-les dans les réglages, Modèles.' }) : null,
      h('div', { class: 'lg-page' }, h('div', { class: 'pile' },
        h('section', { class: 'rx-categorie pile' }, h('h2', { text: 'Partie administrative' }), h('dl', { class: 'lg-auto' }, auto.map(function (y) { return h('div', {}, h('dt', { text: y[0] }), h('dd', { text: y[1] })); })),
          h('label', {}, 'Référence du courrier', saisie(b, 'ref', 0, !ecrit)), secs.map(function (n) { return h('label', {}, n, saisie(b.champs, n, 0, !ecrit)); }),
          e.ty === 'sortie' ? h('label', {}, 'Sortie prévue', (function () { var z = h('input', { type: 'datetime-local', value: b.prevue, disabled: !ecrit }); z.addEventListener('input', function () { b.prevue = z.value; noter(); }); return z; })()) : null,
          h('label', {}, 'Mot au signataire (n’est pas imprimé)', saisie(b, 'note', 0, !ecrit))),
        meds.length ? h('section', { class: 'rx-categorie pile' }, h('h2', { text: med ? 'Partie médicale' : 'Observations' }),
          med && ecrit && !medecin ? coche('Je tape sous la dictée du médecin', b.dictee, function (v) { b.dictee = v; b.modifie = true; U.rendreContenu(); }) : null,
          d && d.dictee && !signe && medecin ? h('p', { class: 'info', text: 'Texte tapé par le secrétariat sous la dictée : relisez-le avant de signer.' }) : null,
          meds.map(function (n) { return h('label', {}, n, saisie(b.textes, n, 4, !ecrit || !tape)); })) : null,
        decomptable(x) ? h('section', { class: 'rx-categorie pile' }, h('h2', { text: 'Produit avec le courrier' }), coche('Décompte des heures, calculé par Isocont', b.decompte, function (v) { b.decompte = v; U.rendreContenu(); }), h('small', { class: 'muted', text: 'Décisions et réévaluations médicales : à prendre dans le dossier informatisé.' })) : null,
        jp.length ? h('section', { class: 'rx-categorie pile' }, h('h2', { text: 'Pièces à joindre' }), h('ul', { class: 'lg-liste' }, jp.map(function (y) {
          var ici = y.doc && y.doc.signature && !y.doc.signature.papier;
          return h('li', { class: 'lg-ligne' }, ici ? coche(y.libelle, !b.sans[y.doc.id], function (v) { b.sans[y.doc.id] = !v; }) : h('span', { class: 'lg-quoi', text: y.libelle }), h('span', { class: 'badge ' + (y.etat === 'manque' ? 'warn' : y.etat === 'dpi' ? '' : 'ok'), text: y.etat === 'manque' ? 'Manque' : y.etat === 'dpi' ? 'À prendre dans le dossier' : ici || y.etat === 'avec' ? 'Dans le fichier' : 'À joindre (papier)' }));
        }))) : null,
        h('section', { class: 'rx-categorie pile' }, h('h2', { text: 'Destinataires' }), envoye ? h('p', { text: 'Envoyé le ' + G.quand(L.ms(d.envoi.date)) + ' : ' + d.envoi.destinataires.map(function (y) { return y.l + (y.moyen ? ' (' + y.moyen + ')' : ''); }).join(', ') + '.' + (d.envoi.depot ? ' Dépôt : ' + d.envoi.depot + '.' : '') }) : [
          e.type.nouveau || (!e.prefet && dest.some(function (y) { return y.id === 'pref'; })) ? h('p', { class: 'info', text: 'Au préfet : identité et situation administrative seulement. Ni certificat, ni avis médical, ni indication sur la nature des soins.' }) : null,
          dest.length ? h('ul', { class: 'lg-liste' }, dest.map(function (y) { return h('li', { class: 'lg-ligne' }, h('div', { class: 'lg-quoi' }, h('b', { text: y.l }), h('small', { text: [y.svc, y.moyen, y.mail].filter(Boolean).join(' · ') })), prepare ? h('button', { class: 'btn petit', type: 'button', 'aria-label': 'Retirer ' + y.l, onclick: function () { b.moins.push(y.id); b.plus = b.plus.filter(function (k) { return k !== y.id; }); b.modifie = b.modifie || !signe; U.rendreContenu(); } }, 'Retirer') : null); })) : h('p', { class: 'muted', text: 'Aucun destinataire.' }),
          prepare && ajouts.length ? h('label', {}, 'Ajouter un destinataire pour ce document', h('select', { onchange: function (ev) { var k = ev.target.value; if (!k) return; b.moins = b.moins.filter(function (y) { return y !== k; }); b.plus.push(k); b.modifie = b.modifie || !signe; U.rendreContenu(); } }, h('option', { value: '', text: 'Choisir…' }), ajouts.map(function (k) { return h('option', { value: k, text: libDest(op, k) }); }))) : null]),
        h('div', { class: 'rx-actions lg-actions' }, actions),
        d && d.signature ? h('small', { class: 'muted', text: 'Signé par ' + d.signature.signataire + ' le ' + L.frH(L.ms(d.signature.examen)) + (d.signature.papier ? ', sur papier' : ', dans Tessera') + (d.contreseing ? ' ; contresigné par ' + d.contreseing.signataire : '') + '.' }) : h('small', { class: 'muted', text: e.expl })),
        h('section', { class: 'lg-colonne', 'aria-label': 'Aperçu du document' }, dest.length > 1 ? h('label', {}, 'Exemplaire pour', h('select', { onchange: function (ev) { V.exemplaire = ev.target.value; dessiner(); } }, h('option', { value: '', text: 'Tous les destinataires (aperçu du premier)' }), dest.map(function (y) { return h('option', { value: y.id, text: y.l, selected: y.id === V.exemplaire }); }))) : null, feuille)));
  }
  Object.assign(G, { pageDocument: pageDocument, lignes: lignes, fichiers: fichiers, brouillon: brouillon });
})();
