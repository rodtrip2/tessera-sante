# SPDX-License-Identifier: EUPL-1.2
"""Parcours des écrans, partie 11 : options pour les développeurs, batterie d'essais complète de Tessera, rapport.
Lancée par tests/ecrans/parcours.py (données fictives uniquement) ; repart d'une démonstration neuve."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from commun import *

with parcours() as (a, ctx, nav):
    a.evaluate("() => { const A = SIC.ui.App; A.sousOngletAdmin = 'developpeurs'; SIC.ui.ouvrirFenetre('admin', 'admin'); }"); time.sleep(1.5)
    verifier(a.locator('[data-essais]').count() == 1 and a.locator('[data-essais-donnees]').is_disabled(), 'essais : page des développeurs, dossier des données non proposé en démonstration')
    a.evaluate('SIC.ui.App.session.synchroniser()'); a.evaluate('() => { window.__ids = new Set(SIC.ui.App.session.evts.map(e => e.id)); }')
    a.locator('[data-essais-lancer]').click(); time.sleep(1)
    verifier(a.locator('.essais-voile progress').count() == 1, 'essais : avancement affiché')
    for _ in range(260):
        if a.locator('.essais-voile').count() == 0: break
        time.sleep(1)
    verifier(a.locator('.essais-voile').count() == 0 and a.locator('[data-essais-resultats]').count() == 1, 'essais : terminés, résultats affichés')
    l = a.evaluate('SIC.ui.essais.dernier().res')
    print('\n'.join('  ' + x['etat'] + ' ' + x['code'] + ' ' + x['titre'] + ' | ' + x['detail'][:600].replace('\n', ' / ') for x in l), flush=True)
    # Refus provoqués par l'essai A07 (connexion sortante, code ajouté) : attendus, les autres erreurs comptent
    erreurs[:] = [e for e in erreurs if 'version.js?essai=1' not in e and "'TrustedScript' assignment" not in e]
    ko = [x['code'] for x in l if x['etat'] == 'echec']
    verifier(not ko, 'essais : aucun échec sur ce navigateur (' + ', '.join(ko) + ')')
    faits = {x['code'] for x in l if x['etat'] in ('ok', 'attention', 'info')}
    verifier({'A05', 'A07', 'B02', 'B04', 'C07', 'D06', 'F12', 'F17', 'G01', 'G04', 'H03', 'I01', 'J04'} <= faits, 'essais : navigateur, socle, stockage, parcours, modules, exports, écrans et données en service essayés')
    ajoutees = a.evaluate("SIC.ui.App.session.evts.filter(e => !window.__ids.has(e.id)).map(e => e.type + ' ' + (e.data.action || e.data.cle || '') + ' ' + e.at)")
    verifier(not ajoutees, 'essais : aucune saisie ajoutée aux données en service (' + ', '.join(ajoutees) + ')')
    verifier(a.evaluate("(async () => { const r = await navigator.storage.getDirectory(); let n = 0; for await (const x of r.keys()) if (x.startsWith('essai-')) n++; return n; })()") == 0, 'essais : dossiers provisoires effacés')
    verifier(a.evaluate('SIC.ui.App.sousOngletAdmin') == 'developpeurs' and a.locator('[data-essais]').count() == 1, 'essais : retour à l’écran de départ')
    capture(a, 'essais-resultats')
    with a.expect_download() as d: a.get_by_role('button', name='Enregistrer le rapport').click()
    t = open(d.value.path(), encoding='utf-8-sig').read()
    noms = [x for x in a.evaluate("SIC.ui.App.session.comptes.map(c => c.nom)") if len(x) > 6]
    verifier(t.startswith('Tessera Santé : rapport') and d.value.suggested_filename.endswith('.txt') and not any(x in t for x in noms) and 'localhost' not in t, 'essais : rapport enregistré, sans nom d’agent ni adresse')
    # Avant la connexion : mêmes essais, sans les écrans ni les données en service
    a.evaluate('SIC.ui.verrouiller()'); time.sleep(1.5)
    a.get_by_role('button', name='Essais de l’outil sur ce poste').click(); time.sleep(1); dp = a.locator('dialog[open]')
    verifier(dp.locator('fieldset input').count() == 7, 'essais avant la connexion : sept groupes proposés')
    for i in range(7):
        if 'Chiffrement' not in dp.locator('fieldset label').nth(i).inner_text(): dp.locator('fieldset input').nth(i).uncheck()
    dp.locator('[data-essais-lancer]').click(); a.locator('dialog[open] [data-essais-resultats]').wait_for(timeout=60000)
    verifier('0 échec' in dp.locator('[data-essais-resultats]').inner_text(), 'essais avant la connexion : chiffrement essayé'); capture(a, 'essais-avant-connexion')

    print('Analyse de la sauvegarde du DPI (0.159.0) : page autonome, sauvegarde fictive')
    b = ctx.new_page(); b.on('pageerror', lambda e: erreurs.append('analyse : ' + str(e))); b.on('console', lambda m: erreurs.append('analyse : ' + m.text) if m.type == 'error' else None)
    b.goto(ARGS.url + 'analyse-dpi.html'); b.get_by_role('button', name='Essayer avec une sauvegarde fictive').click()
    r = b.locator('[data-rapport]'); r.wait_for(timeout=30000); t = r.input_value()
    verifier('SORTE 1 : PDF' in t and 'prescripteur' in t and 'HL7 version 2' in t, 'analyse : rapport préparé, formats reconnus')
    verifier(b.evaluate("() => { const t = document.querySelector('[data-rapport]').value.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); return SIC.analyseDpi.exemples.NOMS.filter(n => t.includes(n)).join(); }") == '', 'analyse : aucun nom, produit ni numéro dans le rapport')
    b.locator('[data-intitules] label', has_text='Référent Quintefeuille').locator('input').check(); verifier('Référent Quintefeuille' in r.input_value(), 'analyse : intitulé lisible seulement une fois coché')
    b.locator('[data-intitules] label', has_text='Référent Quintefeuille').locator('input').uncheck(); verifier('Quintefeuille' not in r.input_value(), 'analyse : intitulé décoché, de nouveau masqué')
    with b.expect_download() as d: b.get_by_role('button', name='Enregistrer le rapport').click()
    verifier(d.value.suggested_filename == 'analyse-sauvegarde-dpi.txt', 'analyse : rapport enregistré'); capture(b, 'analyse-sauvegarde-dpi')
    b.close()
