# SPDX-License-Identifier: EUPL-1.2
# Essai réel des outils du partage sous Windows PowerShell 5.1 (GitHub, flux tests.yml, tâche « outils-windows »).
# Dossiers temporaires et données fictives seulement.
$ErrorActionPreference = 'Stop'
$depot = Split-Path -Parent $PSScriptRoot
$base = Join-Path ([System.IO.Path]::GetTempPath()) ('tessera-essai-' + [guid]::NewGuid().ToString('N'))
$script:echecs = 0
function Verifier([bool]$ok, [string]$texte) {
  if ($ok) { Write-Host ('OK     ' + $texte) } else { Write-Host ('ÉCHEC  ' + $texte); $script:echecs++ }
}
function Lancer([string]$script, [string[]]$parametres) {
  $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $script @parametres 2>&1 | Out-String
  Write-Host $s
  return [pscustomobject]@{ Code = $LASTEXITCODE; Texte = $s }
}

# ------------------------------------------------------------------ Dossier réseau
$reseau = Join-Path $base 'Tessera'
New-Item -ItemType Directory -Path $reseau -Force | Out-Null
$maj = Join-Path $reseau 'mettre-a-jour-outil.ps1'
Copy-Item (Join-Path $depot 'kit\outils\mettre-a-jour-outil.ps1') $maj
$commun = @('-Source', $depot, '-Installer', '-Lanceur', 'installer-tessera.cmd')

$r = Lancer $maj ($commun + '-Simulation')
Verifier ($r.Code -eq 0 -and -not (Test-Path (Join-Path $reseau 'app')) -and -not (Test-Path (Join-Path $reseau 'data'))) 'simulation : rien n''est créé'
$r = Lancer $maj ($commun + '-SansConfirmation')
Verifier ($r.Code -eq 0) 'première installation'
Verifier (Test-Path (Join-Path $reseau 'app\index.html')) 'app installé'
Verifier (Test-Path (Join-Path $reseau 'data')) 'data créé'
Verifier (Test-Path (Join-Path $reseau 'installer-tessera.cmd')) 'outils ajoutés'
Verifier ($r.Texte -match 'Prochaines') 'prochaines étapes affichées'

$coffre = Join-Path $reseau 'data\coffre.json'
[System.IO.File]::WriteAllText($coffre, '{"format":"SIC-coffre","creeLe":"2026-12-24T01:00:00.000Z"}')
$r = Lancer $maj ($commun + '-SansConfirmation')
$index = [System.IO.File]::ReadAllText((Join-Path $reseau 'app\index.html'))
Verifier ($r.Code -eq 0 -and $index -match 'name="tessera-donnees" content="2026-12-24T01:00:00.000Z\|[^"]*Tessera\\data"') 'data figé après la création des données'

[System.IO.File]::WriteAllText($coffre, '{"format":"SIC-coffre","creeLe":"2026-12-25T01:00:00.000Z"}')
$r = Lancer $maj ($commun + '-SansConfirmation')
$index = [System.IO.File]::ReadAllText((Join-Path $reseau 'app\index.html'))
Verifier ($r.Texte -match 'ATTENTION' -and $index -match '2026-12-24T01:00:00.000Z') 'autres données dans data : signalées, rien de changé'

# Droits : groupe très large signalé, aucun droit changé
& icacls.exe $reseau /grant '*S-1-1-0:(OI)(CI)M' | Out-Null
$avant = (Get-Acl (Join-Path $reseau 'app')).Sddl
$r = Lancer $maj ($commun + '-SansConfirmation')
Verifier ($r.Texte -match 'groupe tr.s large') 'groupe très large signalé'
Verifier ((Get-Acl (Join-Path $reseau 'app')).Sddl -eq $avant) 'droits inchangés'

Remove-Item -LiteralPath $base -Recurse -Force -ErrorAction SilentlyContinue
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' échec(s)'); exit 1 }
Write-Host 'Tous les essais sont réussis.'
exit 0
