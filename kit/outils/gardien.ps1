# SPDX-License-Identifier: EUPL-1.2
#
# Tessera Santé : gardien d'un poste Windows (24 décembre 2026). Facultatif : Tessera fonctionne sans lui.
# Une fenêtre et une icône près de l'horloge montrent l'état des copies, préviennent en cas d'anomalie et font seules :
#   - la copie locale du poste (application, et données si le poste est désigné) : installer-poste.ps1 -Session -UneFois ;
#   - la copie de secours vers un autre dossier du réseau : miroir-robocopy.ps1, un seul poste à chaque échéance ;
#   - le contrôle d'intégrité, sans aucune clé : le gardien ne lit ni les patients ni les saisies ;
#   - sans réseau, le transport des saisies entre les postes du service, par un dossier relais ou une clé USB navette. Il
#     remplit et vide « data\echange-gardien » ; Tessera, ouvert sur la copie du poste, y dépose ses saisies et vérifie
#     avec ses clés celles qui arrivent. Ajout seul ; un support qui contient autre chose est refusé en entier ;
#   - la copie complète (application, outils, données chiffrées, sans les exports) sur deux clés USB en alternance, pour
#     reconstituer Tessera si le réseau et les postes sont perdus. Désactivée tant que l'administrateur ne l'active pas ;
#   - sur le poste qui reçoit la sauvegarde du dossier patient informatisé (DPI), une copie chiffrée de cette sauvegarde
#     dans « data\sauvegarde-dpi ». L'original est seulement lu : jamais modifié, déplacé ni supprimé. Le gardien n'a que
#     la partie publique d'une clé : il chiffre, il ne peut pas relire. Désactivée tant que l'administrateur ne l'active pas.
#
# Réglages communs : « gardien\reglages-gardien.json », à côté de « app », enregistré par l'administrateur depuis Tessera.
# Ce dossier doit être en lecture seule pour les agents (droits Windows du partage). Sans ce fichier, ou s'il porte
# « actif : false », le gardien ne se lance pas. Réseau coupé : les derniers réglages reçus restent appliqués.
# Lancé à l'ouverture de session par installer-poste.ps1 -Session. Aucun droit d'administrateur, aucune connexion Internet.
# Fichiers de l'agent : %LOCALAPPDATA%\Tessera\gardien (état, journal, choix de notification).
# Codes de sortie : 0 = quitté par l'agent, ou passage fait ; 1 = réseau inaccessible ; 2 = erreur ; 3 = anomalie ou copie
# suspendue ; 4 = copie déjà faite ou en cours sur un autre poste ; 5 = gardien non activé ou fenêtre impossible.
# Windows PowerShell 5.1.

param(
  # Dossier réseau de Tessera (celui qui contient « app »)
  [Parameter(Mandatory = $true)][string]$Reseau,
  # Dossier de Tessera sur ce poste
  [Parameter(Mandatory = $true)][string]$Racine,
  # Une seule action, sans fenêtre (utilisé par la fenêtre elle-même)
  [ValidateSet('', 'reglages', 'locale', 'secours', 'integrite', 'relais', 'navette', 'preparer', 'usb', 'preparer-a', 'preparer-b', 'dpi')][string]$Action = '',
  # Copie de secours demandée par l'agent : faite même si l'échéance n'est pas atteinte
  [switch]$Maintenant,
  # Clé USB à échanger ou à préparer (ex. E:)
  [string]$Cle = '',
  # Un passage de chaque action, sans fenêtre (tests)
  [switch]$UneFois,
  # Enregistre une image de chaque page dans ce dossier, puis quitte (tests)
  [string]$Captures = ''
)

$ErrorActionPreference = 'Stop'
$UTF8 = New-Object System.Text.UTF8Encoding($false)
$VERSION = '0.4.0'
$DOSSIER = Join-Path $env:LOCALAPPDATA 'Tessera\gardien'
$F_ETAT = Join-Path $DOSSIER 'etat.json'; $F_JOURNAL = Join-Path $DOSSIER 'journal.txt'
$F_COMMUNS = Join-Path $DOSSIER 'reglages-recus.json'; $F_CHOIX = Join-Path $DOSSIER 'choix.json'
$PROGRAMMES = Join-Path $env:ProgramFiles 'Tessera Sante'
$PARTAGES = Join-Path $Reseau 'gardien\reglages-gardien.json'
$NOMS = [ordered]@{ locale = 'Copie locale'; secours = 'Copie de secours'; integrite = 'Intégrité des données' }
$ECHANGES = [ordered]@{ relais = 'Dossier relais'; navette = 'Clé navette' }; $TOUTES = @($NOMS.Keys) + @($ECHANGES.Keys) + @('usb', 'dpi')
if (-not (Test-Path -LiteralPath $DOSSIER)) { New-Item -ItemType Directory -Path $DOSSIER -Force | Out-Null }

# ------------------------------------------------------------------ Fichiers et réglages
function Lire-Json([string]$fichier) {
  if (-not (Test-Path -LiteralPath $fichier)) { return $null }
  try { return ([System.IO.File]::ReadAllText($fichier, $UTF8) | ConvertFrom-Json) } catch { return $null }
}
function Ecrire-Json([string]$fichier, $objet) { [System.IO.File]::WriteAllText($fichier, ($objet | ConvertTo-Json -Depth 6), $UTF8) }
function Noter([string]$action, [string]$texte) {
  if ((Test-Path -LiteralPath $F_JOURNAL) -and (Get-Item -LiteralPath $F_JOURNAL).Length -gt 1MB) { Move-Item -LiteralPath $F_JOURNAL -Destination ($F_JOURNAL + '.ancien') -Force }
  [System.IO.File]::AppendAllText($F_JOURNAL, ((Get-Date -Format 'dd/MM/yyyy HH:mm') + "`t" + $action + "`t" + ($texte -replace '[\r\n\t]+', ' ') + "`r`n"), $UTF8)
}
function Nom-Action([string]$quoi) {
  if ($quoi -eq 'usb') { return 'Clé USB' }
  if ($quoi -eq 'dpi') { return 'Sauvegarde du DPI' }
  if ($ECHANGES.Contains($quoi)) { return $ECHANGES[$quoi] }
  return $NOMS[$quoi]
}
function Nombre($valeur, [int]$defaut, [int]$min, [int]$max) {
  $n = 0
  if ($null -ne $valeur -and [int]::TryParse([string]$valeur, [ref]$n) -and $n -ge $min -and $n -le $max) { return $n }
  return $defaut
}
function Chemin-Valide([string]$c) {
  if ($c -match '^(\\\\[^\\/:*?"<>|]+\\|[A-Za-z]:\\)[^/:*?"<>|]+$' -and $c -notmatch '(^|\\)\.\.?(\\|$)') { return $c.TrimEnd('\') }
  return ''
}
function Sources-Dpi($l) {
  # Dossiers de sauvegarde du DPI reçus par CE poste : service, dossier d'origine, sous-dossier de rangement
  return @($l | Where-Object { $_ -and [string]$_.poste -eq $env:COMPUTERNAME -and [string]$_.service -and (Chemin-Valide ([string]$_.dossier)) -and [string]$_.rangement -match '^[A-Za-z0-9_-]{1,122}$' } | ForEach-Object { @{ service = [string]$_.service; dossier = (Chemin-Valide ([string]$_.dossier)); rangement = [string]$_.rangement } })
}
function Normaliser($o) {
  # Réglages communs contrôlés : une valeur inattendue reprend la valeur par défaut, un chemin inattendu est ignoré
  if ($null -eq $o -or $o.format -ne 'tessera-gardien' -or $o.v -ne 1) { return $null }
  $f = $o.frequences; $s = $o.secours; $e = $o.echanges; $u = $o.usb; $d = $o.dpi
  $exports = 'exports'
  if ([string]$o.exports -match '^[^\\/:*?"<>|]+([\\/][^\\/:*?"<>|]+)*$' -and [string]$o.exports -notmatch '(^|[\\/])\.\.?([\\/]|$)') { $exports = ([string]$o.exports).Replace('/', '\') }
  return [pscustomobject]@{
    actif = ($o.actif -eq $true); enregistreLe = [string]$o.enregistreLe; exports = $exports
    locale = (Nombre $f.locale 30 5 1440); secours = (Nombre $f.secours 15 5 1440); integrite = (Nombre $f.integrite 60 5 1440)
    chemin = (Chemin-Valide ([string]$s.chemin)); seuil = (Nombre $s.seuil 20 1 1000)
    relais = (Chemin-Valide ([string]$e.relais)); navette = ($e.navette -eq $true); delai = (Nombre $e.delai 2 0 60); echange = (Nombre $e.frequence 2 1 60)
    usb = ($u.actif -eq $true); usbDelai = (Nombre $u.delai 72 1 720); usbFrequence = (Nombre $u.frequence 240 30 1440); usbChiffree = ($u.chiffree -eq $true)
    usbCles = @($u.cles | Where-Object { [string]$_ -match '^[0-9A-Fa-f]{8}$' } | ForEach-Object { ([string]$_).ToUpperInvariant() })
    dpiActif = ($d.actif -eq $true -and [string]$d.cle.publique -match '^[A-Za-z0-9+/]{87}=$'); dpiCle = [string]$d.cle.publique; dpiGeneration = (Nombre $d.cle.g 0 1 1000000); dpiSources = @(Sources-Dpi $d.sources)
    dpi = (Nombre $d.frequence 60 15 1440); dpiGarde = (Nombre $d.garde 7 1 30); dpiDelai = (Nombre $d.delai 36 0 720)
    cles = @($e.cles | Where-Object { [string]$_ -match '^[0-9A-Fa-f]{8}$' } | ForEach-Object { ([string]$_).ToUpperInvariant() })
  }
}
function Reseau-Present { return (Test-Path -LiteralPath (Join-Path $Reseau 'app\index.html')) }
function Lire-Communs {
  if (-not (Reseau-Present)) { return (Normaliser (Lire-Json $F_COMMUNS)) }
  if (-not (Test-Path -LiteralPath $PARTAGES)) { if (Test-Path -LiteralPath $F_COMMUNS) { Remove-Item -LiteralPath $F_COMMUNS -Force }; return $null }
  $r = Normaliser (Lire-Json $PARTAGES)
  if ($null -eq $r) { return (Normaliser (Lire-Json $F_COMMUNS)) }   # fichier en cours d'écriture ou abîmé : derniers réglages reçus
  [System.IO.File]::WriteAllText($F_COMMUNS, [System.IO.File]::ReadAllText($PARTAGES, $UTF8), $UTF8)
  return $r
}
function Reglages-Modifiables {
  # Vrai si cette session Windows peut modifier les réglages communs (ouverture en écriture, sans rien écrire)
  try { $x = [System.IO.File]::Open($PARTAGES, 'Open', 'Write', 'ReadWrite'); $x.Dispose(); return $true } catch { return $false }
}
function Dossier-Donnees {
  # Dossier fixé dans la page (mettre-a-jour-outil.ps1), sinon « data » à côté de « app » sur le réseau
  $f = Join-Path $Racine 'app\index.html'
  if (Test-Path -LiteralPath $f) {
    $m = [regex]::Match([System.IO.File]::ReadAllText($f, $UTF8), '<meta name="tessera-donnees" content="[^"|]*\|([^"]+)">')
    if ($m.Success) { return ($m.Groups[1].Value -replace '&quot;', '"' -replace '&lt;', '<' -replace '&gt;', '>' -replace '&amp;', '&') }
  }
  return (Join-Path $Reseau 'data')
}
function Version-App([string]$app) {
  $f = Join-Path $app 'EMPREINTES-SHA256.txt'
  if (-not (Test-Path -LiteralPath $f)) { return '' }
  $m = [regex]::Match([string](Get-Content -LiteralPath $f -TotalCount 1 -Encoding UTF8), '\d+\.\d+\.\d+')
  if ($m.Success) { return $m.Value } else { return '' }
}
function En-Date($valeur) {
  # Date écrite par Tessera ou un script ; ConvertFrom-Json rend un texte (5.1) ou une date
  if ($valeur -is [datetime]) { return $valeur.ToLocalTime() }
  $d = [datetime]::MinValue
  if ($valeur -and [datetime]::TryParse([string]$valeur, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind, [ref]$d)) { return $d.ToLocalTime() }
  return $null
}
function Copie-Donnees-Voulue {
  foreach ($d in @($PROGRAMMES, $Racine)) { $p = Lire-Json (Join-Path $d 'poste.json'); if ($p) { return ($p.copieDonnees -eq $true) } }
  return $false
}

# ------------------------------------------------------------------ Actions (sans fenêtre)
function Resultat([int]$code, [string]$texte, $anomalies = @(), [string]$faite = '') {
  return [pscustomobject]@{ code = $code; texte = $texte; anomalies = @($anomalies); faite = $faite }
}
function Lancer-Script([string]$nom, [string[]]$parametres) {
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $s = & $ps -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot $nom) @parametres 2>&1 | Out-String
  return [pscustomobject]@{ Code = $LASTEXITCODE; Texte = $s }
}
function Faire-Locale {
  $poste = Lire-Json (Join-Path $PROGRAMMES 'poste.json')
  if ($poste) {
    # Poste installé par un administrateur : l'application est mise à jour par la tâche Windows, le gardien la surveille
    $temoin = Join-Path $PROGRAMMES 'dernier-passage.txt'; $quand = $null; $ok = $false
    if (Test-Path -LiteralPath $temoin) { $quand = (Get-Item -LiteralPath $temoin).LastWriteTime; $ok = [System.IO.File]::ReadAllText($temoin, $UTF8).Trim() -eq '0' }
    if (-not $ok -or ((Get-Date) - $quand).TotalDays -gt 3) { return (Resultat 3 'La tâche Windows de mise à jour n''a pas abouti récemment : la version déjà présente reste utilisée.' @('Mise à jour du poste : la tâche Windows n''a pas abouti récemment.')) }
    if (-not $poste.copieDonnees) { return (Resultat 0 ('Tessera ' + (Version-App (Join-Path $Racine 'app')) + ', mis à jour par la tâche Windows du poste (' + $quand.ToString('dd/MM HH:mm') + ').')) }
  }
  $avant = Version-App (Join-Path $Racine 'app')
  $r = Lancer-Script 'installer-poste.ps1' @('-Session', '-UneFois', '-SansGardien', '-Reseau', $Reseau)
  $apres = Version-App (Join-Path $Racine 'app')
  if ($r.Code -eq 1) { return (Resultat 1 'Dossier réseau injoignable : la copie du poste reste utilisée, nouvel essai au retour du réseau.') }
  if ($r.Code -eq 3) { return (Resultat 3 'Des saisies existantes ont changé dans le dossier principal : la copie du poste garde les bonnes versions.' @('Copie locale : des saisies existantes ont changé dans le dossier principal.')) }
  if ($r.Code -ne 0) { return (Resultat 2 'Copie de l''application ou des données non faite : ce qui est déjà sur le poste reste utilisé. Détail dans journal-poste.log et copie-donnees.log.' @('Copie locale en échec.')) }
  $t = 'Tessera ' + $apres + ' contrôlé sur ce poste'
  if ($avant -and $apres -ne $avant) { $t = 'Tessera ' + $apres + ' installé à la place de la ' + $avant }
  if ($r.Texte -match '(\d+) fichier\(s\) modifi') { $t += ' ; ' + $Matches[1] + ' fichier(s) modifié(s) sur le poste, remplacé(s)' }
  if (Copie-Donnees-Voulue) { $t += ' ; données à jour' }
  return (Resultat 0 ($t + '.'))
}
function Faire-Secours($communs) {
  if (-not $communs.chemin) { return (Resultat 0 'Aucun dossier de secours dans les réglages communs.') }
  $principal = Dossier-Donnees
  if (-not (Test-Path -LiteralPath (Join-Path $principal 'coffre.json'))) { return (Resultat 1 'Dossier principal injoignable : nouvel essai au retour du réseau.') }
  if (-not (Test-Path -LiteralPath $communs.chemin)) { return (Resultat 1 'Dossier de secours injoignable.' @('Copie de secours : dossier de secours injoignable.')) }
  # Un seul poste à la fois : verrou tenu pendant la copie, libéré même si le poste s'arrête
  # (dossier « tri-copies », que les copies laissent de côté)
  $verrou = $null; $dossierVerrou = Join-Path $principal 'tri-copies'; $fichierVerrou = Join-Path $dossierVerrou 'gardien.verrou'
  try {
    [void][System.IO.Directory]::CreateDirectory($dossierVerrou)
    $verrou = New-Object System.IO.FileStream($fichierVerrou, [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None, 16, [System.IO.FileOptions]::DeleteOnClose)
  } catch {
    if ([System.IO.File]::Exists($fichierVerrou)) { return (Resultat 4 'Copie en cours sur un autre poste.') }
    return (Resultat 2 'Cette session Windows ne peut pas écrire dans le dossier principal : copie non faite.' @('Copie de secours : écriture refusée dans le dossier principal.'))
  }
  try {
    $e = Lire-Json (Join-Path $communs.chemin 'miroir-etat.json')
    if ($e -and $e.role -eq 'secours') {
      $d = En-Date $e.derniere
      if ($d -and ((Get-Date) - $d).TotalMinutes -ge 0 -and ((Get-Date) - $d).TotalMinutes -lt $(if ($Maintenant) { 1 } else { $communs.secours - 1 })) { return (Resultat 4 ('Déjà faite à ' + $d.ToString('HH:mm') + ' par ' + $e.poste + '.') @() $d.ToString('s')) }
    }
    $r = Lancer-Script 'miroir-robocopy.ps1' @('-Principal', $principal, '-Secours', $communs.chemin, '-Exports', $communs.exports, '-Seuil', [string]$communs.seuil, '-Journal', (Join-Path $DOSSIER 'copie-secours.log'))
  } finally { $verrou.Dispose() }
  $n = 0; if ($r.Texte -match '(\d+) saisie\(s\) existante\(s\) chang') { $n = [int]$Matches[1] }
  if ($r.Code -eq 3) { return (Resultat 3 ('Suspendue : ' + $n + ' saisies existantes ont changé dans le dossier principal. Le secours garde les bonnes versions.') @('Copie de secours suspendue : ' + $n + ' saisies existantes ont changé dans le dossier principal.')) }
  if ($r.Code -ne 0) { return (Resultat 2 'Copie non faite. Détail dans copie-secours.log.' @('Copie de secours en échec.')) }
  if ($n) { return (Resultat 3 ('Faite par ce poste ; ' + $n + ' saisie(s) changée(s) non recopiée(s).') @($n.ToString() + ' saisie(s) existante(s) ont changé dans le dossier principal.')) }
  return (Resultat 0 'Faite par ce poste.')
}
function Dossiers-Saisies([string]$racineDonnees) {
  $l = @('evenements', 'pieces', 'socle\evenements', 'socle\pieces'); $m = Join-Path $racineDonnees 'modules'
  if (Test-Path -LiteralPath $m) { foreach ($d in Get-ChildItem -LiteralPath $m -Directory) { $l += @(('modules\' + $d.Name + '\evenements'), ('modules\' + $d.Name + '\pieces')) } }
  return @($l | Where-Object { Test-Path -LiteralPath (Join-Path $racineDonnees $_) })
}
function Lister-Saisies([string]$racineDonnees, $inconnus) {
  # Noms seulement, rien n'est ouvert ; un fichier qui n'a pas la forme d'une saisie est ajouté à $inconnus
  $noms = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($d in (Dossiers-Saisies $racineDonnees)) {
    foreach ($f in [System.IO.Directory]::EnumerateFiles((Join-Path $racineDonnees $d), '*', [System.IO.SearchOption]::AllDirectories)) {
      $n = [System.IO.Path]::GetFileName($f)
      if ($n -match '^[\w.@-]{4,200}\.enc$') { if ($d -like '*evenements') { [void]$noms.Add($n) } }
      elseif ($n -notlike '*.crswap' -and $null -ne $inconnus) { $inconnus.Add($n) }
    }
  }
  return ,$noms
}
function Faire-Integrite($communs) {
  $ano = @(); $faits = @()
  # 1. Application de ce poste, comparée à ses empreintes (index.html, qui peut être adapté, est contrôlé par la copie locale)
  $app = Join-Path $Racine 'app'; $liste = Join-Path $app 'EMPREINTES-SHA256.txt'
  if (Test-Path -LiteralPath $liste) {
    $n = 0; $mauvais = @()
    foreach ($x in (Get-Content -LiteralPath $liste -Encoding UTF8 | Where-Object { $_ -match '^[0-9A-F]{64}\s+app/' })) {
      $rel = $x.Substring(64).Trim() -replace '^app/', ''
      if ($rel -eq 'index.html') { continue }
      $n++; $f = Join-Path $app ($rel -replace '/', '\')
      if (-not (Test-Path -LiteralPath $f -PathType Leaf) -or (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $x.Substring(0, 64)) { $mauvais += $rel }
    }
    if ($mauvais.Count) { $ano += ('Application : ' + $mauvais.Count + ' fichier(s) modifié(s) sur ce poste (' + (($mauvais | Select-Object -First 3) -join ', ') + '). La copie locale les remplace.') } else { $faits += ('application conforme (' + $n + ' fichiers)') }
  }
  $data = Dossier-Donnees
  if (-not (Test-Path -LiteralPath $data)) { return (Resultat $(if ($ano.Count) { 3 } else { 1 }) 'Dossier principal injoignable : données non contrôlées.' $ano) }
  # 2. Coffre : lisible, mêmes données, jamais de retour à une version plus ancienne
  $vu = Lire-Json (Join-Path $DOSSIER 'coffre-vu.json'); $cree = ''; $rev = 0
  # Lu comme un texte : seules la date de création et la version comptent
  try {
    $t = [System.IO.File]::ReadAllText((Join-Path $data 'coffre.json'), $UTF8).Trim()
    if ($t.StartsWith('{') -and $t.EndsWith('}')) {
      $cree = [regex]::Match($t, '"creeLe"\s*:\s*"([^"]+)"').Groups[1].Value
      $m = [regex]::Match($t, '(?m)^ "rev"\s*:\s*(\d+)'); if ($m.Success) { $rev = [int]$m.Groups[1].Value }
    }
  } catch { $cree = '' }
  if (-not $cree) { $ano += 'Coffre absent ou illisible dans le dossier principal.' }
  else {
    if ($vu -and [string]$vu.cree -ne ('c' + $cree)) { $ano += 'Le dossier principal contient d''autres données que lors du contrôle précédent.' }
    elseif ($vu -and $rev -lt [int]$vu.rev) { $ano += ('Coffre revenu en arrière (version ' + $rev + ', déjà vue : ' + $vu.rev + ').') }
    else { Ecrire-Json (Join-Path $DOSSIER 'coffre-vu.json') ([ordered]@{ cree = 'c' + $cree; rev = $rev }); $faits += 'coffre lisible' }
  }
  # 3. Fichiers inconnus : jamais ouverts
  $inconnus = New-Object 'System.Collections.Generic.List[string]'
  foreach ($f in Get-ChildItem -LiteralPath $data -File -Force) { if ($f.Name -notmatch '^(coffre\.json|miroir-etat\.json|deplace\.json|copie-partielle\.json|saisies-changees(-verifiees)?\.txt|.*-LISEZMOI\.txt|desktop\.ini|Thumbs\.db|.*\.crswap)$') { $inconnus.Add($f.Name) } }
  $noms = Lister-Saisies $data $inconnus
  if ($inconnus.Count) { $ano += ($inconnus.Count.ToString() + ' fichier(s) inconnu(s) dans le dossier principal (' + (($inconnus | Select-Object -First 3) -join ', ') + ').') }
  $faits += ($noms.Count.ToString() + ' saisies présentes')
  # 4. Saisies changées, relevées par les copies
  $e = Lire-Json (Join-Path $data 'miroir-etat.json'); $n = 0
  if ($e -and $e.miroirs) { foreach ($p in $e.miroirs.PSObject.Properties) { if ([int]$p.Value.changees -gt $n) { $n = [int]$p.Value.changees } } }
  if ($n) { $ano += ($n.ToString() + ' saisie(s) existante(s) ont changé dans le dossier principal.') }
  # 5. Saisies présentes dans le secours seulement, sauf celles effacées à la fin de leur conservation
  if ($communs.chemin -and (Test-Path -LiteralPath (Join-Path $communs.chemin 'coffre.json'))) {
    $effaces = New-Object 'System.Collections.Generic.HashSet[string]'; $ef = Join-Path $data 'effacements'
    if (Test-Path -LiteralPath $ef) { foreach ($f in Get-ChildItem -LiteralPath $ef -Filter '*.json' -File) { $o = Lire-Json $f.FullName; if ($o) { foreach ($x in @($o.noms)) { [void]$effaces.Add([string]$x) } } } }
    $n = 0; foreach ($x in (Lister-Saisies $communs.chemin $null)) { if (-not $noms.Contains($x) -and -not $effaces.Contains($x)) { $n++ } }
    if ($n) { $ano += ($n.ToString() + ' saisie(s) du dossier de secours absente(s) du dossier principal.') } else { $faits += 'aucune saisie disparue' }
  }
  if ($ano.Count) { return (Resultat 3 ($ano -join ' ') $ano) }
  return (Resultat 0 ('Aucune anomalie : ' + ($faits -join ', ') + '.'))
}

# --- Échanges sans réseau (mêmes contrôles que Tessera : store.js, « Échange de saisies entre postes sans réseau »)
$REPERE = 'echange-tessera.json'; $ECHANGE_JOURS = 62; $SAISIE_MIN = 40; $SAISIE_MAX = 64MB
function Est-Lien($e) { return [bool]($e.Attributes -band [System.IO.FileAttributes]::ReparsePoint) }
function Lire-Jours($dossier, [string]$prefixe, [int]$niveau, $x) {
  # evenements\AAAA\MM\JJ\<saisie>.enc, et rien d'autre
  $motif = @('^evenements$', '^\d{4}$', '^\d{2}$', '^\d{2}$')[$niveau]
  foreach ($e in $dossier.EnumerateFileSystemInfos()) {
    $rel = $prefixe + $e.Name
    if (Est-Lien $e) { $x.intrus.Add($rel) }
    elseif ($e -is [System.IO.DirectoryInfo]) { if ($niveau -lt 4 -and $e.Name -cmatch $motif) { Lire-Jours $e ($rel + '/') ($niveau + 1) $x } else { $x.intrus.Add($rel + '/') } }
    elseif ($niveau -eq 4 -and $e.Name -cmatch '^[A-Za-z0-9_.@-]{8,200}\.enc$') { $x.saisies[$rel] = $e }
    elseif ($niveau -ne 4 -or $e.Name -notlike '*.enc.crswap') { $x.intrus.Add($rel) }
  }
}
function Lire-Support([string]$dossier) {
  # Contenu entier d'un dossier d'échange, sans ouvrir aucune saisie ; tout élément inattendu va dans « intrus »
  $x = @{ donnees = ''; vide = $true; intrus = (New-Object 'System.Collections.Generic.List[string]'); saisies = @{}; annexes = @{} }
  foreach ($e in (New-Object System.IO.DirectoryInfo $dossier).EnumerateFileSystemInfos()) {
    $estDossier = $e -is [System.IO.DirectoryInfo]
    if (($estDossier -and @('System Volume Information', '$RECYCLE.BIN') -contains $e.Name) -or $e.Name -eq ($REPERE + '.crswap')) { continue }
    $x.vide = $false
    if (Est-Lien $e) { $x.intrus.Add($e.Name) }
    elseif (-not $estDossier) {
      if ($e.Name -cne $REPERE) { $x.intrus.Add($e.Name); continue }
      if ($e.Length -le 4096) { $t = [System.IO.File]::ReadAllText($e.FullName, $UTF8); if ($t -match '"format"\s*:\s*"tessera-echange"') { $x.donnees = [regex]::Match($t, '"donnees"\s*:\s*"([^"]+)"').Groups[1].Value } }
      if (-not $x.donnees) { $x.intrus.Add($e.Name) }
    }
    elseif ($e.Name -ceq 'socle') { Lire-Jours $e 'socle/' 0 $x }
    elseif ($e.Name -ceq 'modules') {
      foreach ($m in $e.EnumerateFileSystemInfos()) { if ($m -is [System.IO.DirectoryInfo] -and -not (Est-Lien $m) -and $m.Name -match '^[a-z][A-Za-z0-9_.@-]{0,100}$') { Lire-Jours $m ('modules/' + $m.Name + '/') 0 $x } else { $x.intrus.Add('modules/' + $m.Name) } }
    }
    elseif (@('postes', 'comptes-provisoires') -ccontains $e.Name) {
      $motif = $(if ($e.Name -eq 'postes') { '^[A-Za-z0-9_-]{4,60}\.json$' } else { '^u[0-9a-f]{8}\.json$' })
      foreach ($m in $e.EnumerateFileSystemInfos()) {
        if ($m -is [System.IO.FileInfo] -and -not (Est-Lien $m) -and $m.Name -cmatch $motif) { $x.annexes[$e.Name + '/' + $m.Name] = $m }
        elseif ($m.Name -notlike '*.json.crswap') { $x.intrus.Add($e.Name + '/' + $m.Name) }
      }
    }
    else { $x.intrus.Add($e.Name + '/') }
  }
  return $x
}
function Poser([string]$de, [string]$racineVers, [string]$rel, [bool]$remplacer = $false) {
  # Copie sous un nom provisoire, relue, puis renommée : jamais de fichier à moitié écrit, jamais de saisie remplacée
  $vers = Join-Path $racineVers ($rel.Replace('/', '\'))
  [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($vers))
  [System.IO.File]::Copy($de, $vers + '.crswap', $true)
  if ((Get-FileHash -LiteralPath $de -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath ($vers + '.crswap') -Algorithm SHA256).Hash) { throw ('copie non vérifiée : ' + $rel) }
  if ([System.IO.File]::Exists($vers) -and ($remplacer -or (New-Object System.IO.FileInfo $vers).Length -lt $SAISIE_MIN)) { [System.IO.File]::Delete($vers) }
  [System.IO.File]::Move($vers + '.crswap', $vers)
}
function Date-Annexe($f) { if ($f.Length -gt 4096) { return '' }; return [regex]::Match([System.IO.File]::ReadAllText($f.FullName, $UTF8), '"le"\s*:\s*"([^"]{10,40})"').Groups[1].Value }
function Reunir-Supports($a, [string]$ra, $b, [string]$rb, [bool]$complet) {
  # Union des deux dossiers, par ajout. Rend @{ recues ; envoyees ; differentes ; erreurs }
  $n = @{ recues = 0; envoyees = 0; differentes = 0; erreurs = 0 }; $depuis = (Get-Date).ToUniversalTime().AddDays(-$ECHANGE_JOURS).ToString('yyyy/MM/dd')
  foreach ($sens in 'recues', 'envoyees') {
    $de = $(if ($sens -eq 'recues') { $b } else { $a }); $vers = $(if ($sens -eq 'recues') { $a } else { $b }); $racineVers = $(if ($sens -eq 'recues') { $ra } else { $rb })
    foreach ($rel in @($de.saisies.Keys)) {
      $f = $de.saisies[$rel]; $la = $vers.saisies[$rel]
      if ([string]::CompareOrdinal([regex]::Match($rel, '\d{4}/\d{2}/\d{2}(?=/[^/]+$)').Value, $depuis) -lt 0 -or $f.Length -lt $SAISIE_MIN) { continue }   # ancienne, ou écriture en cours
      try {
        if ($la -and $la.Length -ge $SAISIE_MIN) {
          if ($sens -eq 'recues' -and ($la.Length -ne $f.Length -or ($complet -and (Get-FileHash -LiteralPath $la.FullName).Hash -ne (Get-FileHash -LiteralPath $f.FullName).Hash))) { $n.differentes++ }
        } elseif ($f.Length -gt $SAISIE_MAX) { $n.erreurs++ }
        else { Poser $f.FullName $racineVers $rel; $n[$sens]++ }
      } catch { $n.erreurs++ }
    }
    # Nouvelles des postes : la plus récente ; comptes provisoires : ajout seul (Tessera vérifie leur signature)
    foreach ($rel in @($de.annexes.Keys)) {
      $f = $de.annexes[$rel]; $la = $vers.annexes[$rel]
      try {
        if ($rel -like 'postes/*') { $d = Date-Annexe $f; if ($d -and (-not $la -or [string]::CompareOrdinal($d, (Date-Annexe $la)) -gt 0)) { Poser $f.FullName $racineVers $rel $true } }
        elseif (-not $la -and $f.Length -gt 0 -and $f.Length -le 4MB) { Poser $f.FullName $racineVers $rel }
      } catch { $n.erreurs++ }
    }
  }
  return $n
}
function Numero-Cle([string]$cle) {
  if ($cle -notmatch '^[A-Za-z]:\\?$') { return '' }
  try { return [string](Get-CimInstance Win32_LogicalDisk -Filter ("DeviceID = '" + $cle.Substring(0, 2) + "'")).VolumeSerialNumber } catch { return '' }
}
function Dossier-Echange {
  # Dossier d'échange de ce poste, ou le motif qui empêche l'échange
  $data = Join-Path $Racine 'data'; $ici = Join-Path $data 'echange-gardien'
  if (-not (Test-Path -LiteralPath (Join-Path $data 'coffre.json'))) { return @{ motif = 'Ce poste n''a pas de copie des données : rien à échanger.' } }
  if (-not (Test-Path -LiteralPath $ici)) { New-Item -ItemType Directory -Path $ici | Out-Null }
  if (-not (Test-Path -LiteralPath (Join-Path $ici $REPERE))) { return @{ motif = 'En attente de Tessera : ouvrez-le sur la copie de ce poste, il y dépose ses saisies.' } }
  return @{ motif = ''; chemin = $ici }
}
function Faire-Echange([string]$quoi, $communs) {
  $nom = $ECHANGES[$quoi]; $support = $communs.relais
  if ($quoi -eq 'navette') {
    if (-not $communs.navette) { return (Resultat 6 'Clé navette non activée dans les réglages communs.') }
    $support = $(if ($Cle -match '^[A-Za-z]:$') { $Cle + '\' } else { $Cle })
    if ($communs.cles.Count -and $communs.cles -notcontains (Numero-Cle $Cle)) { return (Resultat 3 'Clé non autorisée par l''administrateur : rien n''a été lu.' @('Clé navette non autorisée par l''administrateur.')) }
  }
  if (-not $support) { return (Resultat 6 'Aucun dossier relais dans les réglages communs.') }
  $moi = Dossier-Echange; if ($moi.motif) { return (Resultat 6 $moi.motif) }
  if (-not (Test-Path -LiteralPath $support)) { return (Resultat 1 ($nom + ' injoignable : poste qui le partage éteint, câble ou Wi-Fi coupé, clé retirée ?')) }
  $a = Lire-Support $moi.chemin; $b = Lire-Support $support
  foreach ($x in @(@($a, 'dossier d''échange de ce poste'), @($b, $nom.ToLower()))) {
    if ($x[0].intrus.Count) { return (Resultat 3 ('Refusé : ' + $x[0].intrus.Count + ' élément(s) inattendu(s) (' + (($x[0].intrus | Select-Object -First 3) -join ', ') + ') dans le ' + $x[1] + '. Aucune saisie échangée. Prévenir le service informatique et ne plus utiliser ce support.') @($nom + ' refusé(e) : contenu inattendu.')) }
  }
  if ($b.donnees -and $b.donnees -cne $a.donnees) { return (Resultat 3 'Ce support sert à l''échange d''autres données : aucune saisie échangée.' @($nom + ' : autres données.')) }
  if (-not $b.donnees) {
    if (-not $b.vide) { return (Resultat 3 'Ce dossier n''est ni vide, ni un dossier d''échange de Tessera : aucune saisie échangée.' @($nom + ' : ni vide, ni préparé.')) }
    if ($quoi -eq 'navette') { return (Resultat 6 'Clé vide : la préparer d''abord.') }
    Poser (Join-Path $moi.chemin $REPERE) $support $REPERE
  }
  $n = Reunir-Supports $a $moi.chemin $b $support ($quoi -eq 'navette')
  $t = $(if ($n.recues + $n.envoyees) { $n.recues.ToString() + ' saisie(s) reçue(s), ' + $n.envoyees + ' envoyée(s).' } else { 'Rien de nouveau à échanger.' })
  if ($n.recues) { $t += ' Tessera les vérifie dans la minute, s''il est ouvert.' }
  if ($n.differentes -or $n.erreurs) { return (Resultat 3 ($t + ' ' + $n.differentes + ' saisie(s) différente(s) de celle de ce poste, laissée(s) de côté ; ' + $n.erreurs + ' non copiée(s).') @($nom + ' : ' + ($n.differentes + $n.erreurs) + ' saisie(s) différente(s) ou non copiée(s).')) }
  return (Resultat 0 $t)
}
function Preparer-Cle($communs) {
  $moi = Dossier-Echange; if (-not $communs.navette) { return (Resultat 6 'Clé navette non activée dans les réglages communs.') }
  if ($moi.motif) { return (Resultat 6 $moi.motif) }
  $support = $(if ($Cle -match '^[A-Za-z]:$') { $Cle + '\' } else { $Cle }); $b = Lire-Support $support
  if (-not $b.vide) { return (Resultat 6 'Cette clé n''est pas vide : rien n''y a été écrit. Utiliser une clé vide, réservée à cet usage.') }
  Poser (Join-Path $moi.chemin $REPERE) $support $REPERE
  return (Resultat 0 ('Clé préparée (numéro ' + (Numero-Cle $Cle) + ').'))
}

# --- Clé de reconstitution : copie complète, sur deux clés en alternance
$REPERE_CLE = 'tessera-copie.json'; $LISEZMOI = 'LISEZ-MOI.txt'; $SUR_CLE = @('installer-tessera.cmd', 'mettre-a-jour-tessera.cmd', 'mettre-a-jour-outil.ps1', 'installer-ce-poste.cmd', 'installer-poste.ps1', 'copie-locale-outil.ps1', 'miroir-robocopy.ps1', 'gardien.ps1', 'verifier-outil.ps1')
function Support-Cle { return $(if ($Cle -match '^[A-Za-z]:$') { $Cle + '\' } else { $Cle }) }
function Lire-Repere-Cle([string]$support) {
  $x = Lire-Json (Join-Path $support $REPERE_CLE)
  if ($x -and $x.format -eq 'tessera-copie-usb' -and @('A', 'B') -ccontains [string]$x.nom -and $x.donnees) { return $x }
  return $null
}
function Creation-Coffre([string]$data) {
  # Date de création des données, lue comme un texte : c'est leur identifiant
  try { return [regex]::Match([System.IO.File]::ReadAllText((Join-Path $data 'coffre.json'), $UTF8), '"creeLe"\s*:\s*"([^"]+)"').Groups[1].Value } catch { return '' }
}
function Intrus-Cle([string]$support) {
  return @((New-Object System.IO.DirectoryInfo $support).EnumerateFileSystemInfos() | Where-Object { (Est-Lien $_) -or @('System Volume Information', '$RECYCLE.BIN', 'Tessera', $REPERE_CLE, $LISEZMOI) -notcontains $_.Name } | ForEach-Object { $_.Name })
}
function Cle-Chiffree([string]$support) {
  # BitLocker To Go, sans droit d'administrateur : 1, 3 ou 5 = protégée
  try { $v = (New-Object -ComObject Shell.Application).NameSpace($support).Self.ExtendedProperty('System.Volume.BitLockerProtection'); return (@(1, 3, 5) -contains [int]$v) } catch { return $false }
}
function Refus-Cle($communs, [string]$support) {
  # Motif de refus, avant toute lecture du contenu et toute écriture
  if (-not $communs.usb) { return (Resultat 6 'Copie sur clé USB non activée dans les réglages communs.') }
  if ($communs.usbCles.Count -and $communs.usbCles -notcontains (Numero-Cle $Cle)) { return (Resultat 3 'Clé non autorisée par l''administrateur : rien n''y a été écrit.' @('Clé USB non autorisée par l''administrateur.')) }
  if (-not (Test-Path -LiteralPath $support)) { return (Resultat 1 'Clé retirée.') }
  if ($communs.usbChiffree -and -not (Cle-Chiffree $support)) { return (Resultat 3 'Cette clé n''est pas protégée par BitLocker : rien n''y a été écrit. L''activer dans Windows (clic droit sur la clé, Activer BitLocker), ou demander au service informatique.' @('Clé USB non protégée par BitLocker.')) }
  return $null
}
function Ecrire-Repere-Cle([string]$support, [string]$nom, [string]$donnees, [string]$derniere) { Ecrire-Json (Join-Path $support $REPERE_CLE) ([ordered]@{ format = 'tessera-copie-usb'; v = 1; nom = $nom; donnees = $donnees; derniere = $derniere }) }
function Preparer-Usb($communs, [string]$nom) {
  $support = Support-Cle; $refus = Refus-Cle $communs $support; if ($refus) { return $refus }
  if (Lire-Repere-Cle $support) { return (Resultat 6 'Cette clé est déjà préparée.') }
  if (@((New-Object System.IO.DirectoryInfo $support).EnumerateFileSystemInfos() | Where-Object { @('System Volume Information', '$RECYCLE.BIN') -notcontains $_.Name }).Count) { return (Resultat 6 'Cette clé n''est pas vide : rien n''y a été écrit. Utiliser une clé vide, réservée à cet usage.') }
  $creation = Creation-Coffre (Dossier-Donnees); if (-not $creation) { return (Resultat 1 'Dossier principal injoignable : préparer la clé au retour du réseau.') }
  Ecrire-Repere-Cle $support $nom $creation ''
  return (Resultat 0 ('Clé ' + $nom + ' préparée (numéro ' + (Numero-Cle $Cle) + '). La première copie commence.'))
}
function Fichiers-Cle([string]$cible) {
  $l = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($d in (Dossiers-Saisies $cible)) { foreach ($f in [System.IO.Directory]::EnumerateFiles((Join-Path $cible $d), '*.enc', [System.IO.SearchOption]::AllDirectories)) { [void]$l.Add($f) } }
  return ,$l
}
function Relire-Cle([string]$data, [string]$cible, $avant) {
  # Saisies écrites pendant ce passage, relues et comparées ; une copie abîmée est retirée de la clé et refaite au passage suivant
  $x = @{ relues = 0; abimees = 0 }
  # (robocopy garde les dates d'origine : les nouvelles sont celles absentes de la liste faite avant la copie)
  foreach ($f in (Fichiers-Cle $cible)) {
    if ($avant.Contains($f)) { continue }
    $source = $data.TrimEnd('\') + $f.Substring($cible.Length)
    if (-not [System.IO.File]::Exists($source)) { continue }
    $x.relues++; $bon = $false
    try { $bon = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash } catch { }
    if (-not $bon) { $x.abimees++; try { [System.IO.File]::Delete($f) } catch { } }
  }
  return $x
}
function Faire-Usb($communs) {
  $support = Support-Cle; $refus = Refus-Cle $communs $support; if ($refus) { return $refus }
  $x = Lire-Repere-Cle $support; if (-not $x) { return (Resultat 6 'Cette clé n''est pas préparée pour la copie complète.') }
  $nom = 'Clé ' + $x.nom; $intrus = @(Intrus-Cle $support)
  if ($intrus.Count) { return (Resultat 3 ($nom + ' refusée : ' + $intrus.Count + ' élément(s) inattendu(s) (' + (($intrus | Select-Object -First 3) -join ', ') + '). Rien n''a été copié. Ne plus l''utiliser et prévenir le service informatique.') @($nom + ' refusée : contenu inattendu.')) }
  $data = Dossier-Donnees; $creation = Creation-Coffre $data
  if (-not (Reseau-Present) -or -not $creation) { return (Resultat 1 ($nom + ' : dossier principal injoignable, copie au retour du réseau.')) }
  # ConvertFrom-Json peut rendre une date : le repère est comparé comme un texte
  if ([regex]::Match([System.IO.File]::ReadAllText((Join-Path $support $REPERE_CLE), $UTF8), '"donnees"\s*:\s*"([^"]+)"').Groups[1].Value -cne $creation) { return (Resultat 3 ($nom + ' sert à d''autres données : rien n''a été copié.') @($nom + ' : autres données.')) }
  $la = Join-Path $support 'Tessera'; $cible = Join-Path $la 'data'
  [void][System.IO.Directory]::CreateDirectory($cible); $avant = Fichiers-Cle $cible
  # Application contrôlée fichier par fichier ; la version précédente reste dans « app.ancien »
  & (Join-Path $PSScriptRoot 'copie-locale-outil.ps1') -Source (Join-Path $Reseau 'app') -Local (Join-Path $la 'app') -Raccourci '' -Journal (Join-Path $DOSSIER 'copie-cle.log') | Out-Null
  $app = $LASTEXITCODE
  foreach ($n in $SUR_CLE) { $f = Join-Path $Reseau $n; if (Test-Path -LiteralPath $f) { Copy-Item -LiteralPath $f -Destination (Join-Path $la $n) -Force } }
  $f = Join-Path $Reseau 'reference-empreintes\ADAPTATION-LOCALE.txt'
  if (Test-Path -LiteralPath $f) { [void][System.IO.Directory]::CreateDirectory((Join-Path $la 'reference-empreintes')); Copy-Item -LiteralPath $f -Destination (Join-Path $la 'reference-empreintes') -Force }
  $r = Lancer-Script 'miroir-robocopy.ps1' @('-Type', 'cle', '-Identifiant', $(if (Numero-Cle $Cle) { Numero-Cle $Cle } else { [string]$x.nom }), '-Libelle', $nom, '-Principal', $data, '-Secours', $cible, '-Exports', $communs.exports, '-Seuil', [string]$communs.seuil, '-Journal', (Join-Path $DOSSIER 'copie-cle.log'))
  if (-not (Test-Path -LiteralPath $support)) { return (Resultat 2 ($nom + ' retirée pendant la copie : la rebrancher pour la terminer.') @($nom + ' retirée pendant la copie.')) }
  $libre = ''; try { $libre = ' ; ' + [Math]::Round((New-Object System.IO.DriveInfo $support).AvailableFreeSpace / 1GB, 1).ToString([Globalization.CultureInfo]::GetCultureInfo('fr-FR')) + ' Go libres' } catch { }
  if ($r.Code -eq 3) { return (Resultat 3 ($nom + ' : copie suspendue, trop de saisies existantes ont changé dans le dossier principal. La clé garde les bonnes versions : la retirer et la mettre à l''abri.') @('Copie sur clé USB suspendue : des saisies existantes ont changé dans le dossier principal.')) }
  if ($r.Code -ne 0 -or $app -ne 0) { return (Resultat 2 ($nom + ' : copie incomplète (clé pleine, abîmée ou retirée ?)' + $libre + '. Détail dans copie-cle.log.') @($nom + ' : copie incomplète.')) }
  $relu = Relire-Cle $data $cible $avant
  if ($relu.abimees) { return (Resultat 3 ($nom + ' : ' + $relu.abimees + ' saisie(s) mal écrite(s) sur la clé, à refaire. Si cela se répète, changer de clé.') @($nom + ' : saisies mal écrites, clé peut-être abîmée.')) }
  $n = (Lister-Saisies $cible $null).Count; $le = Get-Date
  [System.IO.File]::WriteAllText((Join-Path $support $LISEZMOI), ("TESSERA SANTÉ : CLÉ DE RECONSTITUTION " + $x.nom + "`r`n`r`nCopie complète du " + $le.ToString('dd/MM/yyyy HH:mm') + ", version " + (Version-App (Join-Path $la 'app')) + ". Données chiffrées : illisibles sans le mot de passe d'un agent.`r`n`r`nÀ n'utiliser que si le dossier réseau et le dossier de secours sont perdus :`r`n1. Vérifier avec le service informatique que le poste ou le serveur est sain. Ne jamais brancher la clé sur un poste suspect.`r`n2. Copier le dossier « Tessera » de la clé à son nouvel emplacement. Ne pas travailler sur la clé.`r`n3. Ouvrir app\index.html avec Edge ou Chrome, puis choisir le dossier « data » copié. Tessera le présente comme un dossier de secours : suivre le document 04 du kit.`r`n4. Garder la clé intacte, et l'autre clé à l'abri, jusqu'à la fin de la vérification.`r`n"), (New-Object System.Text.UTF8Encoding($true)))
  Ecrire-Repere-Cle $support ([string]$x.nom) $creation $le.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
  return (Resultat 0 ($nom + ' : copie complète terminée, ' + $n + ' saisies, dont ' + $relu.relues + ' nouvelle(s) relue(s)' + $libre + '.'))
}
function Derniere-Cle([string]$data) {
  # Copie la plus récente sur une clé, tous postes confondus, d'après l'état tenu dans le dossier principal
  $e = Lire-Json (Join-Path $data 'miroir-etat.json'); $m = $null
  if ($e -and $e.miroirs) { foreach ($p in $e.miroirs.PSObject.Properties) { if ($p.Value.type -eq 'cle') { $d = En-Date $p.Value.derniere; if ($d -and (-not $m -or $d -gt $m)) { $m = $d } } } }
  return $(if ($m) { $m.ToString('s') } else { '' })
}
# --- Copie chiffrée de la sauvegarde du DPI (format décrit dans app/js/sauvegarde-dpi.js, qui l'ouvre)
$DPI_BLOC = 4MB; $DPI_MAX = 500MB; $DPI_NOM = '^\d{8}-\d{6}-[0-9a-f]{32}\.tdpi$'
function Hexa([byte[]]$o) { return ([System.BitConverter]::ToString($o) -replace '-', '').ToLowerInvariant() }
function Repere-Dpi([string]$publique) { $s = [System.Security.Cryptography.SHA256]::Create(); $h = (Hexa $s.ComputeHash([Convert]::FromBase64String($publique))).ToUpperInvariant(); $s.Dispose(); return ($h.Substring(0, 4) + '-' + $h.Substring(4, 4) + '-' + $h.Substring(8, 4)) }
function Lire-Origine([string]$f) { return (New-Object System.IO.FileStream($f, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, ([System.IO.FileShare]::ReadWrite -bor [System.IO.FileShare]::Delete))) }
function Empreinte-Origine([string]$f) {
  $x = Lire-Origine $f; $s = [System.Security.Cryptography.SHA256]::Create()
  try { return (Hexa $s.ComputeHash($x)) } finally { $x.Dispose(); $s.Dispose() }
}
function Lire-Bloc($flux, [byte[]]$tampon) {
  $n = 0; while ($n -lt $tampon.Length) { $k = $flux.Read($tampon, $n, $tampon.Length - $n); if ($k -le 0) { break }; $n += $k }
  return $n
}
function Ecrire-Bloc($sortie, $aes, $mac, [int]$rang, [bool]$dernier, [byte[]]$clair, [int]$longueur) {
  $aes.GenerateIV(); $t = $aes.CreateEncryptor(); $ct = $t.TransformFinalBlock($clair, 0, $longueur); $t.Dispose()
  $m = New-Object System.IO.MemoryStream
  foreach ($x in @([System.BitConverter]::GetBytes([uint32]$rang), [byte[]]@([byte][int]$dernier), $aes.IV, $ct)) { $m.Write($x, 0, $x.Length) }
  $m.Position = 0; $controle = $mac.ComputeHash($m); $m.Dispose()
  foreach ($x in @($aes.IV, [System.BitConverter]::GetBytes([uint32]$ct.Length), $ct, $controle)) { $sortie.Write($x, 0, $x.Length) }
}
function Chiffrer-Dpi([string]$de, [string]$vers, $communs, [string]$service, [string]$nom, [datetime]$modifie, [string]$empreinte) {
  $courbe = [System.Security.Cryptography.ECCurve+NamedCurves]::nistP256; $pub = [Convert]::FromBase64String($communs.dpiCle)
  $q = New-Object System.Security.Cryptography.ECPoint; $q.X = [byte[]]$pub[1..32]; $q.Y = [byte[]]$pub[33..64]
  $p = New-Object System.Security.Cryptography.ECParameters; $p.Curve = $courbe; $p.Q = $q
  $eux = [System.Security.Cryptography.ECDiffieHellman]::Create($p); $moi = [System.Security.Cryptography.ECDiffieHellman]::Create($courbe); $e = $moi.ExportParameters($false).Q
  $entete = $UTF8.GetBytes(([ordered]@{ v = 1; g = $communs.dpiGeneration; eph = [Convert]::ToBase64String([byte[]](@([byte]4) + $e.X + $e.Y)); service = $service } | ConvertTo-Json -Compress))
  $secret = $moi.DeriveKeyFromHash($eux.PublicKey, [System.Security.Cryptography.HashAlgorithmName]::SHA256, $null, $entete)
  $h = New-Object System.Security.Cryptography.HMACSHA256(, [byte[]]$secret); $aes = [System.Security.Cryptography.Aes]::Create(); $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'
  $aes.Key = $h.ComputeHash($UTF8.GetBytes('Tessera sauvegarde DPI chiffrement')); $mac = New-Object System.Security.Cryptography.HMACSHA256(, [byte[]]$h.ComputeHash($UTF8.GetBytes('Tessera sauvegarde DPI controle')))
  $source = Lire-Origine $de; $sortie = [System.IO.File]::Create($vers); $lu = [System.Security.Cryptography.SHA256]::Create()
  try {
    $taille = $source.Length; $t = $UTF8.GetBytes("TESDPI1`n"); $sortie.Write($t, 0, 8); $sortie.Write([System.BitConverter]::GetBytes([uint32]$entete.Length), 0, 4); $sortie.Write($entete, 0, $entete.Length)
    $meta = $UTF8.GetBytes(([ordered]@{ nom = $nom; poste = $env:COMPUTERNAME; modifie = $modifie.ToString('yyyy-MM-ddTHH:mm:ssZ'); fait = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ'); taille = $taille; sha256 = $empreinte } | ConvertTo-Json -Compress))
    Ecrire-Bloc $sortie $aes $mac 0 $false $meta $meta.Length
    $tampon = New-Object byte[] $DPI_BLOC; $rang = 1; $total = 0
    do {
      $n = Lire-Bloc $source $tampon; $total += $n; $dernier = ($n -lt $tampon.Length -or $total -ge $taille)
      [void]$lu.TransformBlock($tampon, 0, $n, $null, 0); Ecrire-Bloc $sortie $aes $mac $rang $dernier $tampon $n; $rang++
    } until ($dernier)
    [void]$lu.TransformFinalBlock($tampon, 0, 0)
    [Array]::Clear($tampon, 0, $tampon.Length)
    if ($total -ne $taille -or (Hexa $lu.Hash) -ne $empreinte) { throw 'sauvegarde modifiée pendant la copie' }
  } finally { $source.Dispose(); $sortie.Dispose(); $lu.Dispose(); $aes.Dispose(); $h.Dispose(); $mac.Dispose(); $eux.Dispose(); $moi.Dispose(); [Array]::Clear($secret, 0, $secret.Length) }
}
function Fichiers-Origine([string]$dossier) {
  # Fichiers du dossier et de ses sous-dossiers, sans suivre les liens ni regarder les fichiers temporaires
  $l = New-Object 'System.Collections.Generic.List[object]'; $aVoir = New-Object 'System.Collections.Generic.Queue[object]'; $aVoir.Enqueue((New-Object System.IO.DirectoryInfo $dossier))
  while ($aVoir.Count) {
    foreach ($e in $aVoir.Dequeue().EnumerateFileSystemInfos()) {
      if (Est-Lien $e) { continue }
      if ($e -is [System.IO.DirectoryInfo]) { $aVoir.Enqueue($e) } elseif ($e.Name -notmatch '^(~\$.*|desktop\.ini|Thumbs\.db|.*\.(tmp|part|crswap))$') { $l.Add($e) }
    }
  }
  return ,$l
}
function Faire-Dpi($communs) {
  if (-not $communs.dpiActif) { return (Resultat 6 'Copie de la sauvegarde du DPI non activée dans les réglages communs.') }
  if (-not $communs.dpiSources.Count) { return (Resultat 6 'Ce poste ne reçoit pas de sauvegarde du DPI, d''après les réglages communs.') }
  $data = Dossier-Donnees; if (-not (Test-Path -LiteralPath (Join-Path $data 'coffre.json'))) { return (Resultat 1 'Dossier principal injoignable : nouvel essai au retour du réseau.') }
  $ano = @(); $faites = 0; $presentes = 0; $attente = 0; $refusees = 0; $recente = $null; $retirees = 0
  # Empreintes déjà calculées par cette session, pour ne relire que les fichiers nouveaux ou changés
  $f_vus = Join-Path $DOSSIER 'dpi-vus.json'; $vus = @{}; $ancien = Lire-Json $f_vus; if ($ancien) { foreach ($x in $ancien.PSObject.Properties) { $vus[$x.Name] = [string]$x.Value } }
  $gardes = @{}; $racineDpi = Join-Path $data 'sauvegarde-dpi'
  foreach ($s in $communs.dpiSources) {
    if (-not (Test-Path -LiteralPath $s.dossier)) { $ano += ('Sauvegarde du DPI : dossier introuvable sur ce poste (' + $s.dossier + ').'); continue }
    $dossier = (New-Object System.IO.DirectoryInfo $s.dossier).FullName; $cible = Join-Path $racineDpi $s.rangement; [void][System.IO.Directory]::CreateDirectory($cible)
    $noms = New-Object 'System.Collections.Generic.HashSet[string]'; $derniere = $null
    foreach ($f in (Fichiers-Origine $dossier)) {
      $modifie = $f.LastWriteTimeUtc; $nom = $f.FullName.Substring($dossier.Length).TrimStart('\'); $cle = $f.FullName + '|' + $f.Length + '|' + $modifie.Ticks
      if (-not $derniere -or $modifie -gt $derniere) { $derniere = $modifie }
      if ($modifie -gt (Get-Date).ToUniversalTime().AddMinutes(-2) -and $modifie -lt (Get-Date).ToUniversalTime().AddMinutes(2)) { $attente++; continue }   # peut-être en cours d'écriture
      if ($f.Length -gt $DPI_MAX) { $refusees++; continue }
      try {
        $h = $vus[$cle]; if (-not $h) { $h = Empreinte-Origine $f.FullName }
        $gardes[$cle] = $h; $s256 = [System.Security.Cryptography.SHA256]::Create(); $suite = (Hexa $s256.ComputeHash($UTF8.GetBytes($nom.ToLowerInvariant() + '|' + $h))).Substring(0, 32); $s256.Dispose()
        $copie = $modifie.ToString('yyyyMMdd-HHmmss') + '-' + $suite + '.tdpi'; $vers = Join-Path $cible $copie; [void]$noms.Add($copie); $presentes++
        if ([System.IO.File]::Exists($vers)) { continue }
        # Nom provisoire propre à ce passage, puis renommé : jamais de copie à moitié écrite
        $essai = $vers + '.' + $PID + '.crswap'
        try { Chiffrer-Dpi $f.FullName $essai $communs $s.service $nom $modifie $h; if (-not [System.IO.File]::Exists($vers)) { [System.IO.File]::Move($essai, $vers) }; $faites++ } finally { if ([System.IO.File]::Exists($essai)) { [System.IO.File]::Delete($essai) } }
      } catch {
        # 32 et 33 : fichier tenu par le logiciel du DPI
        $err = $_.Exception.GetBaseException()
        if ($err.Message -like 'sauvegarde modifi*' -or @(32, 33) -contains ($err.HResult -band 0xFFFF)) { $attente++ } else { $refusees++; Noter 'Sauvegarde du DPI' ('Document non copié : ' + $err.GetType().Name) }
      }
    }
    if ($derniere -and (-not $recente -or $derniere -gt $recente)) { $recente = $derniere }
    if (-not $derniere) { $ano += ('Sauvegarde du DPI : dossier vide (' + $s.dossier + ').') }
    elseif ($communs.dpiDelai -and ((Get-Date).ToUniversalTime() - $derniere).TotalHours -gt $communs.dpiDelai) { $ano += ('Sauvegarde du DPI non renouvelée depuis le ' + $derniere.ToLocalTime().ToString('dd/MM à HH:mm') + ' : prévenir le service informatique.') }
    # Anciennes copies : jamais celles des fichiers encore présents, ni celles des derniers jours avant la plus récente
    if ($noms.Count) {
      $limite = (@($noms) | Sort-Object | Select-Object -Last 1).Substring(0, 8); $limite = [datetime]::ParseExact($limite, 'yyyyMMdd', [Globalization.CultureInfo]::InvariantCulture)
      if ($limite -gt (Get-Date)) { $limite = (Get-Date).Date }
      $limite = $limite.AddDays(-$communs.dpiGarde).ToString('yyyyMMdd')
      foreach ($f in (New-Object System.IO.DirectoryInfo $cible).GetFiles()) {
        if (($f.Name -match $DPI_NOM -and -not $noms.Contains($f.Name) -and [string]::CompareOrdinal($f.Name.Substring(0, 8), $limite) -lt 0) -or ($f.Name -like '*.crswap' -and $f.LastWriteTimeUtc -lt (Get-Date).ToUniversalTime().AddDays(-1))) { try { [System.IO.File]::Delete($f.FullName); if ($f.Name -like '*.tdpi') { $retirees++ } } catch { } }
      }
    }
  }
  if (Test-Path -LiteralPath $racineDpi) { Ecrire-Json (Join-Path $racineDpi 'garde.json') ([ordered]@{ jours = $communs.dpiGarde }) }
  Ecrire-Json $f_vus $gardes
  if ($refusees) { $ano += ('Sauvegarde du DPI : ' + $refusees + ' fichier(s) non copié(s) (illisibles, plus de 500 Mo, ou écriture impossible).') }
  $t = $faites.ToString() + ' document(s) chiffré(s), ' + $presentes + ' à jour dans Tessera.'
  if ($recente) { $t += ' Sauvegarde du DPI la plus récente : ' + $recente.ToLocalTime().ToString('dd/MM à HH:mm') + '.' }
  if ($attente) { $t += ' ' + $attente + ' fichier(s) en cours d''écriture : au prochain passage.' }
  if ($retirees) { $t += ' ' + $retirees + ' ancienne(s) copie(s) retirée(s).' }
  if ($ano.Count) { return (Resultat 3 (($ano -join ' ') + ' ' + $t) $ano) }
  return (Resultat 0 $t)
}
function Faire([string]$quoi, $communs) {
  try {
    if ($quoi -eq 'dpi') { return (Faire-Dpi $communs) }
    if ($quoi -eq 'usb') { return (Faire-Usb $communs) }
    if ($quoi -like 'preparer-?') { return (Preparer-Usb $communs $quoi.Substring(9).ToUpper()) }
    if ($ECHANGES.Contains($quoi)) { return (Faire-Echange $quoi $communs) }
    if ($quoi -eq 'preparer') { return (Preparer-Cle $communs) }
    if ($quoi -eq 'locale') { return (Faire-Locale) }
    if ($quoi -eq 'secours') { return (Faire-Secours $communs) }
    return (Faire-Integrite $communs)
  } catch { return (Resultat 2 ('Erreur : ' + $_.Exception.Message) @((Nom-Action $quoi) + ' en échec.')) }
}

# ------------------------------------------------------------------ État gardé entre deux ouvertures
function Etat-Vide { $o = @{}; foreach ($k in $TOUTES) { $o[$k] = @{ essai = ''; faite = ''; code = -1; texte = 'Pas encore faite.'; anomalies = @() } }; return $o }
function Lire-Etat {
  $o = Etat-Vide; $l = Lire-Json $F_ETAT
  if ($l) { foreach ($k in $TOUTES) { $x = $l.$k; if ($x) { $o[$k] = @{ essai = [string]$x.essai; faite = [string]$x.faite; code = [int]$x.code; texte = [string]$x.texte; anomalies = @($x.anomalies | Where-Object { $_ }) } } } }
  return $o
}
function Enregistrer-Resultat($etat, [string]$quoi, $r) {
  # Rend vrai si le résultat dit autre chose que le précédent
  $x = $etat[$quoi]; $nouveau = ($x.code -ne $r.code) -or (($x.anomalies -join '|') -ne (@($r.anomalies) -join '|'))
  $x.essai = (Get-Date).ToString('s'); $x.code = [int]$r.code; $x.texte = [string]$r.texte; $x.anomalies = @($r.anomalies | Where-Object { $_ })
  if ($r.faite) { $x.faite = [string]$r.faite } elseif ($r.code -eq 0 -or ($r.code -eq 3 -and @('secours', 'usb') -notcontains $quoi) -or ($r.code -eq 3 -and $r.texte -match '^Faite')) { $x.faite = $x.essai }
  Ecrire-Json $F_ETAT $etat
  $nom = (Nom-Action $quoi)
  if ($nouveau -or ($r.code -ne 4 -and -not ($ECHANGES.Contains($quoi) -and ($r.code -ne 0 -or $r.texte -like 'Rien*')))) { Noter $nom $r.texte }
  return $nouveau
}

if ($Action -eq 'reglages') {
  # Relecture des réglages communs, à part pour ne pas figer la fenêtre quand le réseau est coupé
  $present = Reseau-Present; $c = Lire-Communs
  Ecrire-Json (Join-Path $DOSSIER 'resultat-reglages.json') ([ordered]@{ code = $(if ($present) { 0 } else { 1 }); actif = [bool]($c -and $c.actif); modifiables = ($present -and (Reglages-Modifiables)); version = (Version-App (Join-Path $Reseau 'app')); donnees = (Dossier-Donnees); usb = $(if ($present) { Derniere-Cle (Dossier-Donnees) } else { '' }) })
  exit 0
}
$communs = Lire-Communs
if ($Action) {
  if ($null -eq $communs) { exit 5 }
  $r = Faire $Action $communs
  Ecrire-Json (Join-Path $DOSSIER ('resultat-' + $Action + '.json')) $r
  exit $r.code
}
if ($null -eq $communs -or -not $communs.actif) { exit 5 }
if ($UneFois) {
  $etat = Lire-Etat; $pire = 0
  foreach ($k in @($NOMS.Keys)) { $r = Faire $k $communs; [void](Enregistrer-Resultat $etat $k $r); Write-Host ($NOMS[$k] + ' [' + $r.code + '] ' + $r.texte); if ($r.code -ne 4 -and $r.code -gt $pire) { $pire = $r.code } }
  exit $pire
}

# ------------------------------------------------------------------ Fenêtre et icône près de l'horloge
$unique = New-Object System.Threading.Mutex($false, 'Local\TesseraGardien'); $libre = $false
try { $libre = $unique.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $libre = $true }
if (-not $libre) { exit 0 }   # déjà ouvert dans cette session
try { Add-Type -AssemblyName System.Windows.Forms, System.Drawing } catch { Noter 'Gardien' ('Fenêtre impossible : ' + $_.Exception.Message); exit 5 }
[System.Windows.Forms.Application]::EnableVisualStyles()

function Couleur([string]$hexa) { return [System.Drawing.ColorTranslator]::FromHtml($hexa) }
$BLEU = Couleur '#1F5FAE'; $NUIT = Couleur '#1A3E78'; $FOND = Couleur '#F4F6F9'; $BLANC = Couleur '#FFFFFF'; $ENCRE = Couleur '#1C2733'; $GRIS = Couleur '#55616E'
$ORANGE = Couleur '#A35A00'; $FOND_ORANGE = Couleur '#FFF4E5'; $VERT = Couleur '#1E7B45'
$PAGES = [ordered]@{ vue = 'Vue d''ensemble'; locale = 'Copie locale'; secours = 'Copie de secours'; integrite = 'Intégrité'; reseau = 'Sans réseau'; usb = 'Clé USB'; dpi = 'Sauvegarde du DPI'; reglages = 'Réglages'; journal = 'Journal' }
$script:etat = Lire-Etat; $script:communs = $communs; $script:page = 'vue'; $script:processus = $null; $script:enCours = ''; $script:debut = Get-Date
$script:file = New-Object 'System.Collections.Generic.List[string]'; $script:reseauOk = (Reseau-Present); $script:coupe = $(if ($script:reseauOk) { $null } else { Get-Date }); $script:sonde = $null; $script:sondee = Get-Date; $script:cles = @(); $script:clesFaites = @{}; $script:modifiables = $false; $script:versionReseau = ''; $script:donnees = ''; $script:usbVue = ''
$script:relu = [datetime]::MinValue; $script:quitter = $false; $script:prevenu = $false
$c = Lire-Json $F_CHOIX; $script:notifications = -not ($c -and $c.notifications -eq $false)

function Prochaine([string]$quoi) {
  $x = $script:etat[$quoi]; $base = En-Date $x.essai; $minutes = $script:communs.$quoi
  if ($quoi -eq 'secours' -and -not $script:communs.chemin) { return $null }
  if ($quoi -eq 'dpi' -and -not ($script:communs.dpiActif -and $script:communs.dpiSources.Count)) { return $null }
  if (-not $base) { return (Get-Date) }
  if ($x.code -eq 4 -and (En-Date $x.faite) -and (En-Date $x.faite).AddMinutes($minutes) -gt $base) { $base = En-Date $x.faite }
  if ($x.code -eq 1) { $minutes = [Math]::Min(5, $minutes) }   # réseau coupé : essais plus rapprochés
  return $base.AddMinutes($minutes)
}
function Derniere-Usb {
  $a = En-Date $script:etat['usb'].faite; $b = En-Date $script:usbVue
  if ($a -and (-not $b -or $a -gt $b)) { return $a }; return $b
}
function Usb-Retard {
  # Seulement sur un poste qui a déjà fait une copie sur clé : les autres n'ont rien à brancher
  if (-not $script:communs.usb -or -not $script:etat['usb'].faite) { return $false }
  return (((Get-Date) - (Derniere-Usb)).TotalHours -gt $script:communs.usbDelai)
}
function Alertes {
  $l = @(); if (Usb-Retard) { $l += ('Aucune clé USB à jour depuis plus de ' + $script:communs.usbDelai + ' heures : brancher la clé A ou la clé B sur ce poste.') }
  foreach ($k in $TOUTES) { $l += @($script:etat[$k].anomalies | Where-Object { $_ }) }
  # Copie suspendue : les saisies changées y sont déjà comptées
  if (($l -join ' ') -match 'Copie de secours suspendue') { $l = @($l | Where-Object { $_ -notmatch '^\d+ saisie\(s\) existante' }) }
  return @($l | Select-Object -Unique)
}
function Quand($d) {
  if (-not $d) { return 'jamais' }
  if ($d.Date -eq (Get-Date).Date) { return ('à ' + $d.ToString('HH:mm')) }
  return ('le ' + $d.ToString('dd/MM à HH:mm'))
}
function Mot-Etat([string]$quoi) {
  if ($script:enCours -eq $quoi) { return @('En cours…', $BLEU) }
  if ($quoi -eq 'secours' -and -not $script:communs.chemin) { return @('Non réglée', $GRIS) }
  switch ($script:etat[$quoi].code) { -1 { return @('En attente', $GRIS) } 0 { return @('À jour', $VERT) } 4 { return @('À jour', $VERT) } 1 { return @($(if ($ECHANGES.Contains($quoi)) { 'Injoignable' } else { 'Réseau coupé' }), $ORANGE) } 6 { return @('En attente', $GRIS) } default { return @('À vérifier', $ORANGE) } }
}
function Ouvrir-Tessera {
  $index = Join-Path $Racine 'app\index.html'
  foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles)) {
    $edge = Join-Path $base 'Microsoft\Edge\Application\msedge.exe'
    if (Test-Path -LiteralPath $edge) { Start-Process -FilePath $edge -ArgumentList ('--app="file:///' + ($index -replace '\\', '/') + '"'); return }
  }
  Start-Process -FilePath $index
}
function Demander([string]$quoi) { if ($script:enCours -ne $quoi -and -not $script:file.Contains($quoi)) { $script:file.Add($quoi) }; Afficher }
function Prevenir([string]$titre, [string]$texte) { if ($script:notifications) { $icone.ShowBalloonTip(8000, $titre, $texte, [System.Windows.Forms.ToolTipIcon]::Warning) } }

# --- Éléments d'une page : placés de haut en bas, largeur commune
$COLONNE = 660
function Texte([string]$texte, [double]$taille = 9.5, [bool]$gras = $false, $couleur = $ENCRE, [int]$largeur = $COLONNE) {
  $l = New-Object System.Windows.Forms.Label
  $l.Text = $texte; $l.UseMnemonic = $false; $l.AutoSize = $true; $l.MaximumSize = New-Object System.Drawing.Size($largeur, 0); $l.ForeColor = $couleur; $l.Margin = New-Object System.Windows.Forms.Padding(0, 0, 0, 6)
  $l.Font = New-Object System.Drawing.Font('Segoe UI', $taille, $(if ($gras) { [System.Drawing.FontStyle]::Bold } else { [System.Drawing.FontStyle]::Regular }))
  return $l
}
function Bouton([string]$texte, [string]$commande) {
  $b = New-Object System.Windows.Forms.Button
  $b.Text = $texte; $b.UseMnemonic = $false; $b.Font = New-Object System.Drawing.Font('Segoe UI', 9); $b.AutoSize = $true; $b.FlatStyle = 'Flat'; $b.ForeColor = $BLANC; $b.BackColor = $BLEU; $b.Tag = $commande; $b.Padding = New-Object System.Windows.Forms.Padding(8, 3, 8, 3); $b.Margin = New-Object System.Windows.Forms.Padding(0, 4, 8, 4)
  $b.Add_Click({ Executer-Commande ([string]$this.Tag) })
  return $b
}
function Pile($couleur, $elements) {
  $p = New-Object System.Windows.Forms.FlowLayoutPanel
  $p.FlowDirection = 'TopDown'; $p.WrapContents = $false; $p.AutoSize = $true; $p.BackColor = $couleur; $p.Padding = New-Object System.Windows.Forms.Padding(14, 12, 14, 8); $p.Margin = New-Object System.Windows.Forms.Padding(0, 0, 0, 12)
  $p.MinimumSize = New-Object System.Drawing.Size(($COLONNE + 28), 0)
  foreach ($e in $elements) { if ($e) { $p.Controls.Add($e) } }
  return $p
}
function Carte([string]$quoi, [bool]$bouton = $true) {
  $m = Mot-Etat $quoi; $x = $script:etat[$quoi]; $p = Prochaine $quoi
  $l = @((Texte ($NOMS[$quoi] + ' : ' + $m[0].ToLower()) 11 $true $m[1]), (Texte $x.texte), (Texte ('Dernière : ' + (Quand (En-Date $x.faite)) + $(if ($p) { ' · Prochaine : ' + $(if ($p -le (Get-Date)) { 'dans un instant' } else { Quand $p }) } else { '' })) 9 $false $GRIS))
  if ($bouton -and $p) { $l += (Bouton $(if ($quoi -eq 'integrite') { 'Contrôler maintenant' } else { 'Copier maintenant' }) $quoi) }
  return (Pile $BLANC $l)
}
function Carte-Echange([string]$quoi, [string]$cle, [string]$intitule) {
  $m = Mot-Etat $quoi; $x = $script:etat[$quoi]
  $l = @((Texte ($intitule + ' : ' + $m[0].ToLower()) 11 $true $m[1]), (Texte $x.texte), (Texte ('Dernier échange : ' + (Quand (En-Date $x.faite))) 9 $false $GRIS))
  $l += (Bouton 'Échanger maintenant' $(if ($quoi -eq 'navette') { 'navette:' + $cle } else { 'relais' }))
  return (Pile $BLANC $l)
}
function Cartes-Reseau {
  $c = $script:communs; $l = @()
  $l += (Pile $BLANC @((Texte $(if ($script:reseauOk) { 'Dossier principal joignable' } else { 'Dossier principal injoignable depuis ' + $script:coupe.ToString('HH:mm') }) 11 $true $(if ($script:reseauOk) { $VERT } else { $ORANGE })),
    (Texte $(if ($script:reseauOk) { 'Aucun échange nécessaire : tous les postes travaillent sur le dossier principal.' } else { 'Tessera reste utilisable avec la copie de ce poste. Au retour du réseau, Tessera réunit les saisies.' }))))
  if ($c.relais) { $l += (Carte-Echange 'relais' '' 'Dossier relais'); $l += (Texte ('Dossier : ' + $c.relais + '. Échange toutes les ' + $c.echange + ' minutes, après ' + $c.delai + ' minutes sans réseau.') 9 $false $GRIS) }
  if ($c.navette) {
    if (-not $script:cles.Count) { $l += (Pile $BLANC @((Texte 'Clé navette' 11 $true), (Texte 'Aucune clé USB branchée. Une clé préparée est échangée dès qu''elle est branchée, sans réseau. Une autre clé n''est jamais lue.'))) }
    foreach ($k in $script:cles) {
      if ($k.navette) { $l += (Carte-Echange 'navette' $k.lettre ('Clé navette ' + $k.lettre)); $l += (Texte ('Numéro de la clé : ' + $k.numero + '. Éjecter la clé avant de la retirer.') 9 $false $GRIS) }
      elseif (-not $k.copie) { $l += (Pile $BLANC @((Texte ('Clé USB ' + $k.lettre + ' (numéro ' + $k.numero + ')') 11 $true), (Texte 'Cette clé n''est pas une clé navette. Vide et réservée à cet usage, elle peut le devenir.'), (Bouton 'Préparer cette clé' ('preparer:' + $k.lettre)))) }
    }
  }
  if (-not $c.relais -and -not $c.navette) { $l += (Texte 'Ni dossier relais ni clé navette dans les réglages communs de l''administrateur.' 9.5 $false $GRIS) }
  return $l
}
function Cartes-Usb {
  $c = $script:communs
  if (-not $c.usb) { return @((Pile $BLANC @((Texte 'Copie sur clé USB non activée' 11 $true $GRIS), (Texte 'Elle s''active dans Tessera par l''administrateur, après l''avis du responsable de la sécurité informatique.')))) }
  $m = Mot-Etat 'usb'; $x = $script:etat['usb']; $retard = Usb-Retard; $l = @()
  $l += (Pile $(if ($retard) { $FOND_ORANGE } else { $BLANC }) @((Texte ('Copie sur clé : ' + $(if ($retard) { 'en retard' } else { $m[0].ToLower() })) 11 $true $(if ($retard) { $ORANGE } else { $m[1] })), (Texte $x.texte), (Texte ('Clé la plus récente, tous postes confondus : ' + (Quand (Derniere-Usb)) + '. Alerte après ' + $c.usbDelai + ' heures.') 9 $false $GRIS)))
  if (-not $script:cles.Count) { $l += (Pile $BLANC @((Texte 'Aucune clé branchée' 11 $true), (Texte 'Une clé préparée est copiée dès qu''elle est branchée. Alterner la clé A et la clé B, et garder à l''abri celle qui n''est pas branchée.'))) }
  foreach ($k in $script:cles) {
    if ($k.copie) { $l += (Pile $BLANC @((Texte ('Clé ' + $k.copie + ' (' + $k.lettre + ', numéro ' + $k.numero + ')') 11 $true), (Texte 'Éjecter la clé avant de la retirer. Une clé laissée branchée serait atteinte en même temps que le poste.' 9 $false $GRIS), (Bouton 'Copier maintenant' ('usb:' + $k.lettre)))) }
    elseif (-not $k.navette) { $l += (Pile $BLANC @((Texte ('Clé USB ' + $k.lettre + ' (numéro ' + $k.numero + ')') 11 $true), (Texte 'Cette clé n''est pas préparée. Vide et réservée à cet usage, elle peut devenir :'), (Bouton 'La clé A' ('preparer-a:' + $k.lettre)), (Bouton 'La clé B' ('preparer-b:' + $k.lettre)))) }
  }
  return $l
}
function Cartes-Dpi {
  $c = $script:communs
  if (-not $c.dpiActif) { return @((Pile $BLANC @((Texte 'Copie de la sauvegarde du DPI non activée' 11 $true $GRIS), (Texte 'Elle s''active dans Tessera par l''administrateur, après les avis demandés par l''établissement.')))) }
  if (-not $c.dpiSources.Count) { return @((Pile $BLANC @((Texte 'Ce poste ne reçoit pas de sauvegarde du DPI' 11 $true), (Texte ('Le poste et le dossier sont désignés par l''administrateur dans Tessera. Nom de ce poste : ' + $env:COMPUTERNAME + '.'))))) }
  $m = Mot-Etat 'dpi'; $x = $script:etat['dpi']; $p = Prochaine 'dpi'
  $l = @((Pile $BLANC @((Texte ('Copie chiffrée : ' + $m[0].ToLower()) 11 $true $m[1]), (Texte $x.texte), (Texte ('Dernière : ' + (Quand (En-Date $x.faite)) + $(if ($p) { ' · Prochaine : ' + $(if ($p -le (Get-Date)) { 'dans un instant' } else { Quand $p }) } else { '' })) 9 $false $GRIS), (Bouton 'Copier maintenant' 'dpi'))))
  $d = @((Texte 'Dossier d''origine, seulement lu' 11 $true)); foreach ($s in $c.dpiSources) { $d += (Texte ($s.service + ' : ' + $s.dossier)) }
  $d += (Texte ('Anciennes copies gardées ' + $c.dpiGarde + ' jours. Repère de la clé, à comparer avec celui de Tessera : ' + (Repere-Dpi $c.dpiCle) + '.') 9 $false $GRIS)
  $l += (Pile $BLANC $d); return $l
}
function Carte-Alertes {
  $a = @(Alertes); if (-not $a.Count) { return $null }
  $l = @((Texte ($a.Count.ToString() + $(if ($a.Count -gt 1) { ' points à vérifier' } else { ' point à vérifier' })) 11 $true $ORANGE))
  foreach ($x in $a) { $l += (Texte ('• ' + $x)) }
  if (($a -join ' ') -match 'existantes? .*chang|absente|existante\(s\)') { $l += (Texte 'Prévenir l''administrateur de Tessera. La restauration se fait dans Tessera : Paramètres, Données et conservation, Sauvegardes et exports.' 9 $false $GRIS) }
  $l += (Bouton 'Ouvrir Tessera' 'ouvrir')
  return (Pile $FOND_ORANGE $l)
}
function Carte-Communs {
  $c = $script:communs; $le = En-Date $c.enregistreLe
  $l = @((Texte 'Réglages communs à tous les postes' 11 $true), (Texte ('Enregistrés par l''administrateur depuis Tessera' + $(if ($le) { ', ' + (Quand $le) } else { '' }) + '. Non modifiables ici.') 9 $false $GRIS),
    (Texte ('Copie locale : toutes les ' + $c.locale + ' minutes')), (Texte ('Copie de secours : ' + $(if ($c.chemin) { 'toutes les ' + $c.secours + ' minutes, vers ' + $c.chemin } else { 'aucun dossier' }))),
    (Texte ('Sans réseau : ' + $(if ($c.relais) { 'dossier relais ' + $c.relais } else { 'pas de dossier relais' }) + $(if ($c.navette) { ', clé navette' } else { '' }))), (Texte ('Clé USB : ' + $(if ($c.usb) { 'alerte après ' + $c.usbDelai + ' heures sans clé à jour' + $(if ($c.usbChiffree) { ', BitLocker exigé' } else { '' }) } else { 'non activée' }))), (Texte ('Sauvegarde du DPI : ' + $(if ($c.dpiActif) { 'copie chiffrée ' + $(if ($c.dpiSources.Count) { 'faite par ce poste, toutes les ' + $c.dpi + ' minutes' } else { 'faite par un autre poste' }) } else { 'non activée' }))), (Texte ('Copie suspendue au-delà de ' + $c.seuil + ' saisies changées')), (Texte ('Contrôle d''intégrité : toutes les ' + $c.integrite + ' minutes')))
  if (-not $script:reseauOk) { $l += (Texte 'Dossier réseau injoignable : derniers réglages reçus appliqués.' 9.5 $true $ORANGE) }
  if ($script:modifiables) { $l += (Texte 'Cette session Windows peut modifier le fichier des réglages communs. Normal pour l''administrateur ; sinon, le dossier « gardien » du réseau est à mettre en lecture seule.' 9 $false $ORANGE) }
  return (Pile $BLANC $l)
}
function Afficher {
  if (-not $script:fenetre) { return }
  $a = @(Alertes)
  foreach ($b in $menu.Controls) { if ($b -is [System.Windows.Forms.Button]) {
    $k = [string]$b.Tag; $b.BackColor = $(if ($k -eq $script:page) { $BLEU } else { $NUIT })
    $b.Text = $PAGES[$k] + $(if ($k -eq 'vue' -and $a.Count) { '  (' + $a.Count + ')' } elseif ($k -eq 'reseau' -and -not $script:reseauOk) { '  (coupé)' } elseif ($k -eq 'usb' -and ((Usb-Retard) -or @($script:etat['usb'].anomalies | Where-Object { $_ }).Count)) { '  (!)' } elseif (($NOMS.Contains($k) -or $k -eq 'dpi') -and @($script:etat[$k].anomalies | Where-Object { $_ }).Count) { '  (!)' } else { '' })
  } }
  $t = 'Tessera, gardien : ' + $(if ($a.Count) { $a.Count.ToString() + ' point(s) à vérifier' } elseif (-not $script:reseauOk) { 'réseau coupé' } else { 'tout est à jour' }); $icone.Text = $t
  $corps.SuspendLayout()
  $anciens = @($corps.Controls); $corps.Controls.Clear(); foreach ($x in $anciens) { $x.Dispose() }
  $l = @((Texte $PAGES[$script:page] 16 $true))
  switch ($script:page) {
    'vue' {
      if ($a.Count) { $l += (Carte-Alertes) } else { $l += (Pile $BLANC @((Texte $(if ($script:reseauOk) { 'Rien à signaler' } else { 'Réseau coupé : Tessera reste utilisable avec la copie de ce poste' }) 11 $true $(if ($script:reseauOk) { $VERT } else { $ORANGE })))) }
      foreach ($k in $NOMS.Keys) { $l += (Carte $k) }
    }
    'locale' {
      $l += (Texte 'Tessera est copié sur ce poste et contrôlé fichier par fichier : un fichier modifié est remplacé.' 9.5 $false $GRIS)
      $l += (Carte 'locale'); $l += (Pile $BLANC @((Texte ('Version de ce poste : ' + (Version-App (Join-Path $Racine 'app')))), (Texte ('Version du dossier réseau : ' + $(if ($script:versionReseau) { $script:versionReseau } else { 'inconnue' }))), (Texte ('Dossier : ' + $Racine)), (Texte ('Copie des données sur ce poste : ' + $(if (Copie-Donnees-Voulue) { 'oui' } else { 'non' })))))
    }
    'secours' {
      $l += (Texte 'Copie vers un autre dossier du réseau. Un seul poste la fait à chaque échéance. Une saisie changée n''est jamais recopiée.' 9.5 $false $GRIS)
      $l += (Carte 'secours'); if ($script:communs.chemin) { $l += (Pile $BLANC @((Texte ('Dossier principal : ' + $script:donnees)), (Texte ('Dossier de secours : ' + $script:communs.chemin)))) }
    }
    'integrite' {
      $l += (Texte 'Contrôle sans aucune clé : le gardien ne lit ni les patients ni les saisies.' 9.5 $false $GRIS)
      $l += (Carte-Alertes); $l += (Carte 'integrite')
      $l += (Pile $BLANC @((Texte 'Ce qui est contrôlé' 11 $true), (Texte '• Application de ce poste : chaque fichier comparé à son empreinte'), (Texte '• Coffre : lisible, jamais revenu en arrière'), (Texte '• Saisies changées ou absentes, par comparaison avec le dossier de secours'), (Texte '• Fichiers inconnus dans le dossier principal (jamais ouverts)')))
    }
    'reseau' { $l += @(Cartes-Reseau) }
    'usb' {
      $l += (Texte 'Copie complète de Tessera et des données chiffrées, pour tout reconstituer si le réseau et les postes sont perdus.' 9.5 $false $GRIS)
      $l += @(Cartes-Usb)
    }
    'dpi' {
      $l += (Texte 'Copie chiffrée de la sauvegarde du dossier patient informatisé, lisible seulement dans Tessera, pour ne pas dépendre d''un seul poste. L''original n''est jamais modifié.' 9.5 $false $GRIS)
      $l += @(Cartes-Dpi)
    }
    'reglages' {
      $l += (Carte-Communs)
      $n = New-Object System.Windows.Forms.CheckBox; $n.Text = 'Me prévenir par une notification en cas d''anomalie'; $n.AutoSize = $true; $n.Font = New-Object System.Drawing.Font('Segoe UI', 9.5); $n.Checked = $script:notifications
      $n.Add_CheckedChanged({ $script:notifications = $this.Checked; Ecrire-Json $F_CHOIX ([ordered]@{ notifications = $script:notifications }) })
      $l += (Pile $BLANC @((Texte 'Mes choix sur ce poste' 11 $true), $n))
      $l += (Pile $BLANC @((Texte 'Une erreur sur ce poste ?' 11 $true), (Texte 'Windows, réseau, copies, gardien, clés USB et navigateur essayés en quelques minutes. Rien n''est modifié ; un rapport sans aucun nom est déposé sur le bureau.' 9.5 $false $GRIS), (Bouton 'Tester ce poste' 'tester')))
      $l += (Texte ('Gardien ' + $VERSION + '. Lancé à l''ouverture de la session Windows.') 9 $false $GRIS)
    }
    'journal' {
      $j = New-Object System.Windows.Forms.TextBox; $j.Multiline = $true; $j.ReadOnly = $true; $j.ScrollBars = 'Vertical'; $j.BackColor = $BLANC; $j.Font = New-Object System.Drawing.Font('Segoe UI', 9); $j.Size = New-Object System.Drawing.Size(($COLONNE + 28), 440); $j.AccessibleName = 'Journal du gardien'
      $lignes = @(); if (Test-Path -LiteralPath $F_JOURNAL) { $lignes = @(Get-Content -LiteralPath $F_JOURNAL -Encoding UTF8 -Tail 200) }
      [array]::Reverse($lignes); $j.Text = (($lignes | ForEach-Object { $_ -replace "`t", '   ' }) -join "`r`n"); $l += $j
    }
  }
  foreach ($x in $l) { if ($x) { $corps.Controls.Add($x) } }
  $corps.ResumeLayout($true)
}
function Montrer([string]$page) { if ($page) { $script:page = $page }; Afficher; $fenetre.Show(); if ($fenetre.WindowState -eq 'Minimized') { $fenetre.WindowState = 'Normal' }; $fenetre.Activate() }
function Executer-Commande([string]$commande) {
  try {
    if ($PAGES.Contains($commande) -and -not $NOMS.Contains($commande) -and $commande -ne 'dpi') { Montrer $commande }
    elseif ($commande -like 'page:*') { Montrer $commande.Substring(5) }
    elseif ($commande -match '^(navette|preparer|usb|preparer-a|preparer-b):[A-Z]:$' -or $commande -eq 'relais') { Demander $commande }
    elseif ($commande -eq 'ouvrir') { Ouvrir-Tessera }
    elseif ($commande -eq 'tester') {
      # Essais du poste, dans leur propre fenêtre ; rapport sans aucun nom sur le bureau (tester-poste.ps1)
      $essais = Join-Path $PSScriptRoot 'tester-poste.ps1'; if (-not (Test-Path -LiteralPath $essais)) { $essais = Join-Path $Reseau 'tester-poste.ps1' }
      Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + $essais + '" -Reseau "' + $Reseau.TrimEnd('\') + '" -Racine "' + $Racine.TrimEnd('\') + '"')
    }
    elseif ($commande -eq 'incident') { Ouvrir-Tessera; $icone.ShowBalloonTip(8000, 'Déclarer un incident', 'Dans Tessera : Paramètres, puis Mode secours.', [System.Windows.Forms.ToolTipIcon]::Info) }
    elseif ($commande -eq 'tout') { Demander 'locale'; if ($script:communs.chemin) { Demander 'secours!' } }
    elseif ($commande -eq 'secours') { Demander 'secours!' }
    elseif ($commande -eq 'quitter') { $script:quitter = $true; Noter 'Gardien' 'Quitté par l''agent.'; $fenetre.Close(); [System.Windows.Forms.Application]::ExitThread() }
    else { Demander $commande }
  } catch { Noter 'Gardien' ('Erreur : ' + $_.Exception.Message) }
}

# --- Actions : un processus à part, un seul à la fois, pour que la fenêtre réponde toujours
function Demarrer-Action([string]$demande) {
  $quoi = $demande.TrimEnd('!'); $cleUsb = ''; if ($quoi -match '^(navette|preparer|usb|preparer-a|preparer-b):([A-Z]:)$') { $quoi = $Matches[1]; $cleUsb = $Matches[2] }
  $f = Join-Path $DOSSIER ('resultat-' + $quoi + '.json')
  if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force }
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $PSCommandPath + '" -Reseau "' + $Reseau + '" -Racine "' + $Racine + '" -Action ' + $quoi + $(if ($demande.EndsWith('!')) { ' -Maintenant' } else { '' }) + $(if ($cleUsb) { ' -Cle ' + $cleUsb } else { '' })
  $script:enCours = $quoi; $script:debut = Get-Date
  $script:processus = Start-Process -FilePath $ps -ArgumentList $arguments -WindowStyle Hidden -PassThru
  if ($quoi -ne 'reglages') { Afficher }
}
function Finir-Action {
  $quoi = $script:enCours; $f = Join-Path $DOSSIER ('resultat-' + $quoi + '.json'); $r = Lire-Json $f
  $script:processus.Dispose(); $script:processus = $null; $script:enCours = ''
  if ($quoi -eq 'reglages') {
    $script:relu = Get-Date
    if ($r -and $r.code -eq 0) {
      $script:modifiables = [bool]$r.modifiables; $script:versionReseau = [string]$r.version; $script:donnees = [string]$r.donnees; $script:usbVue = [string]$r.usb
      if (-not $r.actif) { Noter 'Gardien' 'Arrêté : désactivé par l''administrateur.'; $script:quitter = $true; $fenetre.Close(); [System.Windows.Forms.Application]::ExitThread(); return }
      $n = Normaliser (Lire-Json $F_COMMUNS)
      if ($n) { if ($n.enregistreLe -ne $script:communs.enregistreLe) { Noter 'Réglages' 'Nouveaux réglages communs appliqués.' }; $script:communs = $n }
    }
    Afficher; return
  }
  if (-not $r) { $r = Resultat 1 'Action non faite : dossier réseau injoignable, ou script bloqué sur ce poste.' }
  if ($quoi -like 'preparer*') {
    $titreCle = $(if ($quoi -eq 'preparer') { 'Clé navette' } else { 'Clé USB' })
    Noter $titreCle $r.texte; $icone.ShowBalloonTip(6000, $titreCle, [string]$r.texte, [System.Windows.Forms.ToolTipIcon]::Info)
    $script:cles = @(); $script:clesFaites = @{}; Afficher; return   # la clé est relue au battement suivant
  }
  $nouveau = Enregistrer-Resultat $script:etat $quoi $r
  if ($quoi -eq 'navette' -and $r.code -eq 0 -and $r.texte -notlike 'Rien*' -and $script:notifications) { $icone.ShowBalloonTip(8000, 'Clé navette', ([string]$r.texte + ' Éjecter la clé avant de la retirer.'), [System.Windows.Forms.ToolTipIcon]::Info) }
  if ($quoi -eq 'usb' -and $r.code -eq 0 -and $script:notifications) { $icone.ShowBalloonTip(8000, 'Clé USB', ([string]$r.texte + ' Éjecter la clé avant de la retirer.'), [System.Windows.Forms.ToolTipIcon]::Info) }
  if ($nouveau -and @($r.anomalies | Where-Object { $_ }).Count) { Prevenir 'Tessera : à vérifier' (@($r.anomalies)[0]) }
  if ($r.code -eq 1) { $script:sondee = [datetime]::MinValue }   # l'état du réseau est relu tout de suite
  Afficher
}
function Sonder {
  # Le dossier réseau répond-il ? Demandé à part : un partage coupé peut mettre longtemps à répondre
  $ok = $null
  if ($script:sonde) {
    if ($script:sonde.attente.IsCompleted) { try { $ok = [bool]($script:sonde.ps.EndInvoke($script:sonde.attente) | Select-Object -Last 1) } catch { $ok = $false }; $script:sonde.ps.Dispose(); $script:sonde = $null }
    elseif (((Get-Date) - $script:sondee).TotalSeconds -gt 15) { $ok = $false }
  } elseif (((Get-Date) - $script:sondee).TotalSeconds -ge 30) {
    $ps = [powershell]::Create(); [void]$ps.AddScript('param($f) [System.IO.File]::Exists($f)').AddArgument((Join-Path $Reseau 'app\index.html'))
    $script:sondee = Get-Date; $script:sonde = @{ ps = $ps; attente = $ps.BeginInvoke() }
  }
  if ($null -eq $ok -or $ok -eq $script:reseauOk) { return }
  $script:reseauOk = $ok
  if ($ok) { $script:coupe = $null; $script:relu = [datetime]::MinValue; Noter 'Réseau' 'Dossier principal de nouveau joignable.' }
  else { $script:coupe = Get-Date; Noter 'Réseau' 'Dossier principal injoignable : copie du poste utilisée.' }
  Afficher
}
function Relever-Cles {
  # Clés USB branchées : seule la présence du repère est regardée, jamais le contenu d'une autre clé
  if (-not $script:communs.navette -and -not $script:communs.usb) { return }
  $l = @([System.IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Removable' } | Where-Object { $_.IsReady } | ForEach-Object { $_.Name.Substring(0, 2) })
  if (($l -join ',') -eq ((@($script:cles) | ForEach-Object { $_.lettre }) -join ',')) { return }
  $script:cles = @($l | ForEach-Object { @{ lettre = $_; navette = [System.IO.File]::Exists($_ + '\' + $REPERE); copie = $(if ([System.IO.File]::Exists($_ + '\' + $REPERE_CLE)) { [string](Lire-Repere-Cle ($_ + '\')).nom } else { '' }); numero = (Numero-Cle $_) } })
  foreach ($k in @($script:clesFaites.Keys)) { if ($l -notcontains $k) { $script:clesFaites.Remove($k) } }
  if (@('reseau', 'usb') -contains $script:page) { Afficher }
}
function Battement {
  if ($script:quitter) { return }
  Sonder; Relever-Cles
  if ($script:processus) {
    if ($script:processus.HasExited) { Finir-Action }
    elseif (((Get-Date) - $script:debut).TotalHours -gt 2) { $script:processus.Kill(); $script:processus.WaitForExit(5000) | Out-Null; Finir-Action }
    return
  }
  if ($script:reseauOk -and (Get-Date) -ge $script:relu.AddMinutes(15)) { Demarrer-Action 'reglages'; return }
  if ($script:file.Count) { $d = $script:file[0]; $script:file.RemoveAt(0); Demarrer-Action $d; return }
  if (-not $script:reseauOk) {
    foreach ($k in $script:cles) { if ($k.navette -and (-not $script:clesFaites[$k.lettre] -or (Get-Date) -ge $script:clesFaites[$k.lettre].AddMinutes($script:communs.echange))) { $script:clesFaites[$k.lettre] = Get-Date; Demarrer-Action ('navette:' + $k.lettre); return } }
    $e = En-Date $script:etat['relais'].essai
    if ($script:communs.relais -and (Get-Date) -ge $script:coupe.AddMinutes($script:communs.delai) -and (-not $e -or (Get-Date) -ge $e.AddMinutes($script:communs.echange))) { Demarrer-Action 'relais' }
    return
  }
  # Clé de reconstitution : au branchement, puis à la fréquence réglée tant qu'elle reste branchée
  if ($script:communs.usb) { foreach ($k in $script:cles) { if ($k.copie -and (-not $script:clesFaites[$k.lettre] -or (Get-Date) -ge $script:clesFaites[$k.lettre].AddMinutes($script:communs.usbFrequence))) { $script:clesFaites[$k.lettre] = Get-Date; Demarrer-Action ('usb:' + $k.lettre); return } } }
  foreach ($k in (@($NOMS.Keys) + @('dpi'))) { $p = Prochaine $k; if ($p -and $p -le (Get-Date)) { Demarrer-Action $k; return } }
}

$fenetre = New-Object System.Windows.Forms.Form
$fenetre.Text = 'Tessera Santé : gardien de ce poste'; $fenetre.ClientSize = New-Object System.Drawing.Size(960, 640); $fenetre.MinimumSize = New-Object System.Drawing.Size(700, 420); $fenetre.StartPosition = 'CenterScreen'; $fenetre.BackColor = $FOND
$fichierIcone = Join-Path $Racine 'app\img\gardien.ico'
$dessin = [System.Drawing.SystemIcons]::Information; if (Test-Path -LiteralPath $fichierIcone) { try { $dessin = New-Object System.Drawing.Icon($fichierIcone) } catch { } }
$fenetre.Icon = $dessin
$corps = New-Object System.Windows.Forms.FlowLayoutPanel; $corps.Dock = 'Fill'; $corps.FlowDirection = 'TopDown'; $corps.WrapContents = $false; $corps.AutoScroll = $true; $corps.Padding = New-Object System.Windows.Forms.Padding(20, 16, 10, 16)
$menu = New-Object System.Windows.Forms.FlowLayoutPanel; $menu.Dock = 'Left'; $menu.Width = 220; $menu.FlowDirection = 'TopDown'; $menu.WrapContents = $false; $menu.BackColor = $NUIT; $menu.Padding = New-Object System.Windows.Forms.Padding(0, 12, 0, 0)
$titre = Texte 'Gardien' 14 $true $BLANC 200; $titre.Margin = New-Object System.Windows.Forms.Padding(14, 0, 0, 12); $menu.Controls.Add($titre)
foreach ($k in $PAGES.Keys) {
  $b = New-Object System.Windows.Forms.Button; $b.Tag = $k; $b.Text = $PAGES[$k]; $b.Size = New-Object System.Drawing.Size(220, 38); $b.Margin = New-Object System.Windows.Forms.Padding(0); $b.FlatStyle = 'Flat'; $b.FlatAppearance.BorderSize = 0
  $b.TextAlign = 'MiddleLeft'; $b.Padding = New-Object System.Windows.Forms.Padding(12, 0, 0, 0); $b.ForeColor = $BLANC; $b.Font = New-Object System.Drawing.Font('Segoe UI', 10); $b.Add_Click({ Executer-Commande ('page:' + $this.Tag) }); $menu.Controls.Add($b)
}
$fenetre.Controls.Add($corps); $fenetre.Controls.Add($menu)
# Fermer la fenêtre ne quitte pas le gardien : l'icône reste près de l'horloge (sauf fermeture de Windows)
$fenetre.Add_FormClosing({ if (-not $script:quitter -and $_.CloseReason -eq 'UserClosing') { $_.Cancel = $true; $fenetre.Hide(); if (-not $script:prevenu) { $script:prevenu = $true; $icone.ShowBalloonTip(5000, 'Gardien de Tessera', 'Il continue près de l''horloge.', [System.Windows.Forms.ToolTipIcon]::Info) } } })

$icone = New-Object System.Windows.Forms.NotifyIcon; $icone.Icon = $dessin; $icone.Text = 'Tessera, gardien'
$choix = New-Object System.Windows.Forms.ContextMenuStrip
foreach ($x in @(@('Ouvrir le tableau de bord', 'vue'), @('Ouvrir Tessera', 'ouvrir'), $null, @('Tout copier maintenant', 'tout'), @('Contrôler l''intégrité', 'integrite'), $null, @('Déclarer un incident…', 'incident'), $null, @('Réglages…', 'reglages'), @('Ouvrir le journal', 'journal'), $null, @('Quitter', 'quitter'))) {
  if (-not $x) { [void]$choix.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator)); continue }
  $m = New-Object System.Windows.Forms.ToolStripMenuItem($x[0]); $m.Tag = $x[1]; $m.Add_Click({ Executer-Commande ([string]$this.Tag) }); [void]$choix.Items.Add($m)
}
$icone.ContextMenuStrip = $choix; $icone.Add_DoubleClick({ Montrer 'vue' })

if ($Captures) {
  $script:donnees = Dossier-Donnees; $script:versionReseau = Version-App (Join-Path $Reseau 'app')
  $fenetre.Show()
  foreach ($k in $PAGES.Keys) {
    $script:page = $k; Afficher; [System.Windows.Forms.Application]::DoEvents()
    $image = New-Object System.Drawing.Bitmap($fenetre.Width, $fenetre.Height); $fenetre.DrawToBitmap($image, (New-Object System.Drawing.Rectangle(0, 0, $fenetre.Width, $fenetre.Height)))
    $image.Save((Join-Path $Captures ('gardien-' + $k + '.png')), [System.Drawing.Imaging.ImageFormat]::Png); $image.Dispose()
    Write-Host ('Page ' + $k + ' : ' + $corps.Controls.Count + ' élément(s)')
  }
  $script:quitter = $true; $fenetre.Close(); $icone.Dispose(); exit 0
}
$minuteur = New-Object System.Windows.Forms.Timer; $minuteur.Interval = 3000
$minuteur.Add_Tick({ try { Battement } catch { Noter 'Gardien' ('Erreur : ' + $_.Exception.Message) } })
if ($script:reseauOk) { $script:file.Add('locale') }   # copie du poste contrôlée à chaque ouverture de session
Noter 'Gardien' ('Démarré (version ' + $VERSION + ').')
$icone.Visible = $true; Afficher; $minuteur.Start()
try { [System.Windows.Forms.Application]::Run() } finally { $minuteur.Stop(); $icone.Visible = $false; $icone.Dispose() }
exit 0
