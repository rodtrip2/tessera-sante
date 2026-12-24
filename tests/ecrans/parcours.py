# SPDX-License-Identifier: EUPL-1.2
"""
Parcours des écrans dans un vrai navigateur (mode démonstration, données fictives uniquement).

À lancer après chaque modification d'écran, en plus de `npm test` :
    python3 -m http.server 8765        (à la racine du dépôt, dans un autre terminal)
    python3 tests/ecrans/parcours.py   (Playwright pour Python et Chromium installés)
Le parcours est découpé en parties (tests/ecrans/parties/), chacune dans son navigateur et sa propre démonstration :
sur GitHub elles tournent toutes en même temps (.github/workflows/ecrans.yml), sur un poste deux à la fois.
Le script s'arrête avec un code d'erreur si une vérification échoue ou si le navigateur signale une erreur.
Options : --partie N (une seule partie), --ensemble N (parties lancées en même temps), --captures DOSSIER (garde une
capture des écrans vérifiés), --url ADRESSE.
"""
import argparse, glob, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

ICI = os.path.dirname(os.path.abspath(__file__))
p_args = argparse.ArgumentParser()
p_args.add_argument('--partie', type=int, default=0)
p_args.add_argument('--ensemble', type=int, default=2)
p_args.add_argument('--url', default='http://localhost:8765/app/')
p_args.add_argument('--captures', default='')
ARGS = p_args.parse_args()

parties = sorted(glob.glob(os.path.join(ICI, 'parties', '[0-9][0-9]_*.py')))
if ARGS.partie: parties = [f for f in parties if int(os.path.basename(f)[:2]) == ARGS.partie]
if not parties: sys.exit('Aucune partie à lancer.')
if ARGS.captures: os.makedirs(ARGS.captures, exist_ok=True)

def commande(f): return [sys.executable, '-u', f, '--url', ARGS.url, '--captures', ARGS.captures]

if len(parties) == 1: sys.exit(subprocess.run(commande(parties[0])).returncode)

def lancer(f):
    r = subprocess.run(commande(f), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8')
    print('\n=== ' + os.path.basename(f) + ' ===\n' + r.stdout, flush=True)
    return r.returncode

with ThreadPoolExecutor(max(1, ARGS.ensemble)) as pool: codes = list(pool.map(lancer, parties))
rates = [os.path.basename(f) for f, c in zip(parties, codes) if c]
print('\nParcours ' + ('en échec : ' + ', '.join(rates) if rates else 'réussi') + '.')
sys.exit(1 if rates else 0)
