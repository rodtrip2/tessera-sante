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

# ------------------------------------------------------------------ Clé de reconstitution (un dossier tient lieu de clé)
$cleA = Join-Path $base 'cle-a'; $cleB = Join-Path $base 'cle-b'; New-Item -ItemType Directory $cleA, $cleB | Out-Null
Remove-Item (Join-Path $data 'LIRE_POUR_RECUPERER.txt'); 1..5 | ForEach-Object { $f = Join-Path $saisies ('saisie-fictive-' + $_ + '.enc'); 'fictif ' + $_ | Set-Content $f; (Get-Item $f).LastWriteTime = $date }
New-Item -ItemType Directory (Join-Path $data 'exports') -Force | Out-Null; 'en clair (fictif)' | Set-Content (Join-Path $data 'exports\export-fictif.csv')
function Regler-Usb([string]$usb) { Regler ((Reglages 'true' 1).Replace(',"exports"', ',"usb":' + $usb + ',"exports"')) }
$r = Gardien @('-Action', 'usb', '-Cle', $cleA); Verifier ($r.Code -eq 6 -and @(Get-ChildItem $cleA).Count -eq 0) 'clé USB : rien tant que l''administrateur ne l''active pas'
Regler-Usb '{"actif":true,"chiffree":true}'; $r = Gardien @('-Action', 'preparer-a', '-Cle', $cleA); Verifier ($r.Code -eq 3 -and @(Get-ChildItem $cleA).Count -eq 0) 'clé sans BitLocker : refusée quand il est exigé'
Regler-Usb '{"actif":true}'
$r = Gardien @('-Action', 'usb', '-Cle', $cleA); Verifier ($r.Code -eq 6 -and @(Get-ChildItem $cleA).Count -eq 0) 'clé non préparée : rien n''y est écrit'
$r = Gardien @('-Action', 'preparer-a', '-Cle', $cleA); $r = Gardien @('-Action', 'usb', '-Cle', $cleA); $t = (Resultat-De 'usb').texte
$sur = Join-Path $cleA 'Tessera\data\modules\agenda\evenements\2026\12'
Verifier ($r.Code -eq 0 -and $t -match 'Cl. A : copie compl.te termin.e, 5 saisies, dont 5') 'clé A : copie complète, saisies relues'
Verifier ((Test-Path (Join-Path $cleA 'Tessera\app\index.html')) -and (Test-Path (Join-Path $cleA 'Tessera\data\coffre.json')) -and (Test-Path (Join-Path $cleA 'Tessera\installer-poste.ps1')) -and (Test-Path (Join-Path $cleA 'LISEZ-MOI.txt'))) 'clé A : application, données, outils et mode d''emploi'
Verifier (-not (Test-Path (Join-Path $cleA 'Tessera\data\exports'))) 'clé A : aucun export en clair'
$m = [System.IO.File]::ReadAllText((Join-Path $data 'miroir-etat.json'), $UTF8) | ConvertFrom-Json
$c = @($m.miroirs.PSObject.Properties | Where-Object { $_.Value.type -eq 'cle' }); Verifier ($c.Count -eq 1 -and $c[0].Name -eq 'cle-A' -and @($m.miroirs.PSObject.Properties | Where-Object { $_.Value.type -eq 'serveur' }).Count -eq 1) 'clé visible dans Tessera, à part du dossier de secours'
[void](Gardien @('-Action', 'reglages')); Verifier ([bool](Resultat-De 'reglages').usb) 'date de la dernière clé connue des autres postes'
$r = Gardien @('-Action', 'usb', '-Cle', $cleA); Verifier ($r.Code -eq 0 -and (Resultat-De 'usb').texte -match 'dont 0') 'deuxième passage : rien à recopier'
2..4 | ForEach-Object { 'illisible' | Set-Content (Join-Path $saisies ('saisie-fictive-' + $_ + '.enc')) }
$r = Gardien @('-Action', 'usb', '-Cle', $cleA); Verifier ($r.Code -eq 3 -and (Get-Content (Join-Path $sur 'saisie-fictive-3.enc')) -eq 'fictif 3') 'saisies changées : copie suspendue, la clé garde les bonnes versions'
'x' | Set-Content (Join-Path $cleA 'autorun.inf'); $r = Gardien @('-Action', 'usb', '-Cle', $cleA); Verifier ($r.Code -eq 3 -and (Resultat-De 'usb').texte -match 'autorun\.inf') 'fichier inattendu sur la clé : refusée'
$r = Gardien @('-Action', 'preparer-b', '-Cle', $cleA); Verifier ($r.Code -eq 6) 'clé déjà préparée : gardée telle quelle'
$r = Gardien @('-Action', 'preparer-b', '-Cle', $cleB); [System.IO.File]::WriteAllText((Join-Path $cleB 'tessera-copie.json'), [System.IO.File]::ReadAllText((Join-Path $cleB 'tessera-copie.json')).Replace('T01:', 'T02:'), $UTF8)
$r = Gardien @('-Action', 'usb', '-Cle', $cleB); Verifier ($r.Code -eq 3 -and -not (Test-Path (Join-Path $cleB 'Tessera'))) 'clé d''autres données : refusée'
Regler-Usb '{"actif":true,"chiffree":false,"cles":["A1B2C3D4"]}'; $r = Gardien @('-Action', 'usb', '-Cle', $cleB); Verifier ($r.Code -eq 3 -and (Resultat-De 'usb').texte -match 'non autoris') 'clé absente de la liste : refusée'
Regler-Usb '{"actif":true,"chiffree":false}'

# ------------------------------------------------------------------ Copie chiffrée de la sauvegarde du DPI (documents fictifs)
2..4 | ForEach-Object { $f = Join-Path $saisies ('saisie-fictive-' + $_ + '.enc'); 'fictif ' + $_ | Set-Content $f; (Get-Item $f).LastWriteTime = $date }
$dpi = Join-Path $base 'sauvegarde du DPI'; New-Item -ItemType Directory (Join-Path $dpi 'plans') -Force | Out-Null
$plan = Join-Path $dpi 'plans\Plan de soins été (fictif).txt'; $gros = Join-Path $dpi 'Export (fictif).bin'; $octets = New-Object byte[] 9000000; (New-Object Random 7).NextBytes($octets)
[System.IO.File]::WriteAllText($plan, 'Plan fictif, version 1', $UTF8); [System.IO.File]::WriteAllBytes($gros, $octets); foreach ($f in $plan, $gros) { [System.IO.File]::SetLastWriteTimeUtc($f, (Get-Date).ToUniversalTime().AddHours(-1)) }
$essaiJs = Join-Path $base 'dpi.js'
[System.IO.File]::WriteAllText($essaiJs, @'
const [,, depot, action, dossier, vers] = process.argv, fs = require('fs'), path = require('path');
const D = require(path.join(depot, 'app/js/sauvegarde-dpi.js')), cle = new Uint8Array(32).fill(5);
(async () => {
  const p = await D.paire(cle, 4);
  if (action === 'cle') return process.stdout.write(p.publique + ' ' + await D.repere(p.publique));
  for (const f of fs.readdirSync(dossier).sort()) { const r = await D.ouvrir(new Uint8Array(fs.readFileSync(path.join(dossier, f))), p.privee); const n = path.join(vers, r.nom); fs.mkdirSync(path.dirname(n), { recursive: true }); fs.writeFileSync(n, r.octets); console.log(r.service + '|' + r.poste + '|' + encodeURIComponent(r.nom)); }
})().catch((e) => { console.error(e.message); process.exit(1); });
'@, $UTF8)
$cleDpi = (& node $essaiJs $depot 'cle' | Out-String).Trim().Split(' ')
function Regler-Dpi([string]$poste, [int]$garde) { Regler ((Reglages 'true' 1).Replace(',"exports"', ',"dpi":{"actif":true,"frequence":60,"garde":' + $garde + ',"delai":36,"cle":{"g":4,"publique":"' + $cleDpi[0] + '"},"sources":[{"poste":"' + $poste + '","service":"U1","rangement":"U1","dossier":"' + $dpi.Replace('\', '\\') + '"}]},"exports"')) }
$copies = Join-Path $data 'sauvegarde-dpi\U1'
function Copies-Dpi([string]$d) { return @(Get-ChildItem $d -Filter '*.tdpi' -ErrorAction SilentlyContinue) }
$r = Gardien @('-Action', 'dpi'); Verifier ($r.Code -eq 6 -and -not (Test-Path $copies)) 'sauvegarde du DPI : rien tant que l''administrateur ne l''active pas'
Regler-Dpi 'AUTRE-POSTE' 7; $r = Gardien @('-Action', 'dpi'); Verifier ($r.Code -eq 6 -and -not (Test-Path $copies)) 'sauvegarde du DPI : rien sur un poste non désigné'
$avant = @(Get-ChildItem $dpi -Recurse -File | ForEach-Object { $_.FullName + $_.Length + $_.LastWriteTimeUtc.Ticks + (Get-FileHash $_.FullName).Hash }) -join '|'
Regler-Dpi $env:COMPUTERNAME 7; $r = Gardien @('-Action', 'dpi'); Write-Host (Resultat-De 'dpi').texte
Verifier ($r.Code -eq 0 -and (Resultat-De 'dpi').texte -match '^2 document' -and (Copies-Dpi $copies).Count -eq 2) 'sauvegarde du DPI : deux documents chiffrés'
Verifier ($avant -eq (@(Get-ChildItem $dpi -Recurse -File | ForEach-Object { $_.FullName + $_.Length + $_.LastWriteTimeUtc.Ticks + (Get-FileHash $_.FullName).Hash }) -join '|')) 'sauvegarde du DPI : original inchangé'
$ouvert = Join-Path $base 'dpi-ouvert'; $s = & node $essaiJs $depot 'ouvrir' $copies $ouvert | Out-String; Write-Host $s
Verifier ($LASTEXITCODE -eq 0 -and (Get-FileHash (Join-Path $ouvert 'Export (fictif).bin')).Hash -eq (Get-FileHash $gros).Hash -and [System.IO.File]::ReadAllText((Join-Path $ouvert 'plans\Plan de soins été (fictif).txt'), $UTF8) -eq 'Plan fictif, version 1' -and $s -match ('U1\|' + $env:COMPUTERNAME)) 'sauvegarde du DPI : copies rouvertes par Tessera à l''identique'
$r = Gardien @('-Action', 'dpi'); Verifier ($r.Code -eq 0 -and (Resultat-De 'dpi').texte -match '^0 document') 'sauvegarde du DPI : rien de nouveau, rien de refait'
# Nouvelle version, ancienne copie périmée, fichier tenu par le logiciel du DPI
$vieille = '20200101-080000-' + ('a' * 32) + '.tdpi'; 'fictif' | Set-Content (Join-Path $copies $vieille)
[System.IO.File]::WriteAllText($plan, 'Plan fictif, version 2', $UTF8); [System.IO.File]::SetLastWriteTimeUtc($plan, (Get-Date).ToUniversalTime().AddMinutes(-30))
$tenu = Join-Path $dpi 'En cours (fictif).txt'; 'x' | Set-Content $tenu; [System.IO.File]::SetLastWriteTimeUtc($tenu, (Get-Date).ToUniversalTime().AddMinutes(-20)); $verrou = [System.IO.File]::Open($tenu, 'Open', 'ReadWrite', 'None')
$r = Gardien @('-Action', 'dpi'); $verrou.Dispose(); Remove-Item $tenu
Verifier ($r.Code -eq 0 -and (Resultat-De 'dpi').texte -match '^1 document' -and (Resultat-De 'dpi').texte -match '1 fichier\(s\) en cours' -and (Copies-Dpi $copies).Count -eq 3 -and -not (Test-Path (Join-Path $copies $vieille))) 'sauvegarde du DPI : nouvelle version ajoutée, précédente gardée, périmée retirée, fichier tenu laissé'
# Copie de secours : ajout, périmée retirée ; dossier principal vidé : rien n'est retiré
New-Item -ItemType Directory (Join-Path $secours 'sauvegarde-dpi\U1') -Force | Out-Null; 'fictif' | Set-Content (Join-Path $secours ('sauvegarde-dpi\U1\' + $vieille))
Start-Sleep -Seconds 61; $r = Gardien @('-Action', 'secours', '-Maintenant'); $la = Join-Path $secours 'sauvegarde-dpi\U1'
Verifier ((Copies-Dpi $la).Count -eq 3 -and -not (Test-Path (Join-Path $la $vieille))) 'sauvegarde du DPI : copies portées dans le dossier de secours, périmée retirée'
Get-ChildItem $copies -Filter '*.tdpi' | Remove-Item
Start-Sleep -Seconds 61; $r = Gardien @('-Action', 'secours', '-Maintenant'); Verifier ((Copies-Dpi $la).Count -eq 3) 'sauvegarde du DPI : dossier principal vidé, le secours garde ses copies'
foreach ($f in Get-ChildItem $dpi -Recurse -File) { [System.IO.File]::SetLastWriteTimeUtc($f.FullName, (Get-Date).ToUniversalTime().AddDays(-3)) }
$r = Gardien @('-Action', 'dpi'); Verifier ($r.Code -eq 3 -and (Resultat-De 'dpi').texte -match 'non renouvel') 'sauvegarde du DPI non renouvelée : signalée'

# ------------------------------------------------------------------ Fenêtre
$images = Join-Path $base 'images'; New-Item -ItemType Directory $images | Out-Null
[void](Gardien @('-UneFois')); $r = Gardien @('-Captures', $images)
Verifier ($r.Code -eq 0 -and @(Get-ChildItem $images -Filter '*.png').Count -eq 9) 'fenêtre : les neuf pages s''affichent'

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


# Session ouverte sans réseau : par la commande du raccourci de démarrage, avec les scripts gardés dans le profil
function Fermer-Gardiens { foreach ($x in @(Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" | Where-Object { $_.CommandLine -like ('*' + $base + '*') -or $_.CommandLine -like '*gardien.ps1*' })) { Stop-Process -Id $x.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Seconds 1 }
Verifier (Test-Path (Join-Path $racine 'outils\gardien.ps1')) 'scripts gardés dans le profil de l''agent'
$source = [System.IO.File]::ReadAllText((Join-Path $depot 'kit\outils\installer-poste.ps1'), $UTF8)
$NOM_DEMARRAGE = 'essai.lnk'; $PROGRAMMES = 'C:\Program Files\Tessera Sante'
foreach ($f in 'Creer-Raccourci', 'Raccourci-Demarrage') { Invoke-Expression ([regex]::Match($source, '(?ms)^function ' + $f + '\(.*?^\}').Value) }
Raccourci-Demarrage $base (Join-Path $reseau 'installer-poste.ps1')
$lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $base 'essai.lnk'))

# Échanges : ce poste, un dossier relais, puis l'autre poste (données fictives)
function Regler-Recu([string]$echanges) { [System.IO.File]::WriteAllText((Join-Path $moi 'reglages-recus.json'), (Reglages 'true' 1).Replace(',"exports"', ',"echanges":' + $echanges + ',"exports"'), $UTF8) }
$relais = Join-Path $base 'relais'; $cle = Join-Path $base 'cle'; $ici = Join-Path $racine 'data\echange-gardien'; New-Item -ItemType Directory $relais, $cle | Out-Null
$echanges = '{"relais":"' + $relais.Replace('\', '\\') + '","navette":true,"delai":0,"frequence":1,"cles":[]}'
Regler-Recu $echanges
function Local-Gardien([string[]]$parametres) { $s = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $racine 'outils\gardien.ps1') -Reseau $reseau -Racine $racine @parametres 2>&1 | Out-String; Write-Host $s; return $LASTEXITCODE }
function Saisie([string]$dossier, [string]$nom, [datetime]$jour, [string]$texte) { $d = Join-Path $dossier ('modules\agenda\evenements\' + $jour.ToString('yyyy\\MM\\dd')); New-Item -ItemType Directory $d -Force | Out-Null; [System.IO.File]::WriteAllText((Join-Path $d ($nom + '.enc')), $texte.PadRight(80, '.'), $UTF8) }
$jour = (Get-Date).ToUniversalTime().Date
$c = Local-Gardien @('-Action', 'relais'); Verifier ($c -eq 6 -and (Resultat-De 'relais').texte -match 'En attente de Tessera') 'échange : attend que Tessera ait déposé ses saisies'
$repere = "{`n `"format`": `"tessera-echange`",`n `"v`": 1,`n `"donnees`": `"2026-12-24T01:00:00.000Z`"`n}"
[System.IO.File]::WriteAllText((Join-Path $ici 'echange-tessera.json'), $repere, $UTF8)
Saisie $ici 'saisie-du-poste-a' $jour 'fictif a'; Saisie $ici 'saisie-ancienne-a' $jour.AddDays(-90) 'fictif ancien'
New-Item -ItemType Directory (Join-Path $ici 'postes') | Out-Null; [System.IO.File]::WriteAllText((Join-Path $ici 'postes\PA01.json'), '{"libelle":"Poste A (fictif)","le":"2026-12-24T18:00:00.000Z"}', $UTF8)
$c = Local-Gardien @('-Action', 'relais'); $x = (Resultat-De 'relais').texte
$jours = 'modules\agenda\evenements\' + $jour.ToString('yyyy\\MM\\dd') + '\'
Verifier ($c -eq 0 -and $x -match '0 saisie\(s\) re.ue\(s\), 1 envoy' -and (Test-Path (Join-Path $relais ($jours + 'saisie-du-poste-a.enc'))) -and (Test-Path (Join-Path $relais 'postes\PA01.json'))) 'dossier relais : saisie récente et nouvelles du poste envoyées'
Saisie $relais 'saisie-du-poste-b' $jour 'fictif b'; Saisie $relais 'saisie-du-poste-a' $jour ('modifié' + ('x' * 100))
$c = Local-Gardien @('-Action', 'relais')
Verifier ($c -eq 3 -and (Test-Path (Join-Path $ici ($jours + 'saisie-du-poste-b.enc'))) -and [System.IO.File]::ReadAllText((Join-Path $ici ($jours + 'saisie-du-poste-a.enc'))) -match '^fictif a') 'saisie de l''autre poste reçue ; saisie modifiée laissée de côté, jamais remplacée'
Saisie $relais 'saisie-du-poste-c' $jour 'fictif c'; 'x' | Set-Content (Join-Path $relais 'autorun.inf')
$c = Local-Gardien @('-Action', 'relais')
Verifier ($c -eq 3 -and (Resultat-De 'relais').texte -match 'autorun\.inf' -and -not (Test-Path (Join-Path $ici ($jours + 'saisie-du-poste-c.enc')))) 'élément inattendu : tout le dossier refusé'
Remove-Item (Join-Path $relais 'autorun.inf')
[System.IO.File]::WriteAllText((Join-Path $relais 'echange-tessera.json'), $repere.Replace('T01:', 'T02:'), $UTF8)
$c = Local-Gardien @('-Action', 'relais'); Verifier ($c -eq 3 -and (Resultat-De 'relais').texte -match 'autres donn') 'dossier d''échange d''autres données : refusé'
$c = Local-Gardien @('-Action', 'navette', '-Cle', $cle); Verifier ($c -eq 6 -and @(Get-ChildItem $cle).Count -eq 0) 'clé vide : rien n''y est écrit sans préparation'
$c = Local-Gardien @('-Action', 'preparer', '-Cle', $cle); $d = Local-Gardien @('-Action', 'navette', '-Cle', $cle)
Verifier ($c -eq 0 -and $d -eq 0 -and (Test-Path (Join-Path $cle ($jours + 'saisie-du-poste-b.enc')))) 'clé navette préparée, puis échangée'
'photo' | Set-Content (Join-Path $relais 'photo.jpg'); $c = Local-Gardien @('-Action', 'preparer', '-Cle', $relais); Verifier ($c -eq 6) 'clé non vide : préparation refusée'
Regler-Recu $echanges.Replace('[]', '["A1B2C3D4"]'); $c = Local-Gardien @('-Action', 'navette', '-Cle', $cle); Verifier ($c -eq 3 -and (Resultat-De 'navette').texte -match 'non autoris') 'clé absente de la liste de l''administrateur : refusée'

# Le gardien ouvert sans réseau échange seul avec le dossier relais
Regler-Recu $echanges; Remove-Item $relais -Recurse -Force; New-Item -ItemType Directory $relais | Out-Null
Remove-Item (Join-Path $moi 'etat.json'), (Join-Path $moi 'journal.txt') -Force -ErrorAction SilentlyContinue
$p = Start-Process -FilePath $lnk.TargetPath -ArgumentList $lnk.Arguments -WindowStyle Hidden -PassThru
for ($i = 0; $i -lt 90 -and -not (Test-Path (Join-Path $relais ($jours + 'saisie-du-poste-b.enc'))); $i++) { Start-Sleep -Seconds 1 }
Start-Sleep -Seconds 4; if (Test-Path $journal) { Write-Host ([System.IO.File]::ReadAllText($journal, $UTF8)) }
Verifier ((Test-Path (Join-Path $relais ($jours + 'saisie-du-poste-b.enc'))) -and [System.IO.File]::ReadAllText($journal, $UTF8) -match 'Dossier relais') 'session ouverte sans réseau : gardien ouvert, échange fait seul'
Rename-Item (Join-Path (Split-Path -Parent $reseau) 'coupe') 'Tessera'
for ($i = 0; $i -lt 90 -and [System.IO.File]::ReadAllText($journal, $UTF8) -notmatch 'nouveau joignable'; $i++) { Start-Sleep -Seconds 1 }
Verifier ([System.IO.File]::ReadAllText($journal, $UTF8) -match 'nouveau joignable') 'réseau rétabli : vu par le gardien'
Fermer-Gardiens

Remove-Item -LiteralPath $base -Recurse -Force -ErrorAction SilentlyContinue
if ($script:echecs) { Write-Host ($script:echecs.ToString() + ' échec(s)'); exit 1 }
Write-Host 'Tous les essais sont réussis.'
exit 0
