# SPDX-License-Identifier: EUPL-1.2
"""
Relevé automatique d'accessibilité (constat J6 de l'audit du 15 novembre 2026) : chaque fenêtre et chaque onglet de
Tessera, en mode démonstration (données fictives), analysés par axe-core selon les critères WCAG 2.1 niveaux A et AA,
sur lesquels repose le référentiel général d'amélioration de l'accessibilité (RGAA 4.1). Thème clair puis thème sombre.

Ce relevé ne couvre qu'une partie du RGAA (environ un tiers des critères se vérifient automatiquement) : le reste
(clavier, lecteur d'écran, pertinence des textes) se vérifie à la main (docs/accessibilite.md).

    python3 -m http.server 8765        (à la racine du dépôt)
    python3 tests/ecrans/accessibilite.py --axe chemin/vers/axe.min.js [--rapport rapport.md] [--json releve.json]
Lancé sur GitHub par le flux « Accessibilité » (.github/workflows/accessibilite.yml). Ne bloque pas : il rend compte.
"""
import argparse, json, re, time, datetime
from playwright.sync_api import sync_playwright

p_args = argparse.ArgumentParser()
p_args.add_argument('--url', default='http://localhost:8765/app/')
p_args.add_argument('--axe', required=True)
p_args.add_argument('--rapport', default='rapport-accessibilite.md')
p_args.add_argument('--json', default='')
ARGS = p_args.parse_args()
MDP = 'Carotte-Verte-Demo-27'
AXE = open(ARGS.axe, encoding='utf-8').read()
TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
# Règle → critère du RGAA 4.1 (principaux ; correspondance indicative, à confirmer lors de l'audit manuel)
RGAA = {
    'color-contrast': '3.2', 'image-alt': '1.1', 'svg-img-alt': '1.1', 'role-img-alt': '1.1', 'input-image-alt': '1.1',
    'label': '11.1', 'select-name': '11.1', 'label-title-only': '11.1', 'form-field-multiple-labels': '11.1', 'autocomplete-valid': '11.13',
    'button-name': '11.9', 'link-name': '6.2', 'frame-title': '2.1', 'document-title': '8.5', 'html-has-lang': '8.3', 'html-lang-valid': '8.4',
    'valid-lang': '8.7', 'duplicate-id': '8.2', 'duplicate-id-aria': '8.2', 'duplicate-id-active': '8.2', 'list': '9.3', 'listitem': '9.3',
    'definition-list': '9.3', 'dlitem': '9.3', 'heading-order': '9.1', 'empty-heading': '9.1', 'page-has-heading-one': '9.1',
    'td-headers-attr': '5.7', 'th-has-data-cells': '5.7', 'table-duplicate-name': '5.2', 'scope-attr-valid': '5.7',
    'aria-allowed-attr': '7.1', 'aria-required-attr': '7.1', 'aria-required-children': '7.1', 'aria-required-parent': '7.1',
    'aria-roles': '7.1', 'aria-valid-attr': '7.1', 'aria-valid-attr-value': '7.1', 'aria-hidden-focus': '10.8', 'aria-command-name': '7.1',
    'aria-input-field-name': '11.1', 'aria-toggle-field-name': '11.1', 'aria-dialog-name': '7.1', 'nested-interactive': '7.1',
    'meta-viewport': '10.4', 'scrollable-region-focusable': '7.3', 'tabindex': '12.8', 'region': '12.6', 'landmark-one-main': '12.6',
    'bypass': '12.7', 'target-size': '—', 'link-in-text-block': '10.6', 'presentation-role-conflict': '7.1',
}

def connecter_demo(a):
    a.get_by_role('button', name='Mode démonstration (données fictives)').click()
    a.get_by_placeholder('Prénom NOM').fill('Cadre Démo (fictif)'); a.get_by_placeholder('ex. prenom.nom').fill('cadre')
    pw = a.locator('input[type=password]'); pw.nth(0).fill(MDP); pw.nth(1).fill(MDP)
    if a.get_by_label('Charger des données fictives de démonstration').count(): a.get_by_label('Charger des données fictives de démonstration').check()
    a.get_by_role('button', name='Initialiser le dossier').click()
    a.wait_for_selector('.code-secours', timeout=90000)
    a.get_by_text('J’ai noté le code de secours').click(); a.get_by_role('button', name='Continuer').click(); time.sleep(4)

def noms_modules(a):
    a.locator('.barre-modules .bouton-menu-modules').click(); time.sleep(0.6)
    # Libellé du module tiré de l'infobulle « Ouvrir « … » » (le texte du bouton porte aussi un compteur)
    noms = [t[len('Ouvrir « '):-2] for t in a.eval_on_selector_all('dialog[open] .menu-module-nom', 'l => l.map(b => b.title)') if t.startswith('Ouvrir « ')]
    a.keyboard.press('Escape'); time.sleep(0.4)
    return noms

def ouvrir_module(a, nom):
    b = a.locator('.barre-modules button.bouton-module:not(.bouton-menu-modules)', has_text=nom)
    if b.count(): b.first.click()
    else:
        a.locator('.barre-modules .bouton-menu-modules').click(); time.sleep(0.6)
        a.locator('dialog[open] .menu-module-nom', has_text=nom).first.click()
    time.sleep(1.3)

def analyser(a, ecran, releve):
    if not a.evaluate('typeof axe !== "undefined"'): a.add_script_tag(content=AXE)
    r = a.evaluate('async (tags) => { const r = await axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations", "incomplete"] }); '
                   'return { v: r.violations.map(x => ({ id: x.id, impact: x.impact, aide: x.help, url: x.helpUrl, n: x.nodes.length, cibles: x.nodes.slice(0, 3).map(n => n.target.join(" ")), details: x.nodes.slice(0, 8).map(n => n.target.join(" ") + " : " + ((n.any[0] || n.all[0] || n.none[0] || {}).message || "")), resume: (x.nodes[0] || {}).failureSummary || "" })), '
                   'i: r.incomplete.map(x => ({ id: x.id, n: x.nodes.length })) }; }', TAGS)
    releve.append({ 'ecran': ecran, 'violations': r['v'], 'incomplets': r['i'] })
    print(('  %-70s %3d règle(s) en défaut' % (ecran[:70], len(r['v']))), flush=True)
    for v in r['v']:
        print('      %s (%d) : %s' % (v['id'], v['n'], ' | '.join(v['details'])[:900]), flush=True)

with sync_playwright() as p:
    nav = p.chromium.launch(args=['--lang=fr', '--no-sandbox'])
    releve = []
    for theme in ['light', 'dark']:
        print('Thème ' + ('clair' if theme == 'light' else 'sombre'), flush=True)
        # bypass_csp : la politique de sécurité de Tessera interdit tout script ajouté, axe-core compris (relevé seulement)
        ctx = nav.new_context(viewport={'width': 1400, 'height': 1000}, locale='fr-FR', timezone_id='Europe/Paris', bypass_csp=True, color_scheme=theme)
        a = ctx.new_page()
        a.add_init_script("window.__toutDeplier = true; new MutationObserver(function () { if (window.__toutDeplier) document.querySelectorAll('.repliable.replie').forEach(function (x) { x.classList.remove('replie'); }); }).observe(document, { subtree: true, childList: true });")
        a.goto(ARGS.url)
        a.evaluate("SIC.ui.reponsesAutomatiques((m, g, v) => g === 'question' ? v : !m.startsWith('Imprimer toutes'))")
        a.evaluate("document.documentElement.dataset.theme = %s" % json.dumps(theme))
        t = ' [' + ('clair' if theme == 'light' else 'sombre') + ']'
        analyser(a, 'Écran de connexion' + t, releve)
        connecter_demo(a)
        if theme == 'dark':
            try: a.evaluate("document.documentElement.dataset.theme = 'dark'")
            except Exception: pass
        analyser(a, 'Aujourd’hui' + t, releve)
        # Barre par groupes (0.130.0) : activée dans la démonstration ; un écran par groupe, puis les modules un par un
        for g in range(a.locator('.barre-groupes button').count()):
            a.locator('.barre-groupes button').nth(g).click(); time.sleep(1.0)
            analyser(a, 'Groupe ' + a.locator('.barre-groupes button').nth(g).inner_text().strip().split('\n')[0] + t, releve)
        a.evaluate('SIC.ui.barreParGroupes.modale()'); time.sleep(0.6)
        analyser(a, 'Disposer la barre' + t, releve)
        a.keyboard.press('Escape'); time.sleep(0.4)
        # Plan de soins (0.133.0) : une prise, un horaire entier
        a.evaluate("SIC.ui.ouvrirFenetre('prescriptions', 'plan')"); time.sleep(1)
        a.locator('.rx-choix-patient').select_option('P01'); time.sleep(0.8)
        a.locator('.ps-attendues button').first.click(); time.sleep(0.6); a.locator('dialog[open] input[type=checkbox]').first.uncheck()
        analyser(a, 'Valider un horaire' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.locator('.ps-grille .ps-prise').first.click(); time.sleep(0.6)
        analyser(a, 'Une prise' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Pancarte (0.134.0) : saisie, historique, lignes affichées
        a.get_by_role('button', name='+ Mesure').click(); time.sleep(0.6); a.locator('dialog[open] [data-mesure=temp]').fill('37'); a.locator('dialog[open] [data-mesure=dou]').fill('3')
        analyser(a, 'Mesure' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.locator('.pa-titre').first.click(); time.sleep(0.6); analyser(a, 'Historique d’une mesure' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.get_by_role('button', name='Lignes affichées…').click(); time.sleep(0.5); analyser(a, 'Lignes de la pancarte' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Chambres, admission, mouvements (0.137.0)
        a.evaluate("SIC.ui.ouvrirFenetre('patients', 'plan')"); time.sleep(1); analyser(a, 'Chambres' + t, releve)
        a.locator('.ch-plan .ch-patient').first.click(); time.sleep(0.6); analyser(a, 'Chambres, patient choisi' + t, releve); a.get_by_role('button', name='Ne plus choisir').click(); time.sleep(0.4)
        a.get_by_role('button', name='+ Admission').click(); time.sleep(0.7); analyser(a, 'Admission' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.evaluate("SIC.ui.ouvrirFenetre('patients', 'mouvements')"); time.sleep(0.8); analyser(a, 'Mouvements' + t, releve)
        # Liste des patients, sortis, mesures du patient (0.138.0)
        a.evaluate("SIC.ui.ouvrirFenetre('patients', 'fiches')"); time.sleep(1); analyser(a, 'Liste des patients' + t, releve)
        a.get_by_role('button', name='Colonnes…').click(); time.sleep(0.5); analyser(a, 'Colonnes de la liste' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.get_by_role('button', name='Patients sortis…').click(); time.sleep(0.5); analyser(a, 'Patients sortis' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.locator('.liste-patients tbody tr', has_text='ALPHA').first.get_by_role('button', name='Fiche').click(); time.sleep(0.7)
        a.locator('dialog[open] .onglet-local', has_text='Isolement et contention').click(); time.sleep(0.5); analyser(a, 'Fiche, isolement et contention' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Transmissions ciblées (0.136.0) : patient, formulaire, rectificatif, relève
        a.evaluate("SIC.ui.ouvrirFenetre('transmissions', 'patient')"); time.sleep(1); a.locator('.rx-choix-patient').select_option('P01'); time.sleep(0.8); analyser(a, 'Transmissions du patient' + t, releve)
        a.get_by_role('button', name='Nouvelle transmission', exact=True).click(); time.sleep(0.6); a.locator('dialog[open] summary').click(); a.locator('dialog[open]').get_by_role('button', name='+ Ajouter une action').click(); a.locator('dialog[open]').get_by_label('Action 1', exact=True).select_option(label='Température'); analyser(a, 'Nouvelle transmission' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.get_by_role('button', name=re.compile('^Voir l’événement')).first.click(); time.sleep(0.8); a.get_by_role('button', name='Transmission de groupe…').click(); time.sleep(0.6); analyser(a, 'Transmission de groupe' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4); a.keyboard.press('Escape'); time.sleep(0.4)
        a.get_by_role('button', name=re.compile('^Rectifier')).first.click(); time.sleep(0.6); analyser(a, 'Rectifier une transmission' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        for o, l in (('service', 'Transmissions du service'), ('releve', 'Synthèse de relève')):
            a.evaluate("SIC.ui.ouvrirFenetre('transmissions', '" + o + "')"); time.sleep(0.8); analyser(a, l + t, releve)
        # Observations médicales et bons somatiques (0.139.0)
        for o, l in (('patient', 'Observations du patient'), ('somatique', 'Suivi somatique'), ('bons', 'Bons somatiques du service')):
            a.evaluate("SIC.ui.ouvrirFenetre('observations', '" + o + "')"); time.sleep(0.9); analyser(a, l + t, releve)
        a.evaluate("SIC.ui.ouvrirFenetre('observations', 'somatique')"); time.sleep(0.8); a.get_by_role('button', name='Émettre un bon somatique').click(); time.sleep(0.6)
        a.locator('dialog[open]').get_by_role('button', name=re.compile('^Urgent')).click(); analyser(a, 'Bon somatique' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Suivi social (0.140.0)
        for o, l in (('service', 'Démarches sociales du service'), ('patient', 'Suivi social du patient')):
            a.evaluate("SIC.ui.ouvrirFenetre('social', '" + o + "')"); time.sleep(0.9); analyser(a, l + t, releve)
        a.get_by_role('button', name='Nouvelle démarche').click(); time.sleep(0.6); analyser(a, 'Nouvelle démarche sociale' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Information médicale (0.160.0)
        for o, l in (('sequences', 'Séquences du service'), ('patient', 'Séquences du patient'), ('actes', 'Actes ambulatoires'), ('venues', 'Temps partiel'), ('dependance', 'Dépendance')):
            a.evaluate("SIC.ui.ouvrirFenetre('recueil', '" + o + "')"); time.sleep(0.9); analyser(a, l + t, releve)
        a.evaluate("SIC.ui.ouvrirFenetre('recueil', 'actes')"); time.sleep(0.9); a.get_by_role('button', name='+ Acte').click(); time.sleep(0.6); analyser(a, 'Saisie d’un acte ambulatoire' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.evaluate("SIC.ui.ouvrirFenetre('recueil', 'venues')"); time.sleep(0.9)
        for bouton, nom in (('Venues du jour', 'Venues du jour'), ('+ Prise en charge', 'Prise en charge à temps partiel')): a.get_by_role('button', name=bouton).click(); time.sleep(0.6); analyser(a, nom + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.evaluate("SIC.ui.ouvrirFenetre('recueil', 'dependance')"); time.sleep(0.9)
        a.get_by_role('button', name=re.compile('^(Coter|Réévaluer)')).first.click(); time.sleep(0.6); analyser(a, 'Cotation de la dépendance' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        # Documents légaux de psychiatrie (0.164.0)
        for o, l in (('echeances', 'Échéances légales'), ('envois', 'Envois des documents légaux'), ('patient', 'Parcours légal du patient')):
            a.evaluate("SIC.ui.ouvrirFenetre('legaux', '" + o + "')"); time.sleep(0.9); analyser(a, l + t, releve)
        a.locator('.rx-choix-patient').select_option('P05'); time.sleep(0.8); a.locator('[data-document="avis:adm"] button').first.click(); time.sleep(0.8); analyser(a, 'Document légal' + t, releve)
        a.get_by_role('button', name='Noter une signature sur papier').click(); time.sleep(0.6); analyser(a, 'Signature sur papier' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        a.get_by_role('button', name='‹ Retour').click(); time.sleep(0.5)
        a.evaluate("SIC.ui.ouvrirFenetre('admin'); SIC.ui.App.onglet = 'admin-legaux'; SIC.ui.App.sousOngletAdmin = 'legaux-reglages'; SIC.ui.rendreContenu()"); time.sleep(1.2); analyser(a, 'Réglages des documents légaux' + t, releve)
        a.evaluate("SIC.ui.ouvrirFenetre('prescriptions', 'plan')"); time.sleep(1); a.locator('.rx-choix-patient').select_option('P01'); time.sleep(0.8)
        # Secours du DPI (0.135.0) : aperçu du plan imprimé, activation, incident, reprise
        a.get_by_role('button', name='Imprimer sur 24 h').click(); time.sleep(0.8); analyser(a, 'Plan imprimé' + t, releve); a.keyboard.press('Escape'); time.sleep(0.4)
        if a.locator('.se-bandeau').count() == 0:
            a.evaluate('() => { SIC.ui.secours.modale(); }'); time.sleep(0.6); analyser(a, 'Activer le mode secours' + t, releve)
            d = a.locator('dialog[open]'); d.locator('select').first.select_option('U1'); d.locator('select').nth(1).select_option('Panne du DPI')
            d.locator('input[type=date]').first.fill((datetime.date.today() - datetime.timedelta(days=1)).isoformat())
            d.locator('input[type=checkbox]').last.check(); d.get_by_role('button', name='Activer le mode secours').click(); time.sleep(2.5); analyser(a, 'Incident en cours' + t, releve)
            a.get_by_role('button', name='Arrêter le mode secours…').click(); time.sleep(0.5); d.locator('input[type=checkbox]').last.check(); d.get_by_role('button', name='Arrêter le mode secours').click(); time.sleep(2)
        a.evaluate("SIC.ui.ouvrirFenetre('secours', 'reprise')"); time.sleep(0.8); analyser(a, 'Reprise dans le DPI' + t, releve)
        # Prescriptions (0.132.0) : fenêtre de prescription, un soin choisi
        a.evaluate("SIC.ui.ouvrirFenetre('prescriptions', 'ordonnance')"); time.sleep(1)
        a.get_by_role('button', name='Nouvelle prescription').click(); time.sleep(0.6)
        analyser(a, 'Nouvelle prescription' + t, releve)
        a.locator('dialog[open]').get_by_role('button', name='Soins et surveillances').click(); a.locator('dialog[open] .rx-resultats button').first.click(); time.sleep(0.5)
        analyser(a, 'Nouvelle prescription › Soin' + t, releve)
        a.keyboard.press('Escape'); time.sleep(0.4)
        a.evaluate("(async () => { await SIC.ui.App.session.enregistrerPreference('groupesBarre', { mode: 'modules' }); SIC.ui.rendreContenu(); })()"); time.sleep(1)
        for nom in noms_modules(a):
            try:
                ouvrir_module(a, nom)
                n = a.locator('nav.onglets button').count()
                if not n: analyser(a, nom + t, releve)
                for i in range(n):
                    b = a.locator('nav.onglets button').nth(i)
                    lib = b.inner_text().strip().split('\n')[0]
                    b.click(); time.sleep(1.0)
                    analyser(a, nom + ' › ' + lib + t, releve)
            except Exception as e:
                print('  (fenêtre « %s » non analysée : %s)' % (nom, str(e).split('\n')[0][:120]), flush=True)
                for _ in range(2): a.keyboard.press('Escape'); time.sleep(0.3)
        ctx.close()
    nav.close()

# --- Synthèse : par règle, écrans concernés et nombre d'éléments
regles = {}
for e in releve:
    for v in e['violations']:
        r = regles.setdefault(v['id'], { 'impact': v['impact'], 'aide': v['aide'], 'url': v['url'], 'ecrans': [], 'n': 0, 'exemples': [], 'resume': v['resume'] })
        r['ecrans'].append(e['ecran']); r['n'] += v['n']
        for c in v['cibles']:
            if len(r['exemples']) < 5 and c not in r['exemples']: r['exemples'].append(c)
ORDRE = { 'critical': 0, 'serious': 1, 'moderate': 2, 'minor': 3 }
IMPACT = { 'critical': 'critique', 'serious': 'grave', 'moderate': 'modéré', 'minor': 'mineur' }
lignes = ['# Relevé automatique d’accessibilité', '',
          '*%s — %d écrans analysés (thèmes clair et sombre), axe-core, critères WCAG 2.1 A et AA (base du RGAA 4.1). Données fictives.*' % (datetime.date.today().isoformat(), len(releve)), '',
          '| Règle | Critère RGAA | Gravité | Écrans | Éléments | Description |', '| --- | --- | --- | --- | --- | --- |']
for k in sorted(regles, key=lambda k: (ORDRE.get(regles[k]['impact'], 9), -len(regles[k]['ecrans']))):
    r = regles[k]
    lignes.append('| `%s` | %s | %s | %d | %d | %s |' % (k, RGAA.get(k, '?'), IMPACT.get(r['impact'], r['impact'] or '?'), len(set(r['ecrans'])), r['n'], r['aide'].replace('|', '/')))
lignes += ['', '## Détail', '']
for k in sorted(regles, key=lambda k: (ORDRE.get(regles[k]['impact'], 9), -len(regles[k]['ecrans']))):
    r = regles[k]
    lignes += ['### `%s` (%s)' % (k, IMPACT.get(r['impact'], '?')), '', '- Écrans : ' + ', '.join(sorted(set(r['ecrans']))[:12]) + (' …' if len(set(r['ecrans'])) > 12 else ''),
               '- Exemples : ' + ', '.join('`%s`' % c for c in r['exemples']), '- Correction proposée par axe : ' + r['resume'].replace('\n', ' ')[:400], '']
open(ARGS.rapport, 'w', encoding='utf-8').write('\n'.join(lignes) + '\n')
if ARGS.json: open(ARGS.json, 'w', encoding='utf-8').write(json.dumps(releve, ensure_ascii=False, indent=1))
print('\n'.join(lignes))
