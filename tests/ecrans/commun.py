# SPDX-License-Identifier: EUPL-1.2
"""
Parcours des écrans : ce que toutes les parties ont en commun (navigateur, démonstration neuve, connexion, bilan).
Chaque partie (tests/ecrans/parties/) s'écrit « with parcours() as (a, ctx, nav): » et ne compte pas sur une autre.
"""
import argparse, datetime, os, re, sys, time
from playwright.sync_api import sync_playwright
from contextlib import contextmanager

p_args = argparse.ArgumentParser()
p_args.add_argument('--url', default='http://localhost:8765/app/')
p_args.add_argument('--captures', default='')
ARGS = p_args.parse_args()
erreurs, echecs = [], []
MDP = 'Carotte-Verte-Demo-27'
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
_auj = datetime.date.today()
MARDI = _auj - datetime.timedelta(days=_auj.weekday()) + datetime.timedelta(days=1)   # jour vécu par le navigateur

def verifier(condition, libelle):
    print(('  ok  ' if condition else ' ÉCHEC ') + libelle)
    if not condition: echecs.append(libelle)

def capture(page, nom):
    if ARGS.captures: page.screenshot(path=ARGS.captures.rstrip('/') + '/' + nom + '.png', full_page=True)

def connecter(a, identifiant, mdp):
    a.get_by_label('Identifiant').fill(identifiant); a.get_by_label('Mot de passe', exact=True).fill(mdp)
    a.get_by_role('button', name='Se connecter').click(); time.sleep(4)
    if a.locator('button', has_text='Données réelles').count(): a.locator('button', has_text='Données réelles').first.click(); time.sleep(2)

def nom_exact(a, selecteur, nom):
    # « Documents » ne doit pas ouvrir « Documents légaux » : nom entier (suivi ou non d'un compteur) d'abord, sinon début ou partie du nom
    exact = a.locator(selecteur, has_text=re.compile(r'^\s*' + re.escape(nom) + r'\s*\d*\+?\s*$'))
    return exact if exact.count() else a.locator(selecteur, has_text=nom)

def ouvrir_module(a, nom):
    # Barre des favoris : un module non épinglé s'ouvre par le menu « Modules »
    b = nom_exact(a, '.barre-modules button.bouton-module:not(.bouton-menu-modules)', nom)
    if b.count(): b.first.click()
    else:
        a.locator('.barre-modules .bouton-menu-modules').click(); time.sleep(0.6)
        nom_exact(a, 'dialog[open] .menu-module-nom', nom).first.click()
    time.sleep(1.3)

def module_dispo(a, nom):
    # Présent dans la barre ou, barre des favoris activée, dans le menu « Modules »
    if a.locator('.barre-modules button.bouton-module:not(.bouton-menu-modules)', has_text=nom).count(): return 1
    if not a.locator('.barre-modules .bouton-menu-modules').count(): return 0
    a.locator('.barre-modules .bouton-menu-modules').click(); time.sleep(0.6)
    n = a.locator('dialog[open] .menu-module-nom', has_text=nom).count()
    a.keyboard.press('Escape'); time.sleep(0.4)
    return 1 if n else 0

def fenetre(a, nom, premier=True):
    ouvrir_module(a, nom)
    # La fenêtre retrouve l'onglet laissé : les vérifications partent du premier onglet
    if premier and a.locator('nav.onglets button').count(): a.locator('nav.onglets button').first.click(); time.sleep(1)

def attendre_parti(loc, delai=30):
    # Attend la fin d'une opération qui fait disparaître un élément (remise de clés : journaux relus ensuite, plus ou moins
    # vite selon la machine). Sans exception : la vérification qui suit donne le verdict
    fin = time.time() + delai
    while loc.count() and time.time() < fin: time.sleep(0.3)
    time.sleep(0.5)

def onglets(a): return a.locator('nav.onglets button').all_inner_texts()

def attendre_vrai(a, expression, delai=15):
    # Attend qu'une expression soit vraie dans la page (wait_for_function est refusé par les règles de sécurité de la page)
    fin = time.time() + delai
    while time.time() < fin:
        if a.evaluate('!!(' + expression + ')'): return True
        time.sleep(0.3)
    return False

def envoyer_message_unite2(a):
    # Message du cadre à l'Unité 2, avec une demande de travaux de l'Unité 1 (la partie 5 vérifie ce que l'autre service en voit)
    fenetre(a, 'Messagerie')
    a.get_by_role('button', name='+ Nouveau message').click(); time.sleep(0.8)
    d = a.locator('dialog[open]')
    d.get_by_label('Ajouter un destinataire').select_option('service|U2'); time.sleep(0.3)
    d.get_by_label('Objet', exact=True).fill('Essai de la messagerie (fictif)'); d.get_by_label('Message', exact=True).fill('Message d’essai pour l’Unité 2 (fictif)')
    d.get_by_role('button', name='Rattacher un élément…').click(); time.sleep(0.6)
    d2 = a.locator('dialog[open]').last
    d2.get_by_label('Module').select_option('travaux'); time.sleep(0.4)
    d2.locator('label.case', has_text='Chambre 12').first.locator('input').check(); d2.get_by_role('button', name='Rattacher').click(); time.sleep(0.6)
    a.locator('dialog[open] .ms-envoyer').click(); time.sleep(1.5)

def creer_comptes_unite2(a):
    a.evaluate("""async () => { const s = SIC.ui.App.session;
      await s.creerCompte({ nom: 'Cadre Deux (fictif)', login: 'cadre.u2', motDePasse: 'motdepasse-cadre-u2', roles: ['CADRE'], services: ['U2'] });
      await s.creerCompte({ nom: 'Ide Deux (fictif)', login: 'ide.u2', motDePasse: 'motdepasse-ide-u2', roles: ['IDE'], services: ['U2'] });
      await s.creerCompte({ nom: 'Garde (fictif)', login: 'garde', motDePasse: 'motdepasse-garde', roles: ['ADMIN_GARDE'], services: [] });
      await s.creerCompte({ nom: 'Dr Arnaud (fictif)', login: 'dr.arnaud', motDePasse: 'motdepasse-medecin', roles: ['MEDECIN'], services: ['U1'] });
      await s.creerCompte({ nom: 'Mme Service (fictif)', login: 'as.social', motDePasse: 'motdepasse-social', roles: ['SOCIAL'], services: ['U1'] });
      const cm = s.comptes.find(c => c.login === 'dr.arnaud');
      const meds = JSON.parse(JSON.stringify(SIC.ui.config().medecins || { liste: [] })); const ma = (meds.liste || []).find(m => m.id === 'm-arnaud'); if (ma) { ma.compte = cm.id; await s.enregistrer('CONFIG', { cle: 'medecins', valeur: meds }); }
      await s.creerCompte({ nom: 'Directrice des soins (fictif)', login: 'ds', motDePasse: 'motdepasse-ds-01', roles: ['DIRECTEUR_SOINS'], services: [] });
      await s.modifierCoffre(async (coffre, comptes) => { comptes.filter(c => /\\.u2$|^garde$|^ds$|^as\\.social$|^dr\\.arnaud$/.test(c.login)).forEach(c => { c.mdpProvisoire = false; }); }); }""")
    a.get_by_role('button', name='Verrouiller').click(); time.sleep(1)
    connecter(a, 'cadre', MDP)   # l'administrateur se reconnecte : remise des clés aux nouveaux comptes

@contextmanager
def parcours():
    with sync_playwright() as p:
        nav = p.chromium.launch(args=['--lang=fr', '--no-sandbox'])
        ctx = nav.new_context(viewport={'width': 1400, 'height': 1000}, locale='fr-FR', timezone_id='Europe/Paris')
        a = ctx.new_page()
        # Données de démonstration placées autour d'aujourd'hui (événements à J+3…) : le parcours se déroule un mardi à 10 h de la
        # semaine en cours, pour que les vérifications ne dépendent pas du jour où il est lancé (l'heure s'écoule ensuite normalement)
        a.clock.install(time=datetime.datetime(MARDI.year, MARDI.month, MARDI.day, 10, 0))
        # Rubriques repliables (0.43.0) : dépliées pendant le parcours pour atteindre leurs champs, sauf dans la vérification
        # qui les replie (window.__toutDeplier = false)
        a.add_init_script("window.__toutDeplier = true; new MutationObserver(function () { if (window.__toutDeplier) document.querySelectorAll('.repliable.replie').forEach(function (x) { x.classList.remove('replie'); }); }).observe(document, { subtree: true, childList: true });")
        a.on('pageerror', lambda e: erreurs.append(str(e)))
        a.on('console', lambda m: erreurs.append('console : ' + m.text) if m.type == 'error' else None)
        a.on('dialog', lambda d: d.dismiss() if d.message.startswith('Imprimer toutes') else d.accept())
        a.goto(ARGS.url)
        # Fenêtres de l'outil (0.80.0) : réponses d'office pendant le parcours (comme les fenêtres du navigateur auparavant)
        a.evaluate("SIC.ui.reponsesAutomatiques((m, g, v) => g === 'question' ? v : !m.startsWith('Imprimer toutes'))")

        print('Démonstration : dossier fictif, administrateur et cadre de tous les services')
        a.get_by_role('button', name='Mode démonstration (données fictives)').click()
        a.get_by_placeholder('Prénom NOM').fill('Cadre Démo (fictif)'); a.get_by_placeholder('ex. prenom.nom').fill('cadre')
        pw = a.locator('input[type=password]'); pw.nth(0).fill(MDP); pw.nth(1).fill(MDP)
        if a.get_by_label('Charger des données fictives de démonstration').count(): a.get_by_label('Charger des données fictives de démonstration').check()
        a.get_by_role('button', name='Initialiser le dossier').click()
        a.wait_for_selector('.code-secours', timeout=90000)
        a.get_by_text('J’ai noté le code de secours').click(); a.get_by_role('button', name='Continuer').click(); time.sleep(4)

        # Barre par groupes (0.130.0) : activée dans la démonstration ; le parcours ouvre les modules un par un, par leur propre
        # bouton, et vérifie les groupes à part (« Barre par groupes », plus bas)
        verifier(a.locator('.barre-groupes button').all_inner_texts()[0] == 'Aujourd’hui' and a.locator('.barre-groupes button', has_text='Logistique').count() == 1, 'démonstration : barre par groupes activée')
        a.evaluate("SIC.ui.enregistrerConfig([['groupesBarre', {}]])"); time.sleep(1.5)
        verifier(a.locator('.barre-groupes button').count() > 3, 'barre par groupes : présentation de départ quand rien n’est réglé (0.167.0)')
        a.evaluate("SIC.ui.enregistrerConfig([['groupesBarre', { active: false, dispositions: { U2: { ordre: ['agenda', 'equipe', 'unite'], masques: [], modules: { salles: ['logistique', 'agenda'] } } } }]])"); time.sleep(1.5)
        verifier(a.locator('.barre-modules .bouton-menu-modules').count() == 1 and a.locator('.barre-groupes').count() == 0, 'barre par groupes désactivée : un bouton par module, comme avant')
        yield a, ctx, nav
        nav.close()

    if erreurs: print('\nErreurs du navigateur :'); [print('  ' + e) for e in erreurs[:20]]
    if echecs: print('\n' + str(len(echecs)) + ' vérification(s) en échec.')
    print('\nPartie ' + ('en échec' if erreurs or echecs else 'réussie') + '.')
    sys.exit(1 if erreurs or echecs else 0)
