# SPDX-License-Identifier: EUPL-1.2
# Essai réel du gardien (kit/outils/gardien.ps1) sous Windows PowerShell 5.1 (GitHub, flux tests.yml, tâche « outils-windows »).
# Dossiers temporaires et données fictives seulement ; le profil Windows de l'essai est déplacé dans un dossier temporaire.
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { Write-Host 'À lancer seulement sur une machine d''essai GitHub.'; exit 2 }
$depot = Split-Path -Parent $PSScriptRoot; $UTF8 = New-Object System.Text.UTF8Encoding($false)
$base = Join-Path $env:SystemDrive ('essai-gardien-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$script:echecs = 0
function Verifier([bool]$ok, [string]$texte) { if ($ok) { Write-Host ('OK     ' + $texte) } else { Write-Host ('ÉCHEC  ' + $texte); $script:echecs++ } }
$reseau = Join-Path $base 'serveur a\Tessera'; $secours = Join-Path $base 'serveur b\Secours Tessera'
New-Item -ItemType Directory -Path $reseau, $secours, (Join-Path $base 'profil') -Force | Out-Null
$env:LOCALAPPDATA = Join-Path $base 'profil'
$racine = Join-Path $env:LOCALAPPDATA 'Tessera'; $moi = Join-Path $racine 'gardien'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $depot 'kit\outils\mettre-a-jour-outil.ps1') -Destination (Join-Path $reseau 'app') -Source $depot -Installer -SansConfirmation | Out-Null
Verifier ((Test-Path (Join-Path $reseau 'gardien.ps1')) -and (Test-Path (Join-Path $reseau 'gardien'))) 'dossier réseau : script du gardien et dossier « gardien » installés'
New-Item -ItemType Directory -Path $racine -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $racine 'poste.json'), '{"mode":"session","copieDonnees":true}', $UTF8)

function Gardien([string[]]$parametres) {
  $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'gardien.ps1') -Reseau $reseau -Racine $racine @parametres 2>&1 | Out-String
  Write-Host $s
  return [pscustomobject]@{ Code = $LASTEXITCODE; Texte = $s }
}
function Regler([string]$json) { [System.IO.File]::WriteAllText((Join-Path $reseau 'gardien\reglages-gardien.json'), $json, $UTF8) }
function Resultat-De([string]$quoi) { return ([System.IO.File]::ReadAllText((Join-Path $moi ('resultat-' + $quoi + '.json')), $UTF8) | ConvertFrom-Json) }
function Reglages([string]$actif, [int]$seuil) { return ('{"format":"tessera-gardien","v":1,"enregistreLe":"2026-12-24T18:00:00.000Z","actif":' + $actif + ',"frequences":{"locale":30,"secours":15,"integrite":60},"secours":{"chemin":"' + $secours.Replace('\', '\\') + '","seuil":' + $seuil + '},"exports":"exports"}') }

# ------------------------------------------------------------------ Données fictives
$data = Join-Path $reseau 'data'; $saisies = Join-Path $data 'modules\agenda\evenements\2026\12'; $date = [datetime]'2026-12-20T08:00:00'
New-Item -ItemType Directory -Path $saisies, (Join-Path $data 'socle\evenements') -Force | Out-Null
function Coffre([int]$rev) { $f = Join-Path $data 'coffre.json'; [System.IO.File]::WriteAllText($f, ("{`n `"format`": `"SIC-coffre`",`n `"creeLe`": `"2026-12-24T01:00:00.000Z`",`n `"rev`": " + $rev + "`n}"), $UTF8) }
Coffre 5
1..5 | ForEach-Object { $f = Join-Path $saisies ('saisie-fictive-' + $_ + '.enc'); 'fictif ' + $_ | Set-Content $f; (Get-Item $f).LastWriteTime = $date }

# ------------------------------------------------------------------ Réglages communs
Verifier ((Gardien @('-UneFois')).Code -eq 5) 'sans réglages communs : le gardien ne se lance pas'
Regler (Reglages 'false' 1); Verifier ((Gardien @('-UneFois')).Code -eq 5) 'désactivé par l''administrateur : le gardien ne se lance pas'
Regler (Reglages 'true' 1)

# ------------------------------------------------------------------ Un passage complet
$r = Gardien @('-UneFois')
Verifier ($r.Code -eq 0) 'premier passage : aucune anomalie'
Verifier ((Test-Path (Join-Path $racine 'app\index.html')) -and (Test-Path (Join-Path $racine 'data\coffre.json'))) 'copie locale : application et données sur le poste'
Verifier (Test-Path (Join-Path $secours 'modules\agenda\evenements\2026\12\saisie-fictive-3.enc')) 'copie de secours faite'
Verifier (-not (Test-Path (Join-Path $data 'tri-copies\gardien.verrou'))) 'verrou entre postes retiré'
Verifier ($r.Texte -match '5 saisies') 'intégrité : saisies comptées sans être ouvertes'
$r = Gardien @('-Action', 'secours'); Verifier ($r.Code -eq 4 -and (Resultat-De 'secours').texte -match 'par ' + $env:COMPUTERNAME) 'copie de secours : pas refaite avant l''échéance, poste indiqué'
$r = Gardien @('-Action', 'secours', '-Maintenant'); Verifier ($r.Code -eq 4 -or $r.Code -eq 0) 'copie de secours à la demande'

# ------------------------------------------------------------------ Verrou entre deux postes
$autre = New-Object System.IO.FileStream((Join-Path $data 'tri-copies\gardien.verrou'), 'OpenOrCreate', 'ReadWrite', 'None')
$etatSecours = Join-Path $secours 'miroir-etat.json'
[System.IO.File]::WriteAllText($etatSecours, ([regex]::Replace([System.IO.File]::ReadAllText($etatSecours), '("derniere"\s*:\s*")[^"]+', '${1}2026-12-20T08:00:00.000Z')), $UTF8)
$r = Gardien @('-Action', 'secours'); Verifier ($r.Code -eq 4 -and (Resultat-De 'secours').texte -match 'autre poste') 'autre poste en train de copier : celui-ci attend'
$autre.Dispose()

# ------------------------------------------------------------------ Anomalies
'essai' | Add-Content (Join-Path $racine 'app\js\version.js')
$r = Gardien @('-Action', 'integrite'); Verifier ($r.Code -eq 3 -and (Resultat-De 'integrite').texte -match 'js/version\.js') 'application modifiée sur le poste : signalée'
$r = Gardien @('-Action', 'locale'); Verifier ($r.Code -eq 0 -and (Resultat-De 'locale').texte -match '1 fichier\(s\) modifi') 'puis remplacée par la copie locale'
2..4 | ForEach-Object { 'illisible' | Set-Content (Join-Path $saisies ('saisie-fictive-' + $_ + '.enc')) }
$r = Gardien @('-Action', 'secours'); $x = Resultat-De 'secours'
Verifier ($r.Code -eq 3 -and $x.texte -match 'Suspendue : 3 ') 'saisies changées : copie de secours suspendue, nombre indiqué'
Verifier ((Get-Content (Join-Path $secours 'modules\agenda\evenements\2026\12\saisie-fictive-3.enc')) -eq 'fictif 3') 'le secours garde les bonnes versions'
Remove-Item (Join-Path $saisies 'saisie-fictive-1.enc'); 'x' | Set-Content (Join-Path $data 'LIRE_POUR_RECUPERER.txt'); Coffre 4
$r = Gardien @('-Action', 'integrite'); $x = (Resultat-De 'integrite').texte
Verifier ($r.Code -eq 3 -and $x -match '3 saisie\(s\) existante' -and $x -match '1 saisie\(s\) du dossier de secours absente' -and $x -match 'LIRE_POUR_RECUPERER' -and $x -match 'Coffre revenu') 'intégrité : saisies changées, saisie absente, fichier inconnu, coffre revenu en arrière'

# ------------------------------------------------------------------ Fenêtre
$images = Join-Path $base 'images'; New-Item -ItemType Directory $images | Out-Null
[void](Gardien @('-UneFois')); $r = Gardien @('-Captures', $images)
Verifier ($r.Code -eq 0 -and @(Get-ChildItem $images -Filter '*.png').Count -eq 6) 'fenêtre : les six pages s''affichent'
foreach ($i in Get-ChildItem $images -Filter '*.png') { Write-Host ('IMAGE ' + $i.Name + ' ' + [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($i.FullName))) }   # diagnostic temporaire

# Le gardien comme sur un poste : ouvert par l'ouverture de session, il travaille seul
Remove-Item (Join-Path $moi 'etat.json'), (Join-Path $moi 'journal.txt') -Force
$p = Start-Process powershell.exe -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $reseau 'installer-poste.ps1') + '" -Session') -WindowStyle Hidden -PassThru
$journal = Join-Path $moi 'journal.txt'; $t = ''
for ($i = 0; $i -lt 120 -and $t -notmatch 'Int.grit'; $i++) { Start-Sleep -Seconds 1; if (Test-Path $journal) { $t = [System.IO.File]::ReadAllText($journal, $UTF8) } }
Write-Host $t
Verifier ($t -match 'D.marr' -and $t -match 'Copie locale' -and $t -match 'Copie de secours' -and $t -match 'Int.grit') 'ouverture de session : gardien ouvert, trois actions faites seules'
# Réseau coupé pendant la session
$g = @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object { $_.CommandLine -like ('*' + $base + '*') })
foreach ($x in $g) { Stop-Process -Id $x.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 1
Copy-Item (Join-Path $reseau '*.ps1') $base   # scripts gardés sur le poste (installation par un administrateur)
Rename-Item $reseau 'coupe'
$s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $base 'gardien.ps1') -Reseau $reseau -Racine $racine -UneFois | Out-String; Write-Host $s
Verifier ($LASTEXITCODE -eq 1 -and $s -match 'injoignable') 'réseau coupé : derniers réglages reçus, aucune fausse anomalie'

Remove-Item -LiteralPath $base -Recurse -Force -ErrorAction SilentlyContinue
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' échec(s)'); exit 1 }
Write-Host 'Tous les essais sont réussis.'
exit 0
