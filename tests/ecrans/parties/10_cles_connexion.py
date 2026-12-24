# SPDX-License-Identifier: EUPL-1.2
"""Parcours des écrans, partie 10 : remises de clés, connexion, courbe des clés, dossier fixé.
Lancée par tests/ecrans/parcours.py (données fictives uniquement) ; repart d'une démonstration neuve."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *

with parcours() as (a, ctx, nav):
    # Remises de clés à confirmer (0.71.0) : un prêt de droits écrit par le cadre depuis une autre session ne remet aucune
    # clé ; l'administrateur le voit (rappel, panneau « Clés à remettre ») et confirme
    for _ in range(3): a.keyboard.press('Escape'); time.sleep(0.3)
    r = a.evaluate("""(async () => { const s = SIC.ui.App.session, M = SIC.model, sv = (s.etat.config.services || [])[0].code;
      await s.creerComptes([{ nom: 'Cadre Essai (fictif)', login: 'cadre.essai', motDePasse: 'mot de passe cadre essai', roles: ['CADRE'], services: [sv] },
        { nom: 'Agent Essai (fictif)', login: 'agent.essai', motDePasse: 'mot de passe agent essai', roles: [], services: [sv] }]);
      const cadre = s.comptes.find(c => c.login === 'cadre.essai'), ag = s.comptes.find(c => c.login === 'agent.essai');
      const autre = new SIC.Session(SIC.ui.App.dossier); await autre.chargerCoffre(); await autre.connexionMotDePasse('cadre.essai', 'mot de passe cadre essai');
      const j = (n) => M.dateLocaleISO(Date.now() + n * 864e5), cfg = autre.etat.config.delegations || { prets: [] };
      const pret = { id: 'pret-essai', de: cadre.id, a: ag.id, debut: j(-1), fin: j(20), roles: ['CADRE'], services: [sv], motif: 'essai (fictif)', par: cadre.id, le: new Date().toISOString() };
      await autre.enregistrer('CONFIG', { cle: 'delegations', valeur: { prets: (cfg.prets || []).concat([pret]) } });
      autre.verrouiller();
      await s.synchroniser(); await s.creerClesManquantes();
      const cles = [...new Set(s.coffre.enveloppes.filter(e => e.pour === ag.id).map(e => e.cle))];
      return { isocont: cles.indexOf('isocont') >= 0, attente: s.remisesAConfirmer().filter(x => x.id === ag.id && x.motif === 'pret').length }; })()""")
    verifier(r['isocont'] is False and r['attente'] >= 1, 'remises de clés : prêt écrit par le cadre, aucune clé remise d’office (' + str(r) + ')')
    fenetre(a, 'Isolement')
    verifier(a.locator('.bandeau-apercu', has_text='attendent votre confirmation').count() == 1, 'remises de clés : rappel affiché à l’administrateur')
    a.locator('.bandeau-apercu', has_text='attendent votre confirmation').locator('button', has_text='Voir').click(); time.sleep(1.2)
    pr = a.locator('section.panneau', has=a.locator('h2', has_text='Clés à remettre'))
    verifier(pr.count() == 1 and 'Agent Essai (fictif)' in pr.inner_text() and 'prêt de droits' in pr.inner_text(), 'remises de clés : panneau « Clés à remettre » (agent, clés, origine)')
    capture(a, 'remises-cles')
    pr.locator('button', has_text='Tout remettre').click(); attendre_parti(pr)
    r2 = a.evaluate("""(() => { const s = SIC.ui.App.session; return { attente: s.remisesAConfirmer().length, trace: s.evts.filter(e => e.type === 'COMPTE' && e.data.action === 'REMISES_CLES').length }; })()""")
    verifier(r2['attente'] == 0 and r2['trace'] >= 1 and a.locator('h2', has_text='Clés à remettre').count() == 0, 'remises de clés : confirmation, clés remises, trace au journal (' + str(r2) + ')')
    # Refus (0.72.0) : un second prêt du cadre est refusé par le bouton « Refuser » ; le prêt est annulé et marqué refusé,
    # visible dans la table des prêts (cadre, agents)
    r3 = a.evaluate("""(async () => { const s = SIC.ui.App.session, M = SIC.model, sv = (s.etat.config.services || [])[0].code;
      await s.creerComptes([{ nom: 'Agent Refus (fictif)', login: 'agent.refus', motDePasse: 'mot de passe agent refus', roles: [], services: [sv] }]);
      const cadre = s.comptes.find(c => c.login === 'cadre.essai'), ag = s.comptes.find(c => c.login === 'agent.refus');
      const autre = new SIC.Session(SIC.ui.App.dossier); await autre.chargerCoffre(); await autre.connexionMotDePasse('cadre.essai', 'mot de passe cadre essai');
      const j = (n) => M.dateLocaleISO(Date.now() + n * 864e5), cfg = autre.etat.config.delegations || { prets: [] };
      const pret = { id: 'pret-refus', de: cadre.id, a: ag.id, debut: j(-1), fin: j(20), roles: ['CADRE'], services: [sv], motif: 'refus (fictif)', par: cadre.id, le: new Date().toISOString() };
      await autre.enregistrer('CONFIG', { cle: 'delegations', valeur: { prets: (cfg.prets || []).concat([pret]) } });
      autre.verrouiller(); await s.synchroniser(); await s.creerClesManquantes();
      return s.remisesAConfirmer().filter(x => x.id === ag.id).length; })()""")
    fenetre(a, 'Isolement')
    a.locator('.bandeau-apercu', has_text='attendent votre confirmation').locator('button', has_text='Voir').click(); time.sleep(1.2)
    pr = a.locator('section.panneau', has=a.locator('h2', has_text='Clés à remettre'))
    verifier(r3 >= 1 and pr.locator('tr', has_text='Agent Refus (fictif)').locator('button', has_text='Refuser').count() == 1, 'remises de clés : bouton « Refuser » proposé (' + str(r3) + ')')
    pr.locator('tr', has_text='Agent Refus (fictif)').locator('button', has_text='Refuser').click(); attendre_parti(pr.locator('tr', has_text='Agent Refus (fictif)'))
    r4 = a.evaluate("""(() => { const s = SIC.ui.App.session, p = s.etat.config.delegations.prets.find(x => x.id === 'pret-refus'); return { attente: s.remisesAConfirmer().length, refuse: !!(p && p.annule && p.refuse), trace: s.evts.filter(e => e.type === 'COMPTE' && e.data.action === 'REMISES_REFUSEES').length }; })()""")
    verifier(r4['attente'] == 0 and r4['refuse'] and r4['trace'] == 1, 'remises de clés : refus, prêt annulé et marqué refusé, trace au journal (' + str(r4) + ')')
    fenetre(a, 'Équipe', False); a.locator('nav.onglets button', has_text='Prêts de droits').click(); time.sleep(1)
    verifier(a.locator('table.table-prets tr', has_text='Agent Refus (fictif)').filter(has_text='Refusé par l’administrateur').count() == 1, 'prêts de droits : prêt refusé signalé dans la table')
    capture(a, 'prets-refuse')
    # Signature des saisies (0.72.0) : un réglage écrit au nom du cadre par un autre agent, sans passer par l'écran, est
    # écarté à la lecture ; l'administrateur en est averti (rappel, panneau « Signature des saisies »)
    r5 = a.evaluate("""(async () => { const s = SIC.ui.App.session, cadre = s.comptes.find(c => c.login === 'cadre.essai');
      const autre = new SIC.Session(SIC.ui.App.dossier); await autre.chargerCoffre(); await autre.connexionMotDePasse('agent.essai', 'mot de passe agent essai');
      await autre.enregistrer('CONFIG', { cle: 'etablissement', valeur: 'Établissement forgé (fictif)' }, undefined, { sansControle: true, by: cadre.id });
      autre.verrouiller(); await s.synchroniser();
      return { etab: s.etat.config.etablissement, ecartees: s.saisiesEcartees().map(x => x.raison), exigee: !!s.etatSignatures().exigee }; })()""")
    verifier(r5['etab'] != 'Établissement forgé (fictif)' and r5['ecartees'] == ['au-nom-d-un-autre'] and r5['exigee'], 'signature des saisies : réglage écrit au nom du cadre écarté (' + str(r5) + ')')
    fenetre(a, 'Isolement')
    verifier(a.locator('.bandeau-secours', has_text='écartée').count() == 1, 'signature des saisies : rappel affiché à l’administrateur')
    a.locator('.bandeau-secours', has_text='écartée').locator('button', has_text='Voir').click(); time.sleep(1.2)
    ps = a.locator('section.panneau', has=a.locator('h2', has_text='Signature des saisies'))
    verifier(ps.count() == 1 and 'écrite au nom d’un autre agent' in ps.inner_text() and 'Signature exigée depuis' in ps.inner_text(), 'signature des saisies : panneau (exigence, saisie écartée, motif)')
    # Contrôle des droits à la lecture (0.73.0) : un réglage signé par un agent sans ce droit n'est pas appliqué, et signalé
    r6 = a.evaluate("""(async () => { const s = SIC.ui.App.session;
      const autre = new SIC.Session(SIC.ui.App.dossier); await autre.chargerCoffre(); await autre.connexionMotDePasse('agent.essai', 'mot de passe agent essai');
      await autre.enregistrer('CONFIG', { cle: 'etablissement', valeur: 'Hors droit (fictif)' }, undefined, { sansControle: true });
      autre.verrouiller(); await s.synchroniser();
      return { etab: s.etat.config.etablissement, horsDroit: s.reglagesHorsDroit().map(x => x.cle) }; })()""")
    verifier(r6['etab'] != 'Hors droit (fictif)' and r6['horsDroit'] == ['etablissement'], 'droits à la lecture : réglage écrit sans en avoir le droit non appliqué (' + str(r6) + ')')
    SIC = a.evaluate("(() => { SIC.ui.rendreContenu(); return 1; })()"); time.sleep(1.2)
    ps = a.locator('section.panneau', has=a.locator('h2', has_text='Signature des saisies'))
    if ps.count() and 'sans en avoir le droit' not in ps.inner_text(): ps.locator('h2').first.click(); time.sleep(0.6)
    verifier(ps.count() == 1 and 'sans en avoir le droit' in ps.inner_text(), 'droits à la lecture : réglage listé dans le panneau « Signature des saisies »')
    # Autres saisies (0.74.0) : une annulation écrite sans en avoir le droit n'annule rien (agent sans rôle, dont le prêt
    # a été refusé ; l'agent du premier prêt, confirmé, a reçu le rôle de cadre et annulerait de plein droit)
    r7 = a.evaluate("""(async () => { const s = SIC.ui.App.session, cible = s.evts.find(e => e.type === 'CONFIG' && !e.lot && e.data.cle === 'delegations');   // réglage du socle : son journal est lu par tous
      const avant = s.saisiesHorsDroit().length;
      const autre = new SIC.Session(SIC.ui.App.dossier); await autre.chargerCoffre(); await autre.connexionMotDePasse('agent.refus', 'mot de passe agent refus');
      await autre.enregistrer('ANNULATION', { cible: cible.id, motif: 'hors droit (fictif)' }, undefined, { sansControle: true });
      autre.verrouiller(); await s.synchroniser();
      return { annule: !!s.etat.annules[cible.id], plus: s.saisiesHorsDroit().length - avant, types: s.saisiesHorsDroit().map(x => x.type) }; })()""")
    verifier(r7['annule'] is False and r7['plus'] == 1 and 'ANNULATION' in r7['types'], 'droits à la lecture : annulation écrite sans en avoir le droit sans effet (' + str(r7) + ')')
    capture(a, 'signatures-saisies')
    # Délai de sept jours (0.76.0) : isolement long de démonstration (Unité 2), second maintien rendu avant la 192e heure
    r10 = a.evaluate("""(() => { const s = SIC.ui.App.session, st = s.etat, m = Object.values(st.mesures).find(x => x.patientId === 'P04' && typeof x.fin !== 'number');
      const j = SIC.model.suiviJLD(st, m, Date.now()); return { cycle: j.cycle, depuis: !!j.depuisDecision, ecart: Math.round((m.debut + 360 * 3600000 - j.decision.echeance) / 3600000), regle: SIC.model.optionsCas(st.config).septJours, msg: SIC.ui.cas.texteGreffe().indexOf('168 heures') > 0 }; })()""")
    verifier(r10['cycle'] == 3 and r10['depuis'] and r10['ecart'] == 22 and r10['regle'] == 'decision' and r10['msg'], 'délai de sept jours : échéance depuis la décision du juge, message type au greffe (' + str(r10) + ')')
    # Connexion (0.75.0) : règle des mots de passe, second facteur exigé pour l'administrateur, code de la clé exigé ;
    # clé de sécurité simulée par le navigateur (authentificateur virtuel avec l'extension PRF)
    pc = a.locator('section.panneau', has=a.locator('h2', has_text='Connexion : mots de passe et second facteur'))
    verifier(pc.count() == 1, 'connexion : panneau des règles de connexion (administrateur)')
    # Courbe des nouvelles clés (lot PQ-3, 0.108.0) : panneau de l'administrateur, P-256 par défaut
    pk = a.locator('section.panneau', has=a.locator('h2', has_text='Chiffrement : courbe des nouvelles clés'))
    verifier(pk.count() == 1 and pk.locator('select').input_value() == 'p256', 'courbe des nouvelles clés : panneau de l’administrateur, P-256 par défaut')
    verifier(a.evaluate("SIC.motsDePasse.refus('motdepasse-demo') !== '' && SIC.motsDePasse.refus('" + MDP + "') === ''"), 'connexion : règle renforcée des mots de passe')
    cdp = ctx.new_cdp_session(a); cdp.send('WebAuthn.enable')
    cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'ctap2Version': 'ctap2_1', 'transport': 'usb', 'hasResidentKey': False, 'hasUserVerification': True, 'isUserVerified': True, 'hasPrf': True, 'automaticPresenceSimulation': True}})
    moi = a.evaluate("""(async () => { const s = SIC.ui.App.session; await s.reglerConnexion({ regleMdp: 'renforcee', secondFacteur: ['ADMIN'], codeCle: true }); SIC.ui.rendreContenu(); return s.utilisateur.login; })()"""); time.sleep(1.5)
    verifier(a.locator('h1', has_text='Associez une clé de sécurité').count() == 1, 'second facteur : écran d’association de la clé, avant tout accès')
    capture(a, 'second-facteur')
    a.locator('input[type=password]').first.fill(MDP); a.get_by_role('button', name='Enregistrer ma clé et continuer').click(); time.sleep(8)
    r8 = a.evaluate("""(() => { const s = SIC.ui.App.session; return { double: s.connexionDouble, aFaire: s.secondFacteurAEnregistrer(), embs: s.coffre.emballages.filter(e => e.userId === s.utilisateur.id).map(e => [e.methode, !!e.cle2, !!(e.cle2 && e.cle2.uv)]) }; })()""")
    verifier(r8['double'] and not r8['aFaire'] and r8['embs'] == [['mdp', True, True]], 'second facteur : clé associée au mot de passe, code exigé (' + str(r8) + ')')
    a.get_by_role('button', name='Verrouiller').click(); time.sleep(1)
    connecter(a, moi, MDP); time.sleep(4)
    r9 = a.evaluate("""(() => { const s = SIC.ui.App.session; return { ouvert: !!s.cle, double: !!s.connexionDouble, ecartees: s.saisiesEcartees().length }; })()""")
    verifier(r9['ouvert'] and r9['double'], 'second facteur : reconnexion par la clé puis le mot de passe (' + str(r9) + ')')
    # Courbe des nouvelles clés : passage en P-384 (témoin P-384 créé, état attesté signé sans anomalie)
    r11 = a.evaluate("""(async () => { const s = SIC.ui.App.session; await s.reglerCourbe('p384'); const e = s.courbeNouvellesCles();
      return { courbe: e.courbe, temoin: (s.controle.etat.temoin384 || '').slice(0, 5), bloquantes: s.etatAttestation().anomalies.filter(x => x.bloquante).length }; })()""")
    verifier(r11['courbe'] == 'p384' and r11['temoin'] == 'p384:' and r11['bloquantes'] == 0, 'courbe des nouvelles clés : P-384 inscrite dans l’état attesté, témoin P-384 créé (' + str(r11) + ')')
    # Dossier des données fixé par le script (0.142.0) : chemin à copier avant de choisir le dossier
    cf = nav.new_context(viewport={'width': 1400, 'height': 1000}, locale='fr-FR', service_workers='block')
    if ARGS.url.startswith('http'): cf.grant_permissions(['clipboard-read', 'clipboard-write'], origin='/'.join(ARGS.url.split('/')[:3]))
    f = cf.new_page(); f.on('pageerror', lambda e: erreurs.append(str(e)))
    chemin = '\\\\serveur\\partage\\Tessera\\data'
    def page_fixee(route):
        r = route.fetch(); route.fulfill(response=r, body=r.text().replace('name="tessera-donnees" content=""', 'name="tessera-donnees" content="2026-12-24T01:00:00.000Z|' + chemin + '"'))
    f.route(ARGS.url, page_fixee)
    f.goto(ARGS.url); time.sleep(3)
    f.get_by_role('button', name='1. Copier le chemin').click(); time.sleep(0.5)
    verifier(f.evaluate('navigator.clipboard.readText()') == chemin, 'dossier fixé : chemin copié à la première ouverture')
    verifier(f.get_by_role('button', name='2. Ouvrir le dossier des données…').count() == 1 and f.locator('button', has_text='Mode démonstration').count() == 0, 'dossier fixé : seul ce dossier est proposé')
    capture(f, 'dossier-fixe')
