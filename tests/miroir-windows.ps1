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

Remove-Item -LiteralPath $essai -Recurse -Force
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' vérification(s) en échec'); exit 1 }
Write-Host 'Copie limitée à des services : toutes les vérifications sont passées.'
exit 0
