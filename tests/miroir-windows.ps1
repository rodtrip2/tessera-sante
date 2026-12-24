# SPDX-License-Identifier: EUPL-1.2
# Essai réel de la copie robocopy limitée à des services (kit/outils/miroir-robocopy.ps1, 0.148.0) dans un dossier
# temporaire. Données fictives. Lancé par le flux tests.yml sous Windows PowerShell 5.1.
$ErrorActionPreference = 'Stop'
$script:echecs = 0
function Verifier([bool]$ok, [string]$texte) { if ($ok) { Write-Host ('OK     ' + $texte) } else { Write-Host ('ÉCHEC  ' + $texte); $script:echecs++ } }
$utf8 = New-Object System.Text.UTF8Encoding $false
$essai = Join-Path ([System.IO.Path]::GetTempPath()) ('tessera-miroir-' + [guid]::NewGuid().ToString('N'))
$principal = Join-Path $essai 'Données (fictif)'; $copie = Join-Path $essai 'copie'
New-Item -ItemType Directory -Path $principal, $copie | Out-Null
function Ecrire([string]$racine, [string]$chemin, [string]$texte) {
  $f = Join-Path $racine $chemin; New-Item -ItemType Directory -Path (Split-Path -Parent $f) -Force | Out-Null
  [System.IO.File]::WriteAllText($f, $texte, $utf8)
}
function Present([string]$chemin) { return Test-Path -LiteralPath (Join-Path $copie $chemin) }
$outil = Join-Path (Split-Path -Parent $PSScriptRoot) 'kit\outils\miroir-robocopy.ps1'
function Copier() {
  $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $outil -Principal $principal -Secours $copie -Type local -Journal (Join-Path $essai 'journal.log') | Out-String
  $c = $LASTEXITCODE; Write-Host $s; $script:sortie = $s; return $c
}
function Nom([string]$n) { return '20261224T1000000000000_u1234abcd_' + $n + '.enc' }
$jour = 'modules\patients\evenements\2026\12\24\'; $j = 'modules/patients/evenements/2026/12/24/'
$id = 'robocopy-local-' + $env:COMPUTERNAME; $liste = 'tri-copies\' + $id + '.txt'
Ecrire $principal 'coffre.json' '{"format":"SIC-coffre","creeLe":"2026-12-24T01:00:00.000Z"}'
foreach ($n in 'aaaa', 'bbbb', 'cccc') { Ecrire $principal ($jour + (Nom $n)) ('saisie ' + $n) }
Ecrire $principal ('modules\agenda\evenements\2026\12\24\' + (Nom 'dddd')) 'agenda'
Ecrire $principal 'modules\patients\reperes\u1.json' 'repere'

Verifier ((Copier) -eq 0 -and (Present ($jour + (Nom 'bbbb'))) -and -not (Present 'copie-partielle.json')) 'sans liste : copie complète'
Ecrire $copie 'modules\patients\instantanes\2026-12.enc' 'relevé'
Ecrire $copie ($jour + (Nom 'cccc')) 'contenu différent'
Ecrire $copie ($jour + (Nom 'hors')) 'saisie faite hors réseau'
Ecrire $principal $liste ("tessera-tri 1 2026-12-24T10:00:00.000Z services=U1,U3`n" + $j + (Nom 'bbbb') + "`n" + $j + (Nom 'cccc') + "`nfin 2`n")
Ecrire $principal ($jour + (Nom 'eeee')) 'saisie nouvelle'
Verifier ((Copier) -eq 0) 'liste : passage réussi'
Verifier (-not (Present ($jour + (Nom 'bbbb'))) -and (Test-Path -LiteralPath (Join-Path $principal ($jour + (Nom 'bbbb'))))) 'autre service : retiré de la copie, gardé dans le dossier principal'
Verifier (Present ($jour + (Nom 'cccc'))) 'fichier différent : laissé dans la copie'
Verifier ((Present ($jour + (Nom 'hors'))) -and (Present ($jour + (Nom 'aaaa'))) -and (Present ($jour + (Nom 'eeee')))) 'saisie hors réseau, saisie du service et saisie non classée : dans la copie'
Verifier (-not (Present 'modules\patients\instantanes') -and -not (Present 'tri-copies') -and (Present 'modules\patients\reperes\u1.json')) 'relevé mensuel retiré, liste non copiée, repères copiés'
$p = [System.IO.File]::ReadAllText((Join-Path $copie 'copie-partielle.json'), $utf8) | ConvertFrom-Json
Verifier ($p.v -eq 1 -and @($p.absents).Count -eq 2 -and $p.absents[0] -eq ($j + (Nom 'bbbb'))) 'saisies laissées de côté inscrites dans la copie'
$e = [System.IO.File]::ReadAllText((Join-Path $copie 'miroir-etat.json'), $utf8) | ConvertFrom-Json
Verifier ((@($e.services) -join ',') -eq 'U1,U3') 'services inscrits dans la copie'
$e = [System.IO.File]::ReadAllText((Join-Path $principal 'miroir-etat.json'), $utf8) | ConvertFrom-Json
Verifier ($e.miroirs.$id.absents -eq 2) 'nombre de saisies laissées de côté inscrit dans le dossier principal'

Ecrire $principal $liste ("tessera-tri 1 2026-12-24T11:00:00.000Z services=U1`n" + $j + (Nom 'aaaa') + "`n")
Verifier ((Copier) -eq 0 -and $script:sortie -match 'illisible' -and (Present ($jour + (Nom 'aaaa'))) -and -not (Present ($jour + (Nom 'bbbb')))) 'liste coupée : tri précédent gardé'
Ecrire $principal $liste ("tessera-tri 1 2026-12-24T11:00:00.000Z services=U1`n..\..\coffre.json`nfin 1`n")
Verifier ((Copier) -eq 0 -and $script:sortie -match 'illisible' -and (Present 'coffre.json')) 'liste modifiée : refusée'
Remove-Item -LiteralPath (Join-Path $principal $liste)
Verifier ((Copier) -eq 0 -and (Present ($jour + (Nom 'bbbb'))) -and -not (Present 'copie-partielle.json')) 'choix retiré : copie de nouveau complète'

# Saisies existantes changées (0.149.0) : jamais recopiées ; copie suspendue au-delà du seuil
$principal = Join-Path $essai 'P2'; $copie = Join-Path $essai 'C2'; New-Item -ItemType Directory -Path $principal, $copie | Out-Null
function Lire([string]$racine, [string]$chemin) { return [System.IO.File]::ReadAllText((Join-Path $racine $chemin), $utf8) }
function Copier-Serveur([string[]]$plus) {
  $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $outil -Principal $principal -Secours $copie -Journal (Join-Path $essai 'journal2.log') -Seuil 3 @plus | Out-String
  $c = $LASTEXITCODE; Write-Host $s; $script:sortie = $s; return $c
}
function Etat() { $e = (Lire $principal 'miroir-etat.json') | ConvertFrom-Json; return $e.miroirs.('robocopy-' + $env:COMPUTERNAME) }
Ecrire $principal 'coffre.json' '{"format":"SIC-coffre","creeLe":"2026-12-24T01:00:00.000Z","rev":1}'
foreach ($i in 1..6) { Ecrire $principal ($jour + (Nom ('s' + $i))) ('bonne saisie ' + $i) }
Ecrire $principal ('modules\messagerie\pieces\PJ1.enc') 'bonne pièce'
Ecrire $principal 'socle\evenements\2026\12\24\a.enc' 'socle'
Verifier ((Copier-Serveur @()) -eq 0 -and -not (Etat).changees) 'secours : première copie, aucune saisie changée'
$premiere = [string](Etat).derniere
Ecrire $principal ($jour + (Nom 's1')) 'abîmée 1'
Ecrire $principal 'modules\messagerie\pieces\PJ1.enc' 'pièce abîmée'
Ecrire $principal ($jour + (Nom 'neuf')) 'nouvelle'
Ecrire $principal 'coffre.json' '{"format":"SIC-coffre","creeLe":"2026-12-24T01:00:00.000Z","rev":2}'
# Même taille : robocopy (/FFT) ne voit le changement qu'au-delà de 2 s d'écart ; date d'une modification faite une minute après
$dateCoffre = [datetime]::UtcNow.AddMinutes(1); (Get-Item -LiteralPath (Join-Path $principal 'coffre.json')).LastWriteTimeUtc = $dateCoffre
(Get-Item -LiteralPath (Join-Path $principal ($jour + (Nom 's2')))).LastWriteTimeUtc = [datetime]'2026-12-25T10:00:00Z'
Verifier ((Copier-Serveur @()) -eq 0) 'deux fichiers changés : sous le seuil, copie faite'
Verifier ((Lire $copie ($jour + (Nom 's1'))) -eq 'bonne saisie 1' -and (Lire $copie 'modules\messagerie\pieces\PJ1.enc') -eq 'bonne pièce') 'saisie et pièce changées : bonne version gardée dans le secours'
Verifier (Present ($jour + (Nom 'neuf'))) 'saisie nouvelle : copiée'
Verifier ((Lire $copie 'coffre.json') -match '"rev":2') 'coffre modifié : copié'
Verifier ((Etat).changees -eq 2 -and -not (Etat).suspendue -and @([System.IO.File]::ReadAllLines((Join-Path $copie 'saisies-changees.txt'))).Count -eq 2) 'fichiers changés listés et signalés à Tessera, même contenu à une autre date ignoré'
foreach ($i in 2..4) { Ecrire $principal ($jour + (Nom ('s' + $i))) ('chiffrée par un tiers ' + $i) }
Ecrire $principal ($jour + (Nom 'dix')) 'pendant la suspension'
Verifier ((Copier-Serveur @()) -eq 3 -and $script:sortie -match 'SUSPENDUE') 'cinq fichiers changés : copie suspendue'
Verifier (-not (Present ($jour + (Nom 'dix'))) -and (Lire $copie ($jour + (Nom 's3'))) -eq 'bonne saisie 3') 'suspendue : secours inchangé'
Verifier ((Etat).suspendue -and (Etat).changees -eq 5 -and (Etat).derniere) 'suspension inscrite pour Tessera, date de la dernière copie gardée'
foreach ($i in 1..4) { Ecrire $principal ($jour + (Nom ('s' + $i))) ('bonne saisie ' + $i) }
Ecrire $principal 'modules\messagerie\pieces\PJ1.enc' 'bonne pièce'
Verifier ((Copier-Serveur @()) -eq 0 -and (Present ($jour + (Nom 'dix'))) -and -not (Etat).changees -and -not (Present 'saisies-changees.txt')) 'saisies restaurées : la copie reprend seule'
foreach ($i in 1..5) { Ecrire $principal ($jour + (Nom ('s' + $i))) ('changée et vérifiée ' + $i) }
Verifier ((Copier-Serveur @()) -eq 3 -and (Copier-Serveur @('-Accepter')) -eq 0 -and (Copier-Serveur @()) -eq 0) 'vérification faite à la main : la copie reprend'
Verifier ((Lire $copie ($jour + (Nom 's5'))) -eq 'bonne saisie 5') 'après vérification : bonnes versions toujours gardées'
Ecrire $principal ($jour + (Nom 's1')) 'changée une seconde fois'
Verifier ((Copier-Serveur @()) -eq 0 -and (Etat).changees -eq 1) 'nouveau changement après vérification : de nouveau signalé'
Ecrire $copie ($jour + (Nom 's6')) ''
Verifier ((Copier-Serveur @()) -eq 0 -and (Lire $copie ($jour + (Nom 's6'))) -eq 'bonne saisie 6') 'copie interrompue (fichier vide dans le secours) : refaite'

Remove-Item -LiteralPath $essai -Recurse -Force
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' vérification(s) en échec'); exit 1 }
Write-Host 'Copie robocopy (services, saisies changées) : toutes les vérifications sont passées.'
exit 0
