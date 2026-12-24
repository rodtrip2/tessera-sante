# SPDX-License-Identifier: EUPL-1.2
# Essai réel du rapport d'un poste (kit/outils/tester-poste.ps1) sous Windows PowerShell 5.1 (GitHub, tâche « outils-windows »).
# Dossiers temporaires et données fictives seulement.
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { Write-Host 'À lancer seulement sur une machine d''essai GitHub.'; exit 2 }
$depot = Split-Path -Parent $PSScriptRoot; $UTF8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:SystemDrive ('rapport-poste-' + [guid]::NewGuid().ToString('N').Substring(0, 8)); $script:echecs = 0
function Verifier([bool]$ok, [string]$texte) { if ($ok) { Write-Host ('OK     ' + $texte) } else { Write-Host ('ÉCHEC  ' + $texte); $script:echecs++ } }
$reseau = Join-Path $base 'serveur a\Tessera'; $rapports = Join-Path $base 'rapports'; $dpi = Join-Path $base 'dpi'
New-Item -ItemType Directory -Path $reseau, $rapports, (Join-Path $dpi 'Unite 1') -Force | Out-Null
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $depot 'kit\outils\mettre-a-jour-outil.ps1') -Destination (Join-Path $reseau 'app') -Source $depot -Installer -SansConfirmation | Out-Null
Verifier ((Test-Path (Join-Path $reseau 'tester-poste.ps1')) -and (Test-Path (Join-Path $reseau 'tester-ce-poste.cmd'))) 'script et double-clic ajoutés au dossier réseau'
$data = Join-Path $reseau 'data'; New-Item -ItemType Directory -Path $data -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $data 'coffre.json'), "{`n `"format`": `"SIC-coffre`",`n `"creeLe`": `"2026-12-24T01:00:00.000Z`",`n `"rev`": 5`n}", $UTF8)
'fictif' | Set-Content (Join-Path $dpi 'Unite 1\MARTINFICTIF_Paul_19800102.pdf'); 'fictif' | Set-Content (Join-Path $dpi 'Unite 1\DURANDFICTIF_Anne_19750304.pdf')
function Empreintes { return (@(Get-ChildItem -LiteralPath $reseau, $dpi -Recurse -File | Sort-Object FullName | ForEach-Object { $_.FullName + (Get-FileHash -LiteralPath $_.FullName).Hash }) -join '|') }
function Restes { return @(Get-ChildItem -Path $base, $env:TEMP, $env:LOCALAPPDATA, ($env:SystemDrive + '\'), (Join-Path $env:PUBLIC 'Documents'), ([Environment]::GetFolderPath('MyDocuments')) -Filter 'essai-tessera-*' -Directory -ErrorAction SilentlyContinue).Count }
function Rapporter([string[]]$parametres) {
  Get-ChildItem $rapports | Remove-Item -Force
  $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'tester-poste.ps1') -SansQuestion -Rapport $rapports @parametres 2>&1 | Out-String
  $c = $LASTEXITCODE; $f = Get-ChildItem $rapports -Filter '*.txt' | Select-Object -First 1
  if (-not $f) { Write-Host $s; return @{ Code = $c; Texte = '' } }
  return @{ Code = $c; Texte = [System.IO.File]::ReadAllText($f.FullName) }
}
function Etat($r, [string]$code) { return [regex]::Match($r.Texte, '(?m)^\[([^\]]+)\] ' + $code + ' ', 'RightToLeft').Groups[1].Value }

$avant = Empreintes; $r = Rapporter @('-DossierDpi', $dpi); Write-Host $r.Texte
Verifier ($r.Texte -match '^\uFEFF?Tessera Sant. : essais d') 'rapport écrit'
foreach ($c in 'A02', 'A03', 'A05', 'A06', 'A07', 'A08', 'B01', 'B02', 'B04', 'B06', 'B07', 'B08', 'B09', 'B12', 'C08', 'C09', 'D04', 'D05', 'F01', 'F03', 'F04', 'Z01') { Verifier (@('OK', 'ATTENTION') -contains (Etat $r $c)) ('essai ' + $c + ' réussi (' + (Etat $r $c) + ')') }
Verifier ($r.Texte -match '1 × A 9\\A_A_9{8}\.pdf|2 × A 9\\A_A_9{8}\.pdf') 'sauvegarde du DPI : forme des noms seulement'
Verifier ($r.Texte -notmatch 'MARTINFICTIF|DURANDFICTIF' -and $r.Texte -notmatch [regex]::Escape($env:COMPUTERNAME) -and $r.Texte -notmatch 'serveur a') 'rapport : ni nom de patient, ni nom de poste, ni dossier réseau'
Verifier ((Empreintes) -eq $avant) 'dossier réseau et sauvegarde inchangés'
Verifier ((Restes) -eq 0) 'aucun dossier d''essai laissé'

# Panne connue : elle doit être vue, et citée d'abord
'x' | Add-Content (Join-Path $reseau 'app\js\ui.js'); Remove-Item (Join-Path $reseau 'app\js\model.js'); Remove-Item (Join-Path $data 'coffre.json')
$r = Rapporter @()
Verifier ($r.Code -eq 2 -and (Etat $r 'B02') -eq 'ÉCHEC' -and $r.Texte -match 'js/ui\.js' -and $r.Texte -match 'js/model\.js') 'application abîmée : fichiers cités'
Verifier ((Etat $r 'C08') -eq 'NON ESSAYÉ' -and (Etat $r 'B06') -eq 'ATTENTION') 'essais dépendants non faits, coffre absent signalé'
Verifier ($r.Texte.IndexOf('B02 ') -lt $r.Texte.IndexOf('DÉTAIL')) 'échecs en tête du rapport'

# PowerShell restreint par l'établissement : le rapport sort quand même
$commande = '$ExecutionContext.SessionState.LanguageMode = ''ConstrainedLanguage''; & ''' + (Join-Path $reseau 'tester-poste.ps1') + ''' -SansQuestion -Rapport ''' + $rapports + ''''
Get-ChildItem $rapports | Remove-Item -Force; $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -Command $commande 2>&1 | Out-String; $f = Get-ChildItem $rapports -Filter '*.txt' | Select-Object -First 1
if ($f) { $t = [System.IO.File]::ReadAllText($f.FullName); Write-Host (($t -split "`n" | Select-Object -First 30) -join "`n"); Verifier ($t -match 'A03 Mode de PowerShell \| ConstrainedLanguage') 'PowerShell restreint : rapport écrit, cause indiquée' } else { Write-Host $s; Verifier $false 'PowerShell restreint : rapport écrit' }

Remove-Item -LiteralPath $base -Recurse -Force -ErrorAction SilentlyContinue
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' échec(s)'); exit 1 }
Write-Host 'Tous les essais sont réussis.'
exit 0
