#!/bin/sh
# SPDX-License-Identifier: EUPL-1.2
# Reproduit le fichier tiers app/vendor/noble-ml-kem-1024.js (lot PQ-4, docs/cryptographie.md § 5).
#
# Seule exception au principe « aucune bibliothèque externe » : ML-KEM-1024 (FIPS 203) n'est pas encore proposé
# par l'interface de chiffrement des navigateurs. Conditions : version figée, fichier unique copié dans le dépôt,
# empreinte vérifiée par les tests (tests/bibliotheque-pq.test.js), toujours employé en hybride avec ECDH.
#
# Ce script ne sert qu'à vérifier ou à changer volontairement de version (relire alors le changement de la
# bibliothèque, mettre à jour VERSION, l'empreinte attendue ci-dessous et celle du test). Il télécharge la
# bibliothèque depuis le registre npm dans un dossier temporaire, hors du dépôt, sans lancer ses scripts.
set -eu
VERSION=0.7.1
ESBUILD=0.25.0
ATTENDU=c83cf18015120193c68a29f58de7d4d987176dd78bf23e2f5c02ab0dab13a0a694a4f9e631a7e4814e13e67960bd7d43
DEPOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
cd "$TMP"
npm init -y >/dev/null
npm install --ignore-scripts --save-exact "@noble/post-quantum@$VERSION" "esbuild@$ESBUILD" >/dev/null
printf "export { ml_kem1024 } from '@noble/post-quantum/ml-kem.js';\n" > entree.mjs
npx esbuild entree.mjs --bundle --format=iife --global-name=noblePQ --target=es2020 --legal-comments=inline --charset=utf8 \
  --banner:js="// Fichier tiers, ne pas modifier : @noble/post-quantum $VERSION (ML-KEM-1024 seul, licence MIT), produit par scripts/bibliotheque-pq.sh — lot PQ-4, docs/cryptographie.md § 5." \
  --footer:js="if (typeof module === 'object' && module.exports) module.exports = noblePQ; else self.noblePQ = noblePQ;" \
  --outfile=noble-ml-kem-1024.js >/dev/null 2>&1
OBTENU=$(sha384sum noble-ml-kem-1024.js | cut -d' ' -f1)
if [ "$OBTENU" != "$ATTENDU" ]; then
  echo "Empreinte différente de celle attendue : $OBTENU" >&2
  exit 1
fi
if cmp -s noble-ml-kem-1024.js "$DEPOT/app/vendor/noble-ml-kem-1024.js"; then
  echo "Fichier du dépôt identique à celui reproduit (SHA-384 $OBTENU)."
else
  cp noble-ml-kem-1024.js "$DEPOT/app/vendor/noble-ml-kem-1024.js"
  cp node_modules/@noble/post-quantum/LICENSE "$DEPOT/app/vendor/LICENSE-noble-post-quantum.txt"
  echo "Fichier du dépôt remplacé (SHA-384 $OBTENU)."
fi
