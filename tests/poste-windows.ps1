# SPDX-License-Identifier: EUPL-1.2
# Essai réel de l'installation d'un poste (kit/outils/installer-poste.ps1) sur une machine Windows JETABLE : il crée
# deux comptes ordinaires, C:\Tessera et une tâche système. À lancer seulement sur GitHub (flux tests.yml).
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { Write-Host 'À lancer seulement sur une machine d''essai GitHub.'; exit 2 }
$depot = Split-Path -Parent $PSScriptRoot
$script:echecs = 0
function Verifier([bool]$ok, [string]$texte) { if ($ok) { Write-Host ('OK     ' + $texte) } else { Write-Host ('ÉCHEC  ' + $texte); $script:echecs++ } }

# Dossier « réseau » : lecture seule pour les comptes ordinaires
$reseau = 'C:\essai-reseau\Tessera'; $echange = 'C:\essai-echange'
New-Item -ItemType Directory -Path $reseau, $echange -Force | Out-Null
& icacls.exe 'C:\essai-reseau' /inheritance:r /grant '*S-1-5-18:(OI)(CI)RX' '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-32-545:(OI)(CI)RX' /Q | Out-Null
& icacls.exe $echange /grant '*S-1-5-32-545:(OI)(CI)M' /Q | Out-Null
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $depot 'kit\outils\mettre-a-jour-outil.ps1') -Destination (Join-Path $reseau 'app') -Source $depot -Installer -SansConfirmation | Out-Null
Verifier (Test-Path (Join-Path $reseau 'installer-poste.ps1')) 'script d''installation des postes ajouté au dossier réseau'

$mdp = 'Essai-' + [guid]::NewGuid().ToString('N').Substring(0, 12) + '-Aa1!'
$secret = ConvertTo-SecureString $mdp -AsPlainText -Force
foreach ($u in 'agent1', 'agent2') { New-LocalUser -Name $u -Password $secret | Out-Null; Add-LocalGroupMember -SID 'S-1-5-32-545' -Member $u -ErrorAction SilentlyContinue }
& secedit.exe /export /cfg "$echange\droits.inf" /areas USER_RIGHTS | Out-Null
$inf = Get-Content "$echange\droits.inf" -Encoding Unicode
$sids = ('agent1', 'agent2' | ForEach-Object { '*' + (Get-LocalUser $_).SID.Value }) -join ','
$inf = if ($inf -match '^SeBatchLogonRight') { $inf -replace '^(SeBatchLogonRight = .*)$', ('$1,' + $sids) } else { $inf -replace '^\[Privilege Rights\]$', ("[Privilege Rights]`r`nSeBatchLogonRight = " + $sids) }
$inf | Set-Content "$echange\droits.inf" -Encoding Unicode
& secedit.exe /configure /db "$echange\droits.sdb" /cfg "$echange\droits.inf" /areas USER_RIGHTS | Out-Null

function Comme([string]$agent, [string]$commande) {
  # Exécute une commande dans la session d'un compte ordinaire et retourne sa sortie
  $id = [guid]::NewGuid().ToString('N'); $f = Join-Path $echange ($id + '.ps1'); $s = Join-Path $echange ($id + '.txt'); $fin = Join-Path $echange ($id + '.fin')
  [System.IO.File]::WriteAllText($f, ('$ErrorActionPreference = ''Continue''; & { ' + $commande + ' } *>&1 | Out-File -LiteralPath ''' + $s + ''' -Encoding UTF8; ''fin'' | Out-File ''' + $fin + ''''), (New-Object System.Text.UTF8Encoding($true)))
  $a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -ExecutionPolicy Bypass -File "' + $f + '"')
  Register-ScheduledTask -TaskName $id -Action $a -User $agent -Password $mdp -RunLevel Limited | Out-Null
  Start-ScheduledTask -TaskName $id
  for ($i = 0; $i -lt 60 -and -not (Test-Path $fin); $i++) { Start-Sleep -Seconds 1 }
  if (-not (Test-Path $fin)) { Write-Host ('Délai dépassé pour ' + $agent + ', résultat de la tâche : ' + (Get-ScheduledTaskInfo -TaskName $id).LastTaskResult) }
  Unregister-ScheduledTask -TaskName $id -Confirm:$false
  $t = if (Test-Path $s) { [System.IO.File]::ReadAllText($s) } else { '' }
  Write-Host ('[' + $agent + '] ' + $t)
  return $t
}
$ip = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ''' + (Join-Path $reseau 'installer-poste.ps1') + ''''
$menu = 'AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\Tessera Sante - mise a jour.lnk'

# ------------------------------------------------------------------ 1. Sans administrateur
$t = Comme 'agent1' ($ip + ' -Installer -SansQuestion')
Verifier (Test-Path 'C:\Tessera\app\index.html') 'compte ordinaire : installé dans C:\Tessera'
Verifier (Test-Path ('C:\Users\agent1\' + $menu)) 'compte ordinaire : démarrage dans sa session'
Verifier ($t -match 'Chaque agent lance ce fichier une fois') 'démarrage commun refusé par Windows : annoncé'
$t = Comme 'agent2' ('Add-Content C:\Tessera\app\js\version.js ''// essai''; ' + $ip + ' -Installer -SansQuestion')
Verifier ($t -match '1 fichier\(s\) modifi' -and (Get-Content 'C:\Tessera\app\js\version.js' -Raw) -notmatch '// essai') 'second compte : fichier modifié repéré et remplacé'
Add-Content 'C:\Tessera\app\js\version.js' '// essai'
Comme 'agent1' ($ip + ' -Session -UneFois') | Out-Null
Verifier ((Get-Content 'C:\Tessera\app\js\version.js' -Raw) -notmatch '// essai') 'ouverture de session : copie recontrôlée'

# ------------------------------------------------------------------ 2. Conversion par un administrateur
$coffre = '{"format":"SIC-coffre","creeLe":"2026-12-24T01:00:00.000Z"}'
Comme 'agent1' ('$c=''' + $coffre + '''; $p="$env:LOCALAPPDATA\Tessera\data"; New-Item -ItemType Directory "$p\evenements" -Force | Out-Null; foreach ($d in $p,''C:\Tessera\data'') { [IO.File]::WriteAllText("$d\coffre.json",$c) }; ''saisie de la session'' | Set-Content "$p\evenements\a.enc"; New-Item -ItemType Directory C:\Tessera\data\evenements | Out-Null; ''saisie commune'' | Set-Content C:\Tessera\data\evenements\b.enc') | Out-Null
$s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'installer-poste.ps1') -Installer -Administrateur -SansQuestion | Out-String
Write-Host $s
Verifier ($LASTEXITCODE -eq 0 -and $s -match 'conversion du poste') 'administrateur : poste converti'
Verifier ($s -match 'essay.e avec succ.s') 'tâche du compte système : mise à jour essayée avec succès'
Verifier ((Test-Path 'C:\Tessera\data\evenements\a.enc') -and (Test-Path 'C:\Tessera\data\evenements\b.enc')) 'saisies des deux dossiers réunies'
Verifier (-not (Test-Path 'C:\Users\agent1\AppData\Local\Tessera\data')) 'ancien dossier effacé, retrouvé à l''identique'
Verifier (-not (Test-Path ('C:\Users\agent1\' + $menu)) -and -not (Test-Path ('C:\Users\agent2\' + $menu))) 'anciens démarrages retirés'
$t = Comme 'agent1' 'foreach ($f in ''C:\Tessera\app\js\version.js'',''C:\Tessera\nouveau.txt'',''C:\Program Files\Tessera Sante\installer-poste.ps1'',''C:\Tessera\data\evenements\b.enc'',''C:\Tessera\data\c.enc'') { try { [IO.File]::AppendAllText($f,''x''); ''ECRIT '' + $f } catch { ''REFUS '' + $f } }; try { Rename-Item C:\Tessera\app app2 -ErrorAction Stop; ''ECRIT nom'' } catch { ''REFUS nom'' }; (Get-Content C:\Tessera\app\index.html).Count -gt 5'
Verifier (([regex]::Matches($t, 'REFUS')).Count -eq 4 -and $t -match 'REFUS nom' -and $t -match 'ECRIT C:\\Tessera\\data\\evenements\\b\.enc' -and $t -match 'ECRIT C:\\Tessera\\data\\c\.enc' -and $t -match 'True') 'agent : app en lecture seule, data modifiable'

# Nouvelle version sur le réseau : reprise par la tâche, sans l'agent
Add-Content 'C:\Tessera\app\js\version.js' '// essai'
Remove-Item 'C:\Program Files\Tessera Sante\dernier-passage.txt'
Start-ScheduledTask -TaskName 'TesseraSante - mise a jour du poste'
for ($i = 0; $i -lt 60 -and -not (Test-Path 'C:\Program Files\Tessera Sante\dernier-passage.txt'); $i++) { Start-Sleep -Seconds 1 }
Verifier ((Get-Content 'C:\Tessera\app\js\version.js' -Raw) -notmatch '// essai') 'tâche du compte système : copie remise en état'
$t = Comme 'agent2' ($ip + ' -Installer -SansQuestion')
Verifier ($t -match 'par un administrateur') 'installation ordinaire ensuite : rien n''est défait'

# Copie des données dans la session de l'agent
[System.IO.File]::WriteAllText((Join-Path $reseau 'data\coffre.json'), $coffre)
New-Item -ItemType Directory (Join-Path $reseau 'data\evenements') | Out-Null; 'saisie du réseau' | Set-Content (Join-Path $reseau 'data\evenements\r.enc')
& icacls.exe (Join-Path $reseau 'data') /grant '*S-1-5-32-545:(OI)(CI)M' /Q | Out-Null
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'installer-poste.ps1') -Installer -Administrateur -SansQuestion -CopieDonnees | Out-Null
Comme 'agent2' 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File ''C:\Program Files\Tessera Sante\installer-poste.ps1'' -Session -UneFois' | Out-Null
Verifier ((Test-Path 'C:\Tessera\data\evenements\r.enc') -and (Test-Path 'C:\Tessera\data\evenements\a.enc')) 'copie des données : ajoutée sur le poste, saisies locales gardées'

# Lien vers un autre dossier : refusé
Comme 'agent1' 'New-Item -ItemType Junction -Path C:\Tessera\data\lien -Target C:\Windows | Out-Null' | Out-Null
$s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'installer-poste.ps1') -Installer -Administrateur -SansQuestion | Out-String
Verifier ($LASTEXITCODE -eq 2 -and $s -match 'lien vers un autre dossier') 'lien vers un autre dossier : installation arrêtée'
& cmd.exe /c rmdir C:\Tessera\data\lien

# ------------------------------------------------------------------ 3. Retrait
$s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $reseau 'installer-poste.ps1') -Retirer | Out-String
Write-Host $s
Verifier (-not (Test-Path 'C:\Tessera\app') -and -not (Test-Path 'C:\Program Files\Tessera Sante') -and (Test-Path 'C:\Tessera\data\evenements\a.enc') -and -not (Get-ScheduledTask -TaskName 'TesseraSante*' -ErrorAction SilentlyContinue)) 'retrait : application et tâche enlevées, données gardées'

if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' échec(s)'); exit 1 }
Write-Host 'Tous les essais sont réussis.'
exit 0
