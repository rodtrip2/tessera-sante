# SPDX-License-Identifier: EUPL-1.2
#
# Tessera Santé : copie du dossier des données vers le dossier de secours, par robocopy.
# À lancer par une tâche planifiée Windows (toutes les 15 à 30 minutes), de préférence sur un serveur,
# sous un compte de service qui a accès en lecture et écriture aux deux dossiers.
# Mode d'emploi : kit/09-dossier-secours-robocopy.md (fiche du service informatique).
#
# Ce que fait le script :
#   - contrôles avant copie (dossier principal valide et non déplacé ; dossier de secours vide ou copie des
#     mêmes données ; rôles des deux dossiers non inversés) : en cas de doute, il s'arrête sans rien copier ;
#   - copie SANS JAMAIS SUPPRIMER (pas de /MIR ni de /PURGE) et sans écraser un fichier plus récent du côté
#     du secours (/XO) : un dossier principal vidé ou abîmé ne détruit pas le secours ;
#   - une saisie (ou un fichier joint) ne change jamais une fois écrite : si elle a changé dans le dossier principal
#     (rançongiciel, fichier abîmé), elle n'est PAS recopiée, la bonne version reste dans le secours. Les saisies
#     changées sont listées dans saisies-changees.txt du dossier de secours et signalées dans Tessera ;
#   - plus de $Seuil saisies changées : copie suspendue, rien n'est copié. Elle reprend d'elle-même quand les saisies
#     sont restaurées, ou après un passage à la main avec -Accepter (vérification faite par le service informatique) ;
#   - exclusions : exports (fichiers en clair, choix du porteur), instantanés (reconstruits automatiquement),
#     jeu de formation (fictif), fichiers temporaires du navigateur (*.crswap), fichiers d'état propres à
#     chaque dossier ;
#   - mise à jour de miroir-etat.json dans les deux dossiers (rôle, date, poste) : l'outil reconnaît ainsi le
#     dossier de secours et alerte l'administrateur après 24 h sans copie.
#   - copie locale limitée à des services (choix de l'administrateur dans Tessera, poste par poste) : les saisies
#     des autres services, listées sans aucun contenu dans tri-copies\<copie>.txt du dossier principal par Tessera
#     ouvert, ne sont pas copiées ; celles qui étaient dans la copie en sont retirées, seulement si le même fichier
#     existe à l'identique dans le dossier principal. Une saisie pas encore classée est copiée.
#   - copie chiffrée de la sauvegarde du dossier patient informatisé (sauvegarde-dpi, écrite par le gardien) : copiée comme
#     le reste ; une copie retirée du dossier principal n'est retirée d'ici que si elle est plus vieille de quelques jours
#     (7 par défaut) que la plus récente du dossier principal. Dossier principal vidé : rien n'est retiré.
# Le retour après une panne (saisies faites sur le dossier de secours) se fait dans l'outil :
# Administration → Sauvegardes et exports → Synchroniser maintenant (jamais par ce script en sens inverse).
#
# Codes de sortie : 0 = copie faite ; 1 = arrêt sur un contrôle ; 2 = erreur de robocopy (voir le journal) ;
# 3 = copie suspendue, trop de saisies existantes ont changé.

param(
  # Dossier des données de l'outil (chemin UNC conseillé)
  [string]$Principal = '\\serveur-donnees\partage\TesseraSante',
  # Dossier de secours, sur un autre serveur de préférence
  [string]$Secours = '\\serveur-secours\partage\TesseraSante-secours',
  # Sous-dossier des exports (réglage « Dossier des exports » de l'outil, « exports » par défaut)
  [string]$Exports = 'exports',
  # Journal du script (résumé) ; le détail de robocopy va dans le même dossier, fichier « -detail »
  [string]$Journal = (Join-Path $env:ProgramData 'TesseraSante\miroir-robocopy.log'),
  # Nature de la copie : 'serveur' (dossier de secours du service) ou 'local' (copie locale d'un poste désigné
  # pour le travail hors réseau, document 10 ; $Secours est alors un dossier du disque du poste, ex. C:\TesseraSante-local)
  # ou 'cle' (clé USB de reconstitution, copiée par le gardien)
  [ValidateSet('serveur', 'local', 'cle')][string]$Type = 'serveur',
  # Clé USB : son numéro et son nom, affichés dans Tessera (« Clé A »)
  [string]$Identifiant = '',
  [string]$Libelle = '',
  # Nombre de saisies existantes changées au-delà duquel la copie est suspendue
  [ValidateRange(0, 1000000)][int]$Seuil = 20,
  # À la main, après vérification : les saisies changées à ce jour ne suspendent plus la copie (jamais recopiées pour autant)
  [switch]$Accepter,
  # Commande robocopy (modifiable pour les tests)
  [string]$Robocopy = 'robocopy.exe'
)

$ErrorActionPreference = 'Stop'
$utf8 = New-Object System.Text.UTF8Encoding $false

function Ecrire-Journal([string]$texte) {
  $ligne = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $texte
  Add-Content -LiteralPath $Journal -Value $ligne -Encoding UTF8
  Write-Output $ligne
}
function Lire-Json([string]$chemin) {
  if (-not (Test-Path -LiteralPath $chemin)) { return $null }
  try { return ([System.IO.File]::ReadAllText($chemin, $utf8) | ConvertFrom-Json) } catch { return 'illisible' }
}
function Arreter([string]$motif) { Ecrire-Journal ('ARRÊT sans copie : ' + $motif); exit 1 }

# Journal : dossier créé si besoin, rotation au-delà de 5 Mo
$dossierJournal = Split-Path -Parent $Journal
if ($dossierJournal -and -not (Test-Path -LiteralPath $dossierJournal)) { New-Item -ItemType Directory -Path $dossierJournal -Force | Out-Null }
$Detail = [System.IO.Path]::ChangeExtension($Journal, $null).TrimEnd('.') + '-detail.log'
foreach ($f in @($Journal, $Detail)) {
  if ((Test-Path -LiteralPath $f) -and (Get-Item -LiteralPath $f).Length -gt 5MB) { Move-Item -LiteralPath $f -Destination ($f + '.ancien') -Force }
}

# ------------------------------------------------------------------ Contrôles avant copie
if (-not (Test-Path -LiteralPath $Principal)) { Arreter ('dossier principal inaccessible : ' + $Principal) }
if (-not (Test-Path -LiteralPath $Secours)) { Arreter ('dossier de secours inaccessible : ' + $Secours + ' (créez-le, vide, avant la première copie)') }
if ((Resolve-Path -LiteralPath $Principal).ProviderPath -eq (Resolve-Path -LiteralPath $Secours).ProviderPath) { Arreter 'les deux chemins désignent le même dossier' }
if (Test-Path -LiteralPath (Join-Path $Principal 'deplace.json')) { Arreter 'le dossier principal a été déplacé (deplace.json) : mettez à jour le chemin du script' }

$coffreP = Lire-Json (Join-Path $Principal 'coffre.json')
if ($null -eq $coffreP -or $coffreP -eq 'illisible' -or -not $coffreP.creeLe) { Arreter 'coffre du dossier principal absent ou illisible : rien n''est copié, pour ne pas abîmer le secours' }

$etatP = Lire-Json (Join-Path $Principal 'miroir-etat.json')
if ($etatP -and $etatP -ne 'illisible' -and $etatP.role -eq 'secours') { Arreter 'le dossier indiqué comme principal est un dossier de secours : chemins inversés ?' }

$coffreS = Lire-Json (Join-Path $Secours 'coffre.json')
if ($coffreS -eq 'illisible') { Arreter 'coffre du dossier de secours illisible : vérifiez ce dossier' }
if ($null -ne $coffreS) {
  if ($coffreS.creeLe -ne $coffreP.creeLe) { Arreter 'le dossier de secours contient d''autres données (autre service ou établissement)' }
} else {
  $contenu = @(Get-ChildItem -LiteralPath $Secours -Force | Where-Object { $_.Name -ne 'miroir-etat.json' })
  if ($contenu.Count -gt 0) { Arreter 'le dossier de secours n''est pas vide et ne contient pas ces données' }
}
$etatS = Lire-Json (Join-Path $Secours 'miroir-etat.json')
if ($etatS -and $etatS -ne 'illisible' -and $etatS.role -eq 'principal') { Arreter 'le dossier de secours est marqué comme dossier principal : chemins inversés ?' }

# ------------------------------------------------------------------ Tri par service (copie locale d'un poste)
# Identifiant de cette copie : celui déjà inscrit dans le dossier de secours (par l'outil ou un passage précédent),
# sinon un identifiant propre à la machine ; l'outil et le script tiennent ainsi à jour la même entrée.
$id = $null
if ($etatS -and $etatS -ne 'illisible' -and $etatS.id) { $id = [string]$etatS.id }
if (-not $id -and $Type -eq 'cle' -and $Identifiant -match '^[\w-]{1,60}$') { $id = 'cle-' + $Identifiant }
if (-not $id) { $id = 'robocopy-' + $(if ($Type -eq 'local') { 'local-' } else { '' }) + $env:COMPUTERNAME }
$tri = $null; $services = @(); $absents = New-Object 'System.Collections.Generic.List[string]'; $erreursTri = 0; $retires = 0
$partielle = Join-Path $Secours 'copie-partielle.json'
$motifSaisie = '^modules/([A-Za-z][\w.@-]{0,100})/evenements/(?:\d+/){0,3}([\w.@-]{8,200}\.enc)$'
function Ajouter-Tri([string]$chemin) {
  # Une saisie est reconnue par son journal et son nom ; $tri : journal -> noms à laisser hors de la copie
  if ($chemin -notmatch $motifSaisie) { return $false }
  if (-not $tri.ContainsKey($Matches[1])) { $tri[$Matches[1]] = New-Object 'System.Collections.Generic.HashSet[string]' }
  [void]$tri[$Matches[1]].Add($Matches[2])
  return $true
}
$liste = Join-Path $Principal ('tri-copies\' + $id + '.txt')
if ($Type -eq 'local' -and $id -match '^[\w-]{1,80}$' -and (Test-Path -LiteralPath $liste)) {
  $tri = @{}; $lisible = $false
  try {
    $lignes = [System.IO.File]::ReadAllLines($liste, $utf8)
    $n = $lignes.Count - 2
    if ($n -ge 0 -and $lignes[0] -match '^tessera-tri 1 \S+ services=([\w.,-]*)$' -and $lignes[$n + 1] -eq ('fin ' + $n)) {
      $services = @($Matches[1] -split ',' | Where-Object { $_ }); $lisible = $true
      for ($i = 1; $i -le $n; $i++) { if (-not (Ajouter-Tri $lignes[$i])) { $lisible = $false; break } }
    }
  } catch { $lisible = $false }
  if (-not $lisible) {
    # Liste coupée ou modifiée : la copie garde le tri du passage précédent
    Ecrire-Journal 'Liste de tri illisible : tri du passage précédent gardé'
    $tri = @{}; $services = @()
    if ($etatS -and $etatS -ne 'illisible' -and $etatS.services) { $services = @($etatS.services) }
    if (Test-Path -LiteralPath $partielle) { foreach ($m in [regex]::Matches([System.IO.File]::ReadAllText($partielle, $utf8), '"(modules/[^"]+\.enc)"')) { [void](Ajouter-Tri $m.Groups[1].Value) } }
  }
}

# ------------------------------------------------------------------ Saisies existantes changées
function Memes-Octets([string]$a, [string]$b) {
  if ((Get-Item -LiteralPath $a).Length -ne (Get-Item -LiteralPath $b).Length) { return $false }
  return (Get-FileHash -LiteralPath $a -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $b -Algorithm SHA256).Hash
}
# Dossiers dont les fichiers ne changent jamais une fois écrits : saisies et fichiers joints de chaque journal
$immuables = @('evenements', 'pieces', 'socle\evenements', 'socle\pieces')
$modules = Join-Path $Principal 'modules'
if (Test-Path -LiteralPath $modules) { foreach ($m in Get-ChildItem -LiteralPath $modules -Directory) { $immuables += @(('modules\' + $m.Name + '\evenements'), ('modules\' + $m.Name + '\pieces')) } }
$changees = New-Object 'System.Collections.Generic.List[string]'; $incomplets = New-Object 'System.Collections.Generic.List[object]'
foreach ($d in $immuables) {
  $source = Join-Path $Principal $d; $cible = Join-Path $Secours $d
  if (-not (Test-Path -LiteralPath $source) -or -not (Test-Path -LiteralPath $cible)) { continue }
  $copies = @{}; $racine = (Get-Item -LiteralPath $cible).FullName
  foreach ($f in (New-Object System.IO.DirectoryInfo $racine).EnumerateFiles('*.enc', [System.IO.SearchOption]::AllDirectories)) { $copies[$f.FullName.Substring($racine.Length).TrimStart('\')] = $f }
  $racine = (Get-Item -LiteralPath $source).FullName
  foreach ($f in (New-Object System.IO.DirectoryInfo $racine).EnumerateFiles('*.enc', [System.IO.SearchOption]::AllDirectories)) {
    $relatif = $f.FullName.Substring($racine.Length).TrimStart('\'); $copie = $copies[$relatif]
    if ($null -eq $copie) { continue }
    if ($f.Length -gt 0 -and ($copie.Length -eq 0 -or $copie.LastWriteTimeUtc.Year -le 1980)) { $incomplets.Add(@($f.FullName, $copie.FullName)); continue }   # copie interrompue
    $ecart = [Math]::Abs(($f.LastWriteTimeUtc - $copie.LastWriteTimeUtc).TotalSeconds)
    if ($f.Length -eq $copie.Length -and $ecart -le 2) { continue }
    try {
      # Même contenu, autre date (copie faite par Tessera) : date alignée, pour ne pas relire le fichier à chaque passage
      if (Memes-Octets $f.FullName $copie.FullName) { [System.IO.File]::SetLastWriteTimeUtc($copie.FullName, $f.LastWriteTimeUtc) }
      else { $changees.Add(($d + '\' + $relatif).Replace('\', '/')) }
    } catch { Ecrire-Journal ('Saisie non comparée : ' + $relatif + ' (' + $_.Exception.Message + ')') }
  }
}
$changees.Sort([System.StringComparer]::Ordinal)
# Saisies déjà vérifiées par le service informatique (-Accepter) : chemin et empreinte de la version changée
$fichierChangees = Join-Path $Secours 'saisies-changees.txt'; $fichierAcceptees = Join-Path $Secours 'saisies-changees-verifiees.txt'
function Empreinte([string]$chemin) { return (Get-FileHash -LiteralPath (Join-Path $Principal $chemin.Replace('/', '\')) -Algorithm SHA256).Hash }
if ($Accepter) {
  [System.IO.File]::WriteAllLines($fichierAcceptees, [string[]]@($changees | ForEach-Object { (Empreinte $_) + ' ' + $_ }), $utf8)
  Ecrire-Journal ('Vérification faite par ' + $env:USERNAME + ' : ' + $changees.Count + ' saisie(s) changée(s) ne suspendent plus la copie')
}
$aSignaler = @($changees)
if ($changees.Count -and (Test-Path -LiteralPath $fichierAcceptees)) {
  $vues = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($l in [System.IO.File]::ReadAllLines($fichierAcceptees, $utf8)) { [void]$vues.Add($l) }
  $aSignaler = @($changees | Where-Object { -not $vues.Contains((Empreinte $_) + ' ' + $_) })
}
if ($changees.Count) { [System.IO.File]::WriteAllLines($fichierChangees, [string[]]@($changees), $utf8) }
elseif (Test-Path -LiteralPath $fichierChangees) { Remove-Item -LiteralPath $fichierChangees -Force }
if ($aSignaler.Count) { Ecrire-Journal ($aSignaler.Count.ToString() + ' saisie(s) existante(s) changée(s) dans le dossier principal, non recopiée(s) : ' + $fichierChangees) }

# État des copies, lu par Tessera
$maintenant = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
function Ecrire-EtatPrincipal($entree, $derniere, [int]$codeCopie) {
  # L'état des autres dossiers de secours (copies locales des postes, autres serveurs) est conservé
  $miroirs = [ordered]@{}
  $ancien = Lire-Json (Join-Path $Principal 'miroir-etat.json')
  if ($ancien -and $ancien -ne 'illisible' -and $ancien.miroirs) { foreach ($p in $ancien.miroirs.PSObject.Properties) { $miroirs[$p.Name] = $p.Value } }
  if ($null -eq $derniere) {   # copie suspendue : date de la dernière copie faite gardée
    $avant = $miroirs[$id]; $derniere = ''
    if ($avant -and $avant.derniere) { $derniere = $avant.derniere; if ($avant.absents) { $entree.absents = $avant.absents } }
    # ConvertFrom-Json rend une date (PowerShell 6 et suivants) ou un texte
    if ($derniere -is [datetime]) { $derniere = $derniere.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ') }
  }
  $entree.derniere = $derniere
  $miroirs[$id] = $entree
  $etatPrincipal = [ordered]@{ role = 'principal'; autre = (Split-Path -Leaf $Secours); derniere = $derniere; poste = $env:COMPUTERNAME; outil = 'robocopy'; code = $codeCopie; miroirs = $miroirs }
  [System.IO.File]::WriteAllText((Join-Path $Principal 'miroir-etat.json'), ($etatPrincipal | ConvertTo-Json -Depth 5), $utf8)
}
$entree = [ordered]@{ nom = $(if ($Libelle) { $Libelle } else { Split-Path -Leaf $Secours }); type = $Type; derniere = ''; poste = $env:COMPUTERNAME; outil = 'robocopy'; absents = 0 }
if ($aSignaler.Count) { $entree.changees = $aSignaler.Count }
if ($aSignaler.Count -gt $Seuil) {
  $entree.suspendue = $maintenant
  Ecrire-EtatPrincipal $entree $null 3
  Ecrire-Journal ('COPIE SUSPENDUE : plus de ' + $Seuil + ' saisies existantes ont changé. Le dossier de secours reste dans son dernier état. Prévenir le service informatique, chercher la cause avant toute restauration.')
  exit 3
}
foreach ($x in $incomplets) { try { [System.IO.File]::Delete($x[1]) } catch { Ecrire-Journal ('Copie incomplète non remplacée : ' + $x[1]) } }   # recopiés ci-dessous

# ------------------------------------------------------------------ Copie
$exclusDossiers = @((Join-Path $Principal $Exports), (Join-Path $Principal 'instantanes'), (Join-Path $Principal 'formation'), (Join-Path $Principal 'tri-copies'))
# Journaux triés : copiés plus bas, saisie par saisie ; relevés mensuels (toutes les saisies d'un mois) laissés de côté
if ($tri) { $exclusDossiers += 'instantanes'; foreach ($j in $tri.Keys) { $exclusDossiers += (Join-Path $Principal ('modules\' + $j + '\evenements')) } }
# Copies de la sauvegarde du DPI : celles des services choisis seulement, si la copie est limitée à des services
$dpiPrincipal = Join-Path $Principal 'sauvegarde-dpi'; $dpiSecours = Join-Path $Secours 'sauvegarde-dpi'; $dpiGardes = $null
function Rangement([string]$service) {
  if ($service -match '^[A-Za-z0-9_-]{1,40}$' -and $service -notmatch '^x-' -and $service -notmatch '^(con|prn|aux|nul|com\d|lpt\d)$') { return $service }
  $x = 'x-' + ([System.BitConverter]::ToString($utf8.GetBytes($service)) -replace '-', '').ToLowerInvariant()
  return $x.Substring(0, [Math]::Min(122, $x.Length))
}
if ($tri -and (Test-Path -LiteralPath $dpiPrincipal)) {
  $dpiGardes = @($services | ForEach-Object { Rangement $_ })
  foreach ($x in Get-ChildItem -LiteralPath $dpiPrincipal -Directory) { if ($dpiGardes -notcontains $x.Name) { $exclusDossiers += $x.FullName } }
}
$exclusFichiers = @('*.crswap', 'copie-partielle.json', 'saisies-changees.txt', 'saisies-changees-verifiees.txt', 'miroir-etat.json', 'deplace.json', 'DONNEES-DEPLACEES-LISEZMOI.txt', 'FORMATION-LISEZMOI.txt')
$options = @('/R:2', '/W:5', '/FFT', '/NP', '/NDL', '/NJH', ('/LOG+:' + $Detail), '/XF') + $exclusFichiers + @('/XD') + $exclusDossiers
Ecrire-Journal ('Copie de ' + $Principal + ' vers ' + $Secours)
# Premier passage : fichiers nouveaux seulement (/XC /XN /XO : aucun fichier existant remplacé)
& $Robocopy $Principal $Secours /E /XC /XN /XO @options | Out-Null
$code = $LASTEXITCODE
# Second passage : fichiers qui changent normalement (coffre, repères, préférences…), sans les saisies ni les fichiers joints
if ($code -lt 8) { & $Robocopy $Principal $Secours /E /XO @options evenements pieces | Out-Null; $code = $code -bor $LASTEXITCODE }
# robocopy : 0 à 7 = réussite (avec ou sans fichiers copiés) ; 8 et plus = échec d'au moins un fichier
if ($code -ge 8) { Ecrire-Journal ('ÉCHEC de robocopy (code ' + $code + ') : voir ' + $Detail); exit 2 }

if ($tri) {
  $aRetirer = New-Object 'System.Collections.Generic.List[object]'
  foreach ($j in $tri.Keys) {
    $source = Join-Path $Principal ('modules\' + $j + '\evenements'); $cible = Join-Path $Secours ('modules\' + $j + '\evenements')
    if (-not (Test-Path -LiteralPath $source)) { continue }
    $racine = (Get-Item -LiteralPath $source).FullName
    foreach ($f in [System.IO.Directory]::EnumerateFiles($racine, '*.enc', [System.IO.SearchOption]::AllDirectories)) {
      $relatif = $f.Substring($racine.Length).TrimStart('\'); $vers = Join-Path $cible $relatif
      try {
        if ($tri[$j].Contains([System.IO.Path]::GetFileName($f))) {
          $absents.Add('modules/' + $j + '/evenements/' + $relatif.Replace('\', '/'))
          if ([System.IO.File]::Exists($vers)) { $aRetirer.Add(@($f, $vers, $j)) }
        } elseif (-not [System.IO.File]::Exists($vers)) {
          [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($vers))
          [System.IO.File]::Copy($f, $vers + '.crswap', $true)
          [System.IO.File]::Move($vers + '.crswap', $vers)
        }
      } catch { $erreursTri++; Ecrire-Journal ('Saisie non copiée : ' + $relatif + ' (' + $_.Exception.Message + ')') }
    }
  }
}
# La liste des saisies laissées de côté d'abord, les retraits ensuite : un passage interrompu ne fait pas croire à des saisies disparues
if ($absents.Count) {
  $absents.Sort([System.StringComparer]::Ordinal)
  [System.IO.File]::WriteAllText($partielle, ('{"v":1,"absents":["' + ($absents -join '","') + '"]}'), $utf8)
} elseif (Test-Path -LiteralPath $partielle) { Remove-Item -LiteralPath $partielle -Force }
if ($tri) {
  $reduits = @{}
  foreach ($x in $aRetirer) {
    try {
      if (Memes-Octets $x[0] $x[1]) { [System.IO.File]::Delete($x[1]); $retires++; $reduits[$x[2]] = $true }
      else { Ecrire-Journal ('Saisie différente de celle du dossier principal, laissée dans la copie : ' + (Split-Path -Leaf $x[1])) }
    } catch { $erreursTri++; Ecrire-Journal ('Saisie non retirée : ' + (Split-Path -Leaf $x[1]) + ' (' + $_.Exception.Message + ')') }
  }
  foreach ($j in $reduits.Keys) { $releves = Join-Path $Secours ('modules\' + $j + '\instantanes'); if (Test-Path -LiteralPath $releves) { Remove-Item -LiteralPath $releves -Recurse -Force } }
  Ecrire-Journal ('Copie limitée à des services : ' + $absents.Count + ' saisie(s) laissée(s) de côté, ' + $retires + ' retirée(s) de la copie')
  if ($erreursTri) { Ecrire-Journal ('ÉCHEC du tri pour ' + $erreursTri + ' saisie(s)'); exit 2 }
}

# Copies périmées de la sauvegarde du DPI (même règle que Tessera : sauvegarde-dpi.js, « perimees »)
if ((Test-Path -LiteralPath $dpiPrincipal) -and (Test-Path -LiteralPath $dpiSecours)) {
  $jours = 7; $x = Lire-Json (Join-Path $dpiPrincipal 'garde.json'); if ($x -and $x -ne 'illisible' -and [string]$x.jours -match '^([1-9]|[12]\d|30)$') { $jours = [int]$x.jours }
  $motifDpi = '^\d{8}-\d{6}-[0-9a-f]{32}\.tdpi$'; $demain = (Get-Date).ToUniversalTime().AddDays(1).ToString('yyyyMMdd-HHmmss'); $n = 0
  foreach ($d in Get-ChildItem -LiteralPath $dpiSecours -Directory) {
    $source = Join-Path $dpiPrincipal $d.Name; if (-not (Test-Path -LiteralPath $source)) { continue }
    $ici = @([System.IO.Directory]::GetFiles($source, '*.tdpi') | ForEach-Object { [System.IO.Path]::GetFileName($_) } | Where-Object { $_ -match $motifDpi -and [string]::CompareOrdinal($_.Substring(0, 15), $demain) -le 0 } | Sort-Object)
    if (-not $ici.Count) { continue }
    $presentes = New-Object 'System.Collections.Generic.HashSet[string]'; foreach ($x in $ici) { [void]$presentes.Add($x) }
    $limite = [datetime]::MinValue; if (-not [datetime]::TryParseExact($ici[-1].Substring(0, 15), 'yyyyMMdd-HHmmss', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$limite)) { continue }
    $limite = $limite.AddDays(-$jours).ToString('yyyyMMdd-HHmmss'); $horsTri = $null -ne $dpiGardes -and $dpiGardes -notcontains $d.Name
    foreach ($f in [System.IO.Directory]::GetFiles($d.FullName, '*.tdpi')) {
      $x = [System.IO.Path]::GetFileName($f); if ($x -notmatch $motifDpi) { continue }
      if ($(if ($horsTri) { $presentes.Contains($x) } else { -not $presentes.Contains($x) -and [string]::CompareOrdinal($x.Substring(0, 15), $limite) -lt 0 })) { try { [System.IO.File]::Delete($f); $n++ } catch { Ecrire-Journal ('Copie de la sauvegarde du DPI non retirée : ' + $x) } }
    }
  }
  if ($n) { Ecrire-Journal ($n.ToString() + ' ancienne(s) copie(s) de la sauvegarde du DPI retirée(s)') }
}

# Dossier de secours : son propre état
$etatSecours = [ordered]@{ role = 'secours'; id = $id; type = $Type; autre = (Split-Path -Leaf $Principal); derniere = $maintenant; poste = $env:COMPUTERNAME; outil = 'robocopy'; code = $code }
if ($tri) { $etatSecours.services = @($services) }
[System.IO.File]::WriteAllText((Join-Path $Secours 'miroir-etat.json'), ($etatSecours | ConvertTo-Json), $utf8)
# Dossier principal : date de cette copie
$entree.absents = $absents.Count
Ecrire-EtatPrincipal $entree $maintenant $code
Ecrire-Journal ('Copie terminée (code robocopy ' + $code + ')')
exit 0
