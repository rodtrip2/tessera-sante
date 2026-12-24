# SPDX-License-Identifier: EUPL-1.2
#
# Tessera Santé : installation sur un poste Windows, depuis le dossier réseau de Tessera (24 décembre 2026).
# Usage simple : double-cliquer sur « installer-ce-poste.cmd », dans le dossier réseau qui contient « app ».
#
# Le poste garde sa propre copie de l'application et ouvre toujours cette copie, avec ou sans réseau.
#
# Sans administrateur (-Installer)
#   - dossier commun à toutes les sessions Windows si le poste le permet : C:\Tessera, sinon « Documents publics » ;
#     en dernier recours, une copie par session (%LOCALAPPDATA%\Tessera) ;
#   - démarrage et raccourci communs si le poste le permet, sinon ceux de l'agent (chaque agent lance l'installation
#     une fois) ;
#   - à chaque ouverture de session, puis chaque jour : copie comparée au dossier réseau et mise à jour (-Session).
#     « app » reste modifiable par les agents : tous ses fichiers sont recontrôlés à chaque passage.
#
# Avec un administrateur (-Installer -Administrateur)
#   - C:\Tessera\app en lecture seule pour les agents ; C:\Tessera\data modifiable par les agents (-GroupeAgents) ;
#   - mise à jour par une tâche Windows, sous le compte système du poste (aucun compte ni mot de passe à créer) ;
#     l'ordinateur doit pouvoir lire le dossier réseau, ce que l'installation vérifie ;
#   - la tâche ne copie que l'application : ses propres scripts, rangés dans « Program Files », ne changent que par une
#     nouvelle installation, pour qu'un droit d'écriture sur le dossier réseau ne donne jamais la main sur les postes ;
#   - poste déjà installé sans administrateur : converti. L'application est reprise du réseau, jamais de l'ancienne
#     copie ; les données des anciens dossiers sont réunies par ajout, et un ancien dossier n'est effacé que si chacun
#     de ses fichiers se retrouve à l'identique.
#
# Copie des données sur le poste (-CopieDonnees, facultative) : copie chiffrée tenue à jour par miroir-robocopy.ps1 dans
# la session de l'agent. Postes désignés seulement : accord du délégué à la protection des données, disque chiffré.
#
# Gardien (gardien.ps1, facultatif) : ouvert avec la session si l'administrateur l'a activé dans Tessera (fichier
# « gardien\reglages-gardien.json » du dossier réseau). Il remplace alors les passages ci-dessus ; quitté par l'agent, ils
# reprennent jusqu'à la fin de la session.
#
# -Retirer : enlève Tessera du poste, sans toucher aux données.
# Codes de sortie : 0 = fait ; 1 = dossier réseau inaccessible ; 2 = erreur ou refus. Windows PowerShell 5.1.

param(
  [switch]$Installer,
  [switch]$Administrateur,
  [switch]$Session,
  [switch]$Systeme,
  [switch]$Retirer,
  [switch]$CopieDonnees,
  # Ne rien demander (déploiement par le service informatique)
  [switch]$SansQuestion,
  # Groupe Windows des agents qui peuvent écrire dans « data » (vide = utilisateurs du poste)
  [string]$GroupeAgents = '',
  # Dossier réseau de Tessera (vide = dossier de ce script)
  [string]$Reseau = '',
  # Un seul passage, sans rester en attente (tests)
  [switch]$UneFois,
  # Passage demandé par le gardien lui-même : ne pas l'ouvrir de nouveau
  [switch]$SansGardien
)

$ErrorActionPreference = 'Stop'
$UTF8 = New-Object System.Text.UTF8Encoding($false)
$COMMUN = Join-Path $env:SystemDrive 'Tessera'
$PUBLICS = Join-Path $env:PUBLIC 'Documents\Tessera'
$PROFIL = Join-Path $env:LOCALAPPDATA 'Tessera'
$PROGRAMMES = Join-Path $env:ProgramFiles 'Tessera Sante'
$NOM_TACHE = 'TesseraSante - mise a jour du poste'
$NOM_DEMARRAGE = 'Tessera Sante - mise a jour.lnk'
$NOM_BUREAU = 'Tessera Santé.lnk'
$SCRIPTS = @('installer-poste.ps1', 'copie-locale-outil.ps1', 'miroir-robocopy.ps1', 'gardien.ps1', 'tester-poste.ps1')

# ------------------------------------------------------------------ Outils communs
function Dire([string]$texte) { Write-Host $texte }
function Est-Administrateur {
  $p = New-Object System.Security.Principal.WindowsPrincipal([System.Security.Principal.WindowsIdentity]::GetCurrent())
  return $p.IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)
}
function Chemin-Reseau([string]$chemin) {
  # Lecteur réseau (Z:\Tessera) → \\serveur\partage\Tessera : la lettre n'existe pas pour un autre compte
  if ($chemin -notmatch '^([A-Za-z]):(.*)$') { return $chemin }
  $lettre = $Matches[1]; $reste = $Matches[2]
  try {
    $d = Get-CimInstance -ClassName Win32_LogicalDisk -Filter ("DeviceID='" + $lettre + ":'")
    if ($d -and $d.DriveType -eq 4 -and $d.ProviderName) { return $d.ProviderName.TrimEnd('\') + $reste }
  } catch { }
  return $chemin
}
function Lire-Reglages([string]$dossier) {
  $f = Join-Path $dossier 'poste.json'
  if (-not (Test-Path -LiteralPath $f)) { return $null }
  try { return ([System.IO.File]::ReadAllText($f, $UTF8) | ConvertFrom-Json) } catch { return $null }
}
function Ecrire-Reglages([string]$dossier, [string]$mode) {
  $o = [ordered]@{ mode = $mode; reseau = $Reseau; copieDonnees = [bool]$CopieDonnees; installeLe = (Get-Date -Format 'yyyy-MM-ddTHH:mm:ss') }
  [System.IO.File]::WriteAllText((Join-Path $dossier 'poste.json'), ($o | ConvertTo-Json), $UTF8)
}
function Lire-Coffre([string]$dossier) {
  # Date de création du coffre : elle identifie les données
  $f = Join-Path $dossier 'coffre.json'
  if (-not (Test-Path -LiteralPath $f)) { return '' }
  $m = [regex]::Match([System.IO.File]::ReadAllText($f, $UTF8), '"creeLe"\s*:\s*"([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z)"')
  if ($m.Success) { return $m.Groups[1].Value } else { return 'illisible' }
}
function Est-Lien([string]$chemin) {
  return ((Test-Path -LiteralPath $chemin) -and ((Get-Item -LiteralPath $chemin -Force).Attributes -band [System.IO.FileAttributes]::ReparsePoint))
}
function Contient-Liens([string]$dossier) {
  # Lien vers un autre dossier (jonction, lien symbolique) : jamais suivi par une opération d'administrateur
  if (-not (Test-Path -LiteralPath $dossier)) { return $false }
  if (Est-Lien $dossier) { return $true }
  return [bool](@(& cmd.exe /d /c ('dir /AL /S /B "' + $dossier + '" 2>nul')).Count)
}
function Creer-Raccourci([string]$fichier, [string]$cible, [string]$arguments, [string]$icone, [string]$texte, [int]$fenetre = 1) {
  $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut($fichier)
  $lnk.TargetPath = $cible; $lnk.Arguments = $arguments; $lnk.Description = $texte; $lnk.WindowStyle = $fenetre
  if ($icone) { $lnk.IconLocation = $icone + ',0' }
  $lnk.Save()
}
function Raccourci-Bureau([string]$dossierBureau, [string]$app) {
  $index = Join-Path $app 'index.html'
  $cible = $index; $arguments = ''
  foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles)) {
    $edge = Join-Path $base 'Microsoft\Edge\Application\msedge.exe'
    if (Test-Path -LiteralPath $edge) { $cible = $edge; $arguments = '--app="file:///' + ($index -replace '\\', '/') + '"'; break }
  }
  Creer-Raccourci (Join-Path $dossierBureau $NOM_BUREAU) $cible $arguments (Join-Path $app 'img\icone.ico') 'Tessera Santé'
}
function Raccourci-Demarrage([string]$dossierDemarrage, [string]$script) {
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  # Sans réseau : scripts gardés dans le profil de l'agent à la dernière session ouverte avec le réseau (Garder-Scripts)
  $commande = '-File "' + $script + '" -Session'
  if (-not $script.StartsWith($PROGRAMMES)) {
    $commande = '-Command "$r = ''' + $script.Replace("'", "''") + '''; $l = Join-Path $env:LOCALAPPDATA ''Tessera\outils\installer-poste.ps1''; if (Test-Path -LiteralPath $r) { & $r -Session } elseif (Test-Path -LiteralPath $l) { & $l -Session -Reseau (Split-Path -Parent $r) }"'
  }
  Creer-Raccourci (Join-Path $dossierDemarrage $NOM_DEMARRAGE) $ps ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden ' + $commande) '' 'Tessera Santé : mise à jour de la copie de ce poste' 7
}
function Dossier-Special([string]$nom) { return [Environment]::GetFolderPath($nom, 'Create') }
function Enlever([string]$fichier) { if ($fichier -and (Test-Path -LiteralPath $fichier)) { Remove-Item -LiteralPath $fichier -Force } }
function Mettre-A-Jour([string]$scripts, [string]$racine, [string]$journal) {
  # Copie de l'application, contrôlée fichier par fichier (copie-locale-outil.ps1) ; un seul passage à la fois
  $verrou = $null
  try { $verrou = [System.IO.File]::Open((Join-Path $racine 'mise-a-jour.verrou'), 'OpenOrCreate', 'ReadWrite', 'None') }
  catch { Dire 'Une autre session met déjà ce poste à jour.'; return 0 }
  try {
    & (Join-Path $scripts 'copie-locale-outil.ps1') -Source (Join-Path $Reseau 'app') -Local (Join-Path $racine 'app') -Raccourci '' -Journal $journal | ForEach-Object { Dire $_ }
    return $LASTEXITCODE
  } finally { $verrou.Dispose() }
}
function Dossier-Donnees-Reseau([string]$app) {
  # Dossier fixé dans la page (mettre-a-jour-outil.ps1), sinon « data » à côté de « app » sur le réseau
  $f = Join-Path $app 'index.html'
  if (Test-Path -LiteralPath $f) {
    $m = [regex]::Match([System.IO.File]::ReadAllText($f, $UTF8), '<meta name="tessera-donnees" content="[^"|]*\|([^"]+)">')
    if ($m.Success) { return ($m.Groups[1].Value -replace '&quot;', '"' -replace '&lt;', '<' -replace '&gt;', '>' -replace '&amp;', '&') }
  }
  return (Join-Path $Reseau 'data')
}

# ------------------------------------------------------------------ Installation sans administrateur
function Preparer-Commun([string]$dossier) {
  # Vrai si le dossier existe ou se crée, et si les autres sessions du poste pourront y écrire
  try {
    if (Est-Lien $dossier) { return $false }
    if (-not (Test-Path -LiteralPath $dossier)) {
      New-Item -ItemType Directory -Path $dossier | Out-Null
      # Créateur du dossier : il peut l'ouvrir aux utilisateurs du poste (S-1-5-32-545) sans être administrateur
      & icacls.exe $dossier /grant '*S-1-5-32-545:(OI)(CI)M' /Q | Out-Null
      if ($LASTEXITCODE -ne 0) { Remove-Item -LiteralPath $dossier -Force; return $false }
    }
    $essai = Join-Path $dossier ('essai-' + [guid]::NewGuid().ToString('N'))
    [System.IO.File]::WriteAllText($essai, 'essai'); Remove-Item -LiteralPath $essai -Force
    foreach ($r in (Get-Acl -LiteralPath $dossier).GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])) {
      if ($r.AccessControlType -eq 'Allow' -and @('S-1-1-0', 'S-1-5-11', 'S-1-5-4', 'S-1-5-32-545') -contains $r.IdentityReference.Value -and
          ([int]$r.FileSystemRights -band 0x10116) -eq 0x10116 -and ($r.InheritanceFlags -band [System.Security.AccessControl.InheritanceFlags]::ObjectInherit)) { return $true }
    }
  } catch { }
  return $false
}
function Installer-Sans-Administrateur {
  if (Lire-Reglages $PROGRAMMES) { Dire 'Ce poste est déjà installé par un administrateur : rien à faire. Ouvrir Tessera par le raccourci du bureau.'; return 0 }
  $racine = ''
  foreach ($d in @($COMMUN, $PUBLICS)) { if (Preparer-Commun $d) { $racine = $d; break } }
  $communs = [bool]$racine
  if (-not $racine) { $racine = $PROFIL; if (-not (Test-Path -LiteralPath $racine)) { New-Item -ItemType Directory -Path $racine -Force | Out-Null } }
  $data = Join-Path $racine 'data'
  if (-not (Test-Path -LiteralPath $data)) { New-Item -ItemType Directory -Path $data | Out-Null }
  $code = Mettre-A-Jour $Reseau $racine (Join-Path $racine 'journal-poste.log')
  if ($code -ne 0) { Dire 'Installation interrompue : la copie de l''application n''a pas été faite.'; return $code }
  Ecrire-Reglages $racine 'session'

  $script = Join-Path $Reseau 'installer-poste.ps1'
  $demarrage = $false; $bureau = $false
  if ($communs) {
    try { Raccourci-Demarrage (Dossier-Special 'CommonStartup') $script; $demarrage = $true } catch { }
    try { Raccourci-Bureau (Dossier-Special 'CommonDesktopDirectory') (Join-Path $racine 'app'); $bureau = $true } catch { }
  }
  if ($demarrage) { Enlever (Join-Path (Dossier-Special 'Startup') $NOM_DEMARRAGE) } else { Raccourci-Demarrage (Dossier-Special 'Startup') $script }
  if ($bureau) { Enlever (Join-Path (Dossier-Special 'DesktopDirectory') $NOM_BUREAU) } else { Raccourci-Bureau (Dossier-Special 'DesktopDirectory') (Join-Path $racine 'app') }
  Dire ''
  Dire ('Tessera est installé dans ' + $racine + $(if ($communs) { ', pour toutes les sessions de ce poste.' } else { ', pour cette session Windows seulement.' }))
  Dire $(if ($demarrage -and $bureau) { 'Mise à jour automatique et raccourci : communs à tous les agents.' } else { 'Mise à jour automatique et raccourci : pour cet agent. Chaque agent lance ce fichier une fois dans sa session.' })
  if (-not $communs) { Dire 'ATTENTION : sans réseau, une saisie faite dans une session n''apparaît pas dans celle d''un collègue. Garder la même session ouverte.' }
  if ($CopieDonnees) { Copier-Donnees $Reseau $racine }
  return 0
}

# ------------------------------------------------------------------ À chaque ouverture de session
function Copier-Donnees([string]$scripts, [string]$racine) {
  $data = Join-Path $racine 'data'
  if (-not (Test-Path -LiteralPath $PROFIL)) { New-Item -ItemType Directory -Path $PROFIL -Force | Out-Null }
  try {
    if (-not (Test-Path -LiteralPath $data)) { New-Item -ItemType Directory -Path $data | Out-Null }
    & (Join-Path $scripts 'miroir-robocopy.ps1') -Type local -Principal (Dossier-Donnees-Reseau (Join-Path $racine 'app')) -Secours $data -Journal (Join-Path $PROFIL 'copie-donnees.log') | ForEach-Object { Dire $_ }
    $script:codeDonnees = $LASTEXITCODE
  } catch { Dire ('Copie des données : ' + $_.Exception.Message); $script:codeDonnees = 2 }
}
function Garder-Scripts {
  # Copie des scripts dans le profil de l'agent, pour travailler sans réseau. Rend le dossier à utiliser
  $ici = Join-Path $PROFIL 'outils'
  if (Test-Path -LiteralPath (Join-Path $Reseau 'installer-poste.ps1')) {
    if (-not (Test-Path -LiteralPath $ici)) { New-Item -ItemType Directory -Path $ici -Force | Out-Null }
    # $script: obligatoire : l'appelant a sa propre variable $scripts (PowerShell ne distingue pas les majuscules)
    foreach ($n in $script:SCRIPTS) { $f = Join-Path $Reseau $n; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $ici $n) -Force } }
    # Raccourci d'une version précédente : remplacé
    $lnk = Join-Path (Dossier-Special 'Startup') $NOM_DEMARRAGE
    if (Test-Path -LiteralPath $lnk) { Raccourci-Demarrage (Dossier-Special 'Startup') (Join-Path $Reseau 'installer-poste.ps1') }
  }
  return $ici
}
function Lancer-Gardien([string]$scripts, [string]$racine) {
  # Vrai si le gardien a tenu la session jusqu'à ce que l'agent le quitte ; faux s'il n'est pas activé
  $f = Join-Path $scripts 'gardien.ps1'
  if ($UneFois -or $SansGardien -or -not (Test-Path -LiteralPath $f)) { return $false }
  if (-not (Test-Path -LiteralPath (Join-Path $Reseau 'gardien\reglages-gardien.json')) -and -not (Test-Path -LiteralPath (Join-Path $PROFIL 'gardien\reglages-recus.json'))) { return $false }
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  & $ps -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File $f -Reseau $Reseau -Racine $racine | Out-Null
  return ($LASTEXITCODE -eq 0)
}
function Suivre-Session {
  $admin = Lire-Reglages $PROGRAMMES
  if ($admin) {
    # Poste converti depuis : le démarrage et le raccourci de cet agent sont remplacés par ceux du poste
    Enlever (Join-Path (Dossier-Special 'Startup') $NOM_DEMARRAGE)
    Enlever (Join-Path (Dossier-Special 'DesktopDirectory') $NOM_BUREAU)
    $racine = $COMMUN; $scripts = $PROGRAMMES; $reglages = $admin; $Reseau = $admin.reseau; $script:Reseau = $admin.reseau
  } else {
    $racine = ''
    foreach ($d in @($COMMUN, $PUBLICS, $PROFIL)) { $reglages = Lire-Reglages $d; if ($reglages) { $racine = $d; break } }
    if (-not $racine) { return 0 }
    $scripts = $Reseau
    if (-not $SansGardien) { $scripts = Garder-Scripts }
    elseif ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'copie-locale-outil.ps1'))) { $scripts = $PSScriptRoot }
  }
  $jour = ''; $quitte = $false; $pire = 0
  while ($true) {
    if (-not $quitte) { $quitte = Lancer-Gardien $scripts $racine }
    if (-not $admin -and $jour -ne (Get-Date -Format 'yyyyMMdd') -and (Test-Path -LiteralPath (Join-Path $Reseau 'app\index.html'))) {
      if ((Mettre-A-Jour $scripts $racine (Join-Path $racine 'journal-poste.log')) -eq 0) { $jour = Get-Date -Format 'yyyyMMdd' } else { $pire = 2 }
    } elseif (-not $admin -and $UneFois) { $pire = 1 }
    if ($reglages.copieDonnees) { $script:codeDonnees = 0; Copier-Donnees $scripts $racine; if ($pire -eq 0) { $pire = $(if ($script:codeDonnees -eq 1) { 2 } else { $script:codeDonnees }) } }
    if ($UneFois) { return $pire }
    if ($admin -and -not $reglages.copieDonnees) { return 0 }   # application tenue à jour par la tâche Windows
    Start-Sleep -Seconds 900
  }
}

# ------------------------------------------------------------------ Installation avec un administrateur
function Regler-Droits([string]$dossier, [string[]]$droits) {
  # Droits remplacés (héritage retiré), puis repris par tout le contenu
  & icacls.exe $dossier /inheritance:r /grant:r @droits /Q | Out-Null
  if ($LASTEXITCODE -ne 0) { throw ('droits impossibles à régler sur ' + $dossier) }
  if (Get-ChildItem -LiteralPath $dossier -Force | Select-Object -First 1) {
    & icacls.exe (Join-Path $dossier '*') /reset /T /C /L /Q | Out-Null
    if ($LASTEXITCODE -ne 0) { throw ('droits impossibles à régler dans ' + $dossier) }
  }
}
function Reunir-Donnees([string]$ancien, [string]$data) {
  # Ajout seul : aucun fichier de « data » n'est remplacé. L'ancien dossier n'est effacé que s'il est retrouvé en entier.
  if (-not (Test-Path -LiteralPath $ancien)) { return }
  if (-not (Get-ChildItem -LiteralPath $ancien -Force | Select-Object -First 1)) { return }
  $a = Lire-Coffre $ancien; $b = Lire-Coffre $data
  if (-not $a -or $a -eq 'illisible') { Dire ('  Ancien dossier sans coffre lisible, laissé en place : ' + $ancien); return }
  if ($b -and $a -ne $b) { Dire ('  Autres données, laissées en place : ' + $ancien); return }
  & robocopy.exe $ancien $data /E /XC /XN /XO /XJ /COPY:DAT /DCOPY:T /R:2 /W:2 /NP /NDL /NFL /NJH /NJS | Out-Null
  if ($LASTEXITCODE -ge 8) { Dire ('  Copie incomplète, ancien dossier gardé : ' + $ancien); return }
  $ecarts = 0; $n = 0
  foreach ($f in (Get-ChildItem -LiteralPath $ancien -Recurse -File -Force)) {
    $n++; $c = Join-Path $data $f.FullName.Substring($ancien.TrimEnd('\').Length + 1)
    if (-not (Test-Path -LiteralPath $c) -or (Get-FileHash -LiteralPath $c).Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash) { $ecarts++ }
  }
  if ($ecarts) { Dire ('  Réuni : ' + $ancien + ' (' + $n + ' fichiers, dont ' + $ecarts + ' existant dans une autre version : ancien dossier gardé).') }
  else { Remove-Item -LiteralPath $ancien -Recurse -Force; Dire ('  Réuni puis effacé : ' + $ancien + ' (' + $n + ' fichiers retrouvés à l''identique).') }
}
function Installer-Avec-Administrateur {
  if (-not (Est-Administrateur)) {
    Dire 'Windows va demander un compte administrateur du poste. Tessera ne voit pas son mot de passe.'
    $l = '-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $Reseau 'installer-poste.ps1') + '" -Installer -Administrateur -Reseau "' + $Reseau + '"'
    if ($CopieDonnees) { $l += ' -CopieDonnees' }
    if ($GroupeAgents) { $l += ' -GroupeAgents "' + $GroupeAgents + '"' }
    try { $p = Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList $l -Verb RunAs -Wait -PassThru }
    catch { Dire 'Installation administrateur refusée ou annulée : rien n''a été changé.'; return 2 }
    return $p.ExitCode
  }
  if (-not (Test-Path -LiteralPath (Join-Path $Reseau 'app\index.html'))) { Dire ('Ce compte administrateur ne peut pas lire ' + $Reseau + '. Utiliser un compte du domaine administrateur du poste.'); return 1 }
  $app = Join-Path $COMMUN 'app'; $data = Join-Path $COMMUN 'data'
  if (Contient-Liens $COMMUN) { Dire ('ARRÊT : ' + $COMMUN + ' est ou contient un lien vers un autre dossier. À vérifier et à retirer avant l''installation.'); return 2 }
  $agents = '*S-1-5-32-545'
  if ($GroupeAgents) {
    try { $agents = '*' + (New-Object System.Security.Principal.NTAccount($GroupeAgents)).Translate([System.Security.Principal.SecurityIdentifier]).Value }
    catch { Dire ('ARRÊT : groupe inconnu (' + $GroupeAgents + ').'); return 2 }
  }
  $systeme = '*S-1-5-18:(OI)(CI)F'; $admins = '*S-1-5-32-544:(OI)(CI)F'

  # 1. Dossier du poste repris par les administrateurs, puis droits posés
  $avant = Test-Path -LiteralPath (Join-Path $COMMUN 'poste.json')
  if (-not (Test-Path -LiteralPath $COMMUN)) { New-Item -ItemType Directory -Path $COMMUN | Out-Null }
  if (-not (Test-Path -LiteralPath $data)) { New-Item -ItemType Directory -Path $data | Out-Null }
  & icacls.exe $COMMUN /setowner '*S-1-5-32-544' /T /C /L /Q | Out-Null
  if ($LASTEXITCODE -ne 0) { throw ('impossible de reprendre ' + $COMMUN) }
  Regler-Droits $COMMUN @($systeme, $admins, '*S-1-5-32-545:(OI)(CI)RX')
  Regler-Droits $data @($systeme, $admins, ($agents + ':(OI)(CI)M'))
  if (Contient-Liens $COMMUN) { Dire ('ARRÊT : un lien vers un autre dossier vient d''être ajouté dans ' + $COMMUN + '.'); return 2 }
  if ($avant) { Dire 'Installation sans administrateur trouvée : conversion du poste.' }

  # 2. Application reprise du réseau : une ancienne copie, modifiable par les agents, n'est jamais gardée
  foreach ($d in @($app, ($app + '.nouveau'), ($app + '.ancien'))) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
  Enlever (Join-Path $COMMUN 'poste.json')
  if (-not (Test-Path -LiteralPath $PROGRAMMES)) { New-Item -ItemType Directory -Path $PROGRAMMES | Out-Null }
  foreach ($n in $SCRIPTS) { Copy-Item -LiteralPath (Join-Path $Reseau $n) -Destination (Join-Path $PROGRAMMES $n) -Force }
  $journal = Join-Path $COMMUN 'journal-poste.log'
  $code = Mettre-A-Jour $PROGRAMMES $COMMUN $journal
  if ($code -ne 0) { Dire 'Installation interrompue : la copie de l''application n''a pas été faite.'; return $code }
  Ecrire-Reglages $PROGRAMMES 'administrateur'

  # 3. Tâche de mise à jour, sous le compte système du poste
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $action = New-ScheduledTaskAction -Execute $ps -Argument ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $PROGRAMMES 'installer-poste.ps1') + '" -Systeme')
  $quand = @((New-ScheduledTaskTrigger -AtStartup), (New-ScheduledTaskTrigger -AtLogOn), (New-ScheduledTaskTrigger -Daily -At '12:30'))
  $quand[0].Delay = 'PT2M'
  $options = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
  Register-ScheduledTask -TaskName $NOM_TACHE -Action $action -Trigger $quand -Settings $options -Principal (New-ScheduledTaskPrincipal -UserId 'S-1-5-18' -LogonType ServiceAccount) -Description 'Tessera Santé : copie contrôlée de l''application depuis le dossier réseau.' -Force | Out-Null

  # 4. Raccourcis du poste, à la place de ceux des agents
  Raccourci-Bureau (Dossier-Special 'CommonDesktopDirectory') $app
  Raccourci-Demarrage (Dossier-Special 'CommonStartup') (Join-Path $PROGRAMMES 'installer-poste.ps1')   # copie des données et gardien
  $profils = @(Get-ChildItem -LiteralPath (Split-Path -Parent $env:PUBLIC) -Directory -Force | Where-Object { -not ($_.Attributes -band [System.IO.FileAttributes]::ReparsePoint) })
  foreach ($p in $profils) {
    Enlever (Join-Path $p.FullName ('AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\' + $NOM_DEMARRAGE))
    if ($p.FullName -ne $env:PUBLIC) { Enlever (Join-Path $p.FullName ('Desktop\' + $NOM_BUREAU)) }
  }

  # 5. Anciennes copies des données
  $anciens = @(@($PUBLICS) + @($profils | ForEach-Object { Join-Path $_.FullName 'AppData\Local\Tessera' }) | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'data') })
  $avecLiens = @($anciens | Where-Object { Contient-Liens $_ })
  foreach ($r in $avecLiens) { Dire ('Ancien dossier laissé en place, il contient un lien vers un autre dossier : ' + $r) }
  $anciens = @($anciens | Where-Object { $avecLiens -notcontains $_ })
  if ($anciens.Count) {
    Dire 'Anciennes copies des données de ce poste :'
    # La copie au coffre le plus récent d'abord : son coffre est gardé
    foreach ($r in @($anciens | Sort-Object { $c = Join-Path $_ 'data\coffre.json'; if (Test-Path -LiteralPath $c) { (Get-Item -LiteralPath $c).LastWriteTimeUtc } else { [datetime]::MinValue } } -Descending)) {
      Reunir-Donnees (Join-Path $r 'data') $data
      foreach ($d in @('app', 'app.nouveau', 'app.ancien')) { $x = Join-Path $r $d; if ((Test-Path -LiteralPath $x) -and -not (Est-Lien $x)) { Remove-Item -LiteralPath $x -Recurse -Force } }
      Enlever (Join-Path $r 'poste.json')
    }
    Regler-Droits $data @($systeme, $admins, ($agents + ':(OI)(CI)M'))
  }

  # 6. L'ordinateur lui-même lit-il le dossier réseau ? La tâche est lancée une fois.
  $temoin = Join-Path $PROGRAMMES 'dernier-passage.txt'
  Enlever $temoin
  Start-ScheduledTask -TaskName $NOM_TACHE
  for ($i = 0; $i -lt 90 -and -not (Test-Path -LiteralPath $temoin); $i++) { Start-Sleep -Seconds 1 }
  $lu = $(if (Test-Path -LiteralPath $temoin) { [System.IO.File]::ReadAllText($temoin, $UTF8).Trim() } else { '' })
  Dire ''
  Dire ('Tessera est installé dans ' + $COMMUN + ' pour tous les agents du poste, en lecture seule.')
  if ($lu -eq '0') { Dire 'Mise à jour automatique : essayée avec succès.' }
  else { Dire ('ATTENTION : la mise à jour automatique n''a pas pu lire ' + $Reseau + '. Le service informatique doit donner à l''ordinateur ' + $env:USERDOMAIN + '\' + $env:COMPUTERNAME + '$ (ou aux ordinateurs du domaine) le droit de lire ce dossier. La copie installée fonctionne.') }
  if (-not $GroupeAgents) { Dire ('Le dossier ' + $data + ' est modifiable par tous les utilisateurs du poste ; -GroupeAgents le réserve à un groupe.') }
  return 0
}

# ------------------------------------------------------------------ Retrait
function Retirer-Poste {
  $admin = Lire-Reglages $PROGRAMMES
  if ($admin -and -not (Est-Administrateur)) {
    try { $p = Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $PROGRAMMES 'installer-poste.ps1') + '" -Retirer') -Verb RunAs -Wait -PassThru; return $p.ExitCode }
    catch { Dire 'Retrait refusé ou annulé : rien n''a été changé.'; return 2 }
  }
  if ($admin) { Unregister-ScheduledTask -TaskName $NOM_TACHE -Confirm:$false -ErrorAction SilentlyContinue }
  foreach ($d in @('Startup', 'CommonStartup')) { try { Enlever (Join-Path (Dossier-Special $d) $NOM_DEMARRAGE) } catch { } }
  foreach ($d in @('DesktopDirectory', 'CommonDesktopDirectory')) { try { Enlever (Join-Path (Dossier-Special $d) $NOM_BUREAU) } catch { } }
  foreach ($r in @($COMMUN, $PUBLICS, $PROFIL)) {
    if ((Est-Lien $r) -or -not ((Lire-Reglages $r) -or ($admin -and $r -eq $COMMUN))) { continue }
    foreach ($d in @('app', 'app.nouveau', 'app.ancien')) { $x = Join-Path $r $d; if ((Test-Path -LiteralPath $x) -and -not (Est-Lien $x)) { Remove-Item -LiteralPath $x -Recurse -Force } }
    foreach ($f in @('poste.json', 'mise-a-jour.verrou')) { Enlever (Join-Path $r $f) }
    if (Test-Path -LiteralPath (Join-Path $r 'data')) { Dire ('Données laissées en place : ' + (Join-Path $r 'data')) }
  }
  $outils = Join-Path $PROFIL 'outils'
  if ((Test-Path -LiteralPath $outils) -and -not (Est-Lien $outils)) { foreach ($n in $SCRIPTS) { Enlever (Join-Path $outils $n) } }
  if ($admin) { Remove-Item -LiteralPath $PROGRAMMES -Recurse -Force }
  Dire 'Tessera est retiré de ce poste.'
  return 0
}

# ------------------------------------------------------------------ Lancement
$code = 2
try {
  if ($Systeme) {
    # Tâche du compte système : l'application seulement ; résultat noté pour l'installation
    $o = Lire-Reglages $PROGRAMMES
    if ($o) {
      $Reseau = $o.reseau
      $code = Mettre-A-Jour $PROGRAMMES $COMMUN (Join-Path $COMMUN 'journal-poste.log')
      [System.IO.File]::WriteAllText((Join-Path $PROGRAMMES 'dernier-passage.txt'), [string]$code, $UTF8)
    }
    exit $code
  }
  if (-not $Reseau) { $Reseau = $PSScriptRoot }
  $Reseau = (Chemin-Reseau $Reseau.TrimEnd('\'))
  if ($Session) { exit (Suivre-Session) }
  if ($Retirer) { $code = Retirer-Poste }
  elseif ($Installer) {
    if (-not (Test-Path -LiteralPath (Join-Path $Reseau 'app\index.html'))) { Dire ('Aucune application dans ' + (Join-Path $Reseau 'app') + ' : lancer ce fichier depuis le dossier réseau de Tessera.'); exit 1 }
    if (-not $CopieDonnees -and -not $SansQuestion -and -not (Est-Administrateur)) {
      Dire 'Garder aussi une copie chiffrée des données sur ce poste, pour travailler sans réseau ?'
      Dire 'À réserver aux postes désignés (accord du délégué à la protection des données, disque chiffré).'
      if ((Read-Host 'Taper O pour accepter, Entrée pour refuser') -match '^[oOyY]') { $CopieDonnees = [switch]$true }
    }
    if ($Administrateur) { $code = Installer-Avec-Administrateur } else { $code = Installer-Sans-Administrateur }
  } else { Dire 'Lancer « installer-ce-poste.cmd », ou ce script avec -Installer, -Installer -Administrateur ou -Retirer.' }
} catch { Dire ('ERREUR : ' + $_.Exception.Message); $code = 2 }
if ($Administrateur -and -not $SansQuestion -and (Est-Administrateur)) { Read-Host 'Appuyer sur Entrée pour fermer' | Out-Null }
exit $code
