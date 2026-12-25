# SPDX-License-Identifier: EUPL-1.2
#
# Tessera Santé : essais d'un poste Windows, et rapport pour trouver d'où vient une erreur (24 décembre 2026).
# Complète les essais faits dans Tessera (Paramètres, « Options pour les développeurs ») par ce que le navigateur ne voit
# pas : Windows, PowerShell, droits des dossiers, copies, démarrage, gardien, clés USB, navigateurs, sauvegarde du DPI.
# Lancé par tester-ce-poste.cmd (double-clic) ou par le bouton « Tester ce poste » du gardien. Aucune installation, aucun
# droit d'administrateur, aucune connexion Internet.
#
# Ce que le script écrit : un rapport sur le bureau, et des dossiers « essai-tessera-… » remplis de fichiers fictifs,
# effacés à la fin. Il ne modifie ni l'application, ni les réglages, ni les saisies, et n'ouvre aucune saisie ni aucun
# document du DPI. Le rapport ne contient ni nom d'agent, ni nom de patient, ni nom de poste ou de serveur (Masquer) ; les
# noms des fichiers de la sauvegarde du DPI n'y figurent que par leur forme (lettres : A, chiffres : 9).
#
# Écrit pour fonctionner aussi quand PowerShell est restreint (mode « ConstrainedLanguage ») : chaque essai est isolé, un
# essai impossible est noté « NON ESSAYÉ » et les autres continuent.
# Codes de sortie : 0 = tout est bon ; 3 = points à surveiller ; 2 = au moins un échec. Windows PowerShell 5.1.

param(
  # Dossier réseau de Tessera (celui qui contient « app ») ; vide : dossier de ce script, ou celui noté à l'installation
  [string]$Reseau = '',
  # Dossier de Tessera sur ce poste ; vide : cherché
  [string]$Racine = '',
  # Dossier où le DPI dépose sa sauvegarde ; vide : celui des réglages du gardien
  [string]$DossierDpi = '',
  # Dossier du rapport ; vide : le bureau
  [string]$Rapport = '',
  # Ne rien demander, ne pas ouvrir le rapport
  [switch]$SansQuestion
)

$ErrorActionPreference = 'Stop'
$VERSION = '0.1.0'
$script:lignes = @(); $script:etats = @{}; $script:famille = ''; $script:aEffacer = @(); $script:serveurs = @{}
$debutTotal = Get-Date
$LIMITE = "$($ExecutionContext.SessionState.LanguageMode)" -ne 'FullLanguage'
$ici = $PSScriptRoot
$POWERSHELL = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'

# ------------------------------------------------------------------ Masquage, essais, rapport
function Masquer($texte) {
  $t = "$texte"
  foreach ($x in @(@($env:LOCALAPPDATA, '<profil>\AppData\Local'), @($env:TEMP, '<temporaire>'), @($env:USERPROFILE, '<profil>'), @($script:reseauAMasquer, '<dossier réseau>'))) { if ($x[0] -and $x[0].Length -gt 3) { $t = $t -replace [regex]::Escape($x[0]), $x[1].Replace('$', '$$') } }
  $t = [regex]::Replace($t, '\\\\[^\\\s"''<>|]+\\[^\s"''<>|]*', '<dossier réseau>')
  $t = $t -replace 'S-1-5-21-[0-9-]+', '<identifiant Windows>' -replace '\b\d{1,3}(\.\d{1,3}){3}\b', '<ip>' -replace '[\w.+-]+@[\w-]+(\.[\w-]+)+', '<courriel>'
  foreach ($x in @(@($env:USERNAME, '<agent>'), @($env:COMPUTERNAME, '<poste>'), @($env:USERDNSDOMAIN, '<domaine>'), @($env:USERDOMAIN, '<domaine>'))) { if ($x[0] -and $x[0].Length -gt 2) { $t = $t -replace ('(?<![\p{L}\d])' + [regex]::Escape($x[0]) + '(?![\p{L}\d])'), $x[1] } }
  return ($t -replace '(?i)([A-Z]:\\Users\\)[^\\\s"'']+', '$1<agent>')
}
function Famille([string]$titre) { $script:famille = $titre; Write-Host ''; Write-Host $titre -ForegroundColor Cyan }
function Note([string]$etat, $detail, [string]$conseil = '') { return @{ etat = $etat; detail = "$detail"; conseil = $conseil } }
function Duree($debut) { $ms = [int]((Get-Date) - $debut).TotalMilliseconds; if ($ms -lt 1000) { return "$ms ms" }; return ("{0:N1} s" -f ($ms / 1000)) }
function Millisecondes($debut) { return [int]((Get-Date) - $debut).TotalMilliseconds }
function Essai([string]$code, [string]$titre, [scriptblock]$bloc, [string]$conseil = '', [string]$besoin = '') {
  # Un essai rend un texte (réussi), une note (Note 'ATTENTION' …) ou une erreur (échec)
  $x = @{ code = $code; titre = $titre; famille = $script:famille; etat = 'OK'; detail = ''; conseil = ''; duree = '' }; $t = Get-Date
  if ($besoin -and @('OK', 'ATTENTION', 'INFO') -notcontains $script:etats[$besoin]) { $x.etat = 'NON ESSAYÉ'; $x.detail = 'dépend de ' + $besoin }
  else {
    try {
      $r = @(& $bloc) | Select-Object -Last 1
      if ($r -is [hashtable]) { $x.etat = $r.etat; $x.detail = $r.detail; $x.conseil = $r.conseil } else { $x.detail = "$r" }
    } catch {
      $e = $_; $x.etat = 'ÉCHEC'; $x.conseil = $conseil
      $x.detail = "$($e.Exception.Message)" -replace '[\r\n]+', ' '
      try { $x.detail += ' [' + $(if ($e.FullyQualifiedErrorId -ne $e.Exception.Message) { "$($e.FullyQualifiedErrorId), " } else { '' }) + 'ligne ' + $e.InvocationInfo.ScriptLineNumber + $(if ($e.Exception.HResult) { ', ' + ('0x{0:X8}' -f $e.Exception.HResult) } else { '' }) + ']' } catch { }
    }
  }
  $x.duree = Duree $t; $x.detail = Masquer $x.detail; $script:etats[$code] = $x.etat; $script:lignes += $x
  $c = 'Gray'; if ($x.etat -eq 'OK') { $c = 'Green' } elseif ($x.etat -eq 'ATTENTION') { $c = 'Yellow' } elseif ($x.etat -eq 'ÉCHEC') { $c = 'Red' }
  Write-Host ('  [' + $x.etat + '] ' + $code + ' ' + $titre) -ForegroundColor $c
}
function Exiger($condition, [string]$message) { if (-not $condition) { throw $message } }
function Nouveau-Dossier([string]$parent) {
  # Dossier d'essai : nom reconnaissable et unique, effacé à la fin (Effacer-Essais)
  $d = Join-Path $parent ('essai-tessera-' + [guid]::NewGuid().ToString('N').Substring(0, 10))
  New-Item -ItemType Directory -Path $d -Force | Out-Null; $script:aEffacer += $d; return $d
}
function Effacer-Essais {
  $restes = 0
  foreach ($d in $script:aEffacer) {
    if ((Split-Path -Leaf $d) -notmatch '^essai-tessera-[0-9a-f]{10}$') { continue }
    # Le navigateur sans fenêtre laisse parfois un processus qui tient son profil d'essai : seuls les programmes lancés sur ce dossier sont arrêtés
    if ($d -eq $script:temp) { try { Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object { $_.ProcessId -ne $PID -and "$($_.CommandLine)".Contains($d) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } } catch { } }
    for ($i = 0; $i -lt 15 -and (Test-Path -LiteralPath $d); $i++) { Remove-Item -LiteralPath $d -Recurse -Force -ErrorAction SilentlyContinue; if (Test-Path -LiteralPath $d) { Start-Sleep -Milliseconds 700 } }
    if (Test-Path -LiteralPath $d) { $restes++ }
  }
  $script:aEffacer = @(); return $restes
}
function Dossier-Windows([string]$nom) {
  try { return [Environment]::GetFolderPath($nom) } catch { }
  $d = @{ Desktop = 'Desktop'; MyDocuments = 'Documents' }[$nom]; if ($d) { return (Join-Path $env:USERPROFILE $d) }; return ''
}
function Lire-Json([string]$fichier) { if (-not (Test-Path -LiteralPath $fichier)) { return $null }; return (Get-Content -LiteralPath $fichier -Raw -Encoding UTF8 | ConvertFrom-Json) }
function Arrondi($x, [int]$n = 0) { return [decimal](('{0:F' + $n + '}') -f [double]$x -replace ',', '.') }
function Registre([string]$cle, [string]$nom) { try { return (Get-ItemProperty -LiteralPath $cle -Name $nom -ErrorAction Stop).$nom } catch { return $null } }
function Lancer([string]$programme, [string[]]$arguments, [int]$secondes = 90) {
  # Programme lancé à part, avec une durée maximale ; rend le code de sortie et ce qu'il a affiché
  $s = Join-Path $script:temp ('sortie-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.txt'); $e = $s + '.err'
  $p = Start-Process -FilePath $programme -ArgumentList (($arguments | ForEach-Object { if ($_ -match '[\s&()]' -and $_ -notmatch '^"') { '"' + $_ + '"' } else { $_ } }) -join ' ') -WindowStyle Hidden -PassThru -RedirectStandardOutput $s -RedirectStandardError $e
  try { $null = $p.Handle } catch { }
  $p | Wait-Process -Timeout $secondes -ErrorAction SilentlyContinue
  $fini = $p.HasExited; if (-not $fini) { $p | Stop-Process -Force -ErrorAction SilentlyContinue }
  $t = ''; foreach ($f in @($s, $e)) { if (Test-Path -LiteralPath $f) { $t += "$(Get-Content -LiteralPath $f -Raw -Encoding UTF8 -ErrorAction SilentlyContinue)" } }
  return @{ code = $(if ($fini) { $p.ExitCode } else { -999 }); texte = $t.Trim(); fini = $fini }
}
function Lancer-Script([string]$script, [string[]]$parametres, [int]$secondes = 90) { return (Lancer $POWERSHELL (@('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $script) + $parametres) $secondes) }
function Fin-De([string]$texte, [int]$n = 300) { $t = $texte -replace '\s+', ' '; if ($t.Length -gt $n) { return '…' + $t.Substring($t.Length - $n) }; return $t }
function Peut-Modifier([string]$fichier) {
  # Ouvre le fichier en écriture sans rien y écrire : dit le droit réel de cette session. Impossible en mode restreint
  if ($LIMITE) { return $null }
  try { $f = [System.IO.File]::Open($fichier, 'Open', 'Write', 'ReadWrite'); $f.Close(); return $true } catch { return $false }
}
function Version-App([string]$app) {
  $f = Join-Path $app 'js\version.js'; if (-not (Test-Path -LiteralPath $f)) { return '' }
  $m = [regex]::Match((Get-Content -LiteralPath $f -Raw -Encoding UTF8), "\d+\.\d+\.\d+"); return $m.Value
}
function Controler-App([string]$app) {
  # Chaque fichier comparé à la liste publiée ; index.html peut être adapté par l'établissement
  $liste = Join-Path $app 'EMPREINTES-SHA256.txt'; Exiger (Test-Path -LiteralPath $liste) 'liste des empreintes absente'
  $n = 0; $abimes = @(); $absents = @()
  foreach ($l in (Get-Content -LiteralPath $liste -Encoding UTF8 | Where-Object { $_ -match '^[0-9A-Fa-f]{64}\s+app/' })) {
    $rel = $l.Substring(64).Trim() -replace '^app/', ''; $n++; $f = Join-Path $app ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { $absents += $rel; continue }
    if ($rel -ne 'index.html' -and (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash -ne $l.Substring(0, 64)) { $abimes += $rel }
  }
  Exiger ($n -gt 100) ("liste des empreintes incomplète ($n fichiers)")
  Exiger (-not $abimes.Count -and -not $absents.Count) ("$($abimes.Count) fichier(s) différent(s), $($absents.Count) absent(s) : " + ((@($abimes) + @($absents) | Select-Object -First 8) -join ', '))
  return "$n fichiers conformes, version $(Version-App $app)"
}
function Essayer-Dossier([string]$dossier) {
  # Créer, relire, remplacer, renommer, effacer dans un dossier d'essai
  $d = Nouveau-Dossier $dossier; $a = Join-Path $d 'é essai.enc'
  Set-Content -LiteralPath $a -Value 'fictif 1' -Encoding UTF8; Exiger ((Get-Content -LiteralPath $a -Encoding UTF8) -eq 'fictif 1') 'contenu relu différent'
  Set-Content -LiteralPath $a -Value 'fictif 2' -Encoding UTF8; Exiger ((Get-Content -LiteralPath $a -Encoding UTF8) -eq 'fictif 2') 'ancienne version relue'
  Rename-Item -LiteralPath $a -NewName 'renomme.enc'; $b = Join-Path $d 'renomme.enc'; Exiger ((Test-Path -LiteralPath $b) -and -not (Test-Path -LiteralPath $a)) 'renommage sans effet'
  Remove-Item -LiteralPath $b -Force; Exiger (-not (Test-Path -LiteralPath $b)) 'effacement sans effet'
  return $d
}

Write-Host ''; Write-Host '=== Tessera Santé : essais de ce poste ==='; Write-Host 'Deux à cinq minutes. Aucune donnée n''est modifiée.'
$script:temp = Nouveau-Dossier $env:TEMP

# ------------------------------------------------------------------ Où est Tessera
$places = @((Join-Path $env:SystemDrive 'Tessera'), (Join-Path $env:PUBLIC 'Documents\Tessera'), (Join-Path $env:LOCALAPPDATA 'Tessera'))
$installes = @($places | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'poste.json') })
if (-not $Racine) { $Racine = $(if ($installes.Count) { $installes[0] } else { $places[2] }) }
if (-not $Reseau -and $ici -and (Test-Path -LiteralPath (Join-Path $ici 'app\index.html'))) { $Reseau = $ici }
if (-not $Reseau) { foreach ($p in $installes) { try { $o = Lire-Json (Join-Path $p 'poste.json'); if ($o.reseau) { $Reseau = "$($o.reseau)"; break } } catch { } } }
if (-not $Reseau -and -not $SansQuestion) { $Reseau = "$(Read-Host 'Dossier réseau de Tessera (celui qui contient « app »), ou Entrée pour s''en passer')".Trim('" ') }
$Reseau = $Reseau.TrimEnd('\'); $script:reseauAMasquer = $Reseau
$app = $(if ($Reseau) { Join-Path $Reseau 'app' } else { '' })
$scripts = $(if ($ici -and (Test-Path -LiteralPath (Join-Path $ici 'miroir-robocopy.ps1'))) { $ici } else { $Reseau })

# ------------------------------------------------------------------ A. Windows et PowerShell
Famille 'A. Windows et PowerShell'
Essai 'A01' 'Windows' { $o = Get-CimInstance Win32_OperatingSystem; "$($o.Caption) $($o.Version), $($o.OSArchitecture), $((Arrondi ($o.TotalVisibleMemorySize / 1MB) 1)) Go de mémoire, dont $((Arrondi ($o.FreePhysicalMemory / 1MB) 1)) libres" }
Essai 'A02' 'PowerShell' { $t = "$($PSVersionTable.PSVersion) ($($PSVersionTable.PSEdition)), processus $(if ([IntPtr]::Size -eq 8) { '64' } else { '32' }) bits"; if ($PSVersionTable.PSVersion.Major -lt 5) { Note 'ÉCHEC' $t 'Version 5.1 nécessaire.' } else { $t } }
Essai 'A03' 'Mode de PowerShell' { if ($LIMITE) { Note 'ÉCHEC' "$($ExecutionContext.SessionState.LanguageMode)" 'PowerShell est restreint par l''établissement (AppLocker ou WDAC) : le gardien et l''installation ne fonctionneront pas. Demander l''autorisation des scripts de Tessera.' } else { 'complet' } }
Essai 'A04' 'Règles d''exécution des scripts' {
  $l = @(Get-ExecutionPolicy -List | ForEach-Object { "$($_.Scope)=$($_.ExecutionPolicy)" }); $gpo = @(Get-ExecutionPolicy -List | Where-Object { "$($_.Scope)" -like '*Policy' -and @('AllSigned', 'Restricted') -contains "$($_.ExecutionPolicy)" })
  if ($gpo.Count) { Note 'ÉCHEC' ($l -join ', ') 'Règle imposée par l''établissement : les scripts non signés sont refusés, même par double-clic.' } else { $l -join ', ' }
}
Essai 'A05' 'Script lancé depuis chaque emplacement' {
  $res = @(); $ko = 0
  foreach ($x in @(@('temporaire', $env:TEMP), @('profil', $env:LOCALAPPDATA), @('documents', (Dossier-Windows 'MyDocuments')), @('disque du poste', (Join-Path $env:SystemDrive 'Tessera')), @('dossier réseau', $(if ($Reseau) { Join-Path $Reseau 'data\tri-copies' } else { '' })))) {
    if (-not $x[1] -or -not (Test-Path -LiteralPath $x[1])) { $res += ($x[0] + ' : absent'); continue }
    try { $d = Nouveau-Dossier $x[1]; $f = Join-Path $d 'essai.ps1'; Set-Content -LiteralPath $f -Value 'Write-Output "bon $($ExecutionContext.SessionState.LanguageMode)"' -Encoding UTF8; $r = Lancer-Script $f @() 30; if ($r.code -eq 0 -and $r.texte -like 'bon*') { $res += ($x[0] + ' : ' + $r.texte) } else { $ko++; $res += ($x[0] + ' : refusé (' + (Fin-De $r.texte 120) + ')') } } catch { $res += ($x[0] + ' : écriture impossible') }
  }
  if ($ko) { Note 'ÉCHEC' ($res -join ' ; ') 'Un antivirus ou une règle de l''établissement bloque les scripts à cet endroit.' } else { $res -join ' ; ' }
}
Essai 'A06' 'Chiffrement de Windows' {
  if ($LIMITE) { return (Note 'NON ESSAYÉ' 'PowerShell restreint') }
  $s = [System.Security.Cryptography.SHA256]::Create(); $h = [BitConverter]::ToString($s.ComputeHash([Text.Encoding]::ASCII.GetBytes('abc'))).Replace('-', ''); Exiger ($h -like 'BA7816BF*15AD') 'SHA-256 : résultat faux'
  $a = [System.Security.Cryptography.Aes]::Create(); $a.KeySize = 256; $m = $a.CreateEncryptor(); $c = $m.TransformFinalBlock([byte[]](1..40), 0, 40); $b = $a.CreateDecryptor().TransformFinalBlock($c, 0, $c.Length); Exiger ($b.Length -eq 40 -and $b[39] -eq 40) 'AES : relecture fausse'
  $e = [System.Security.Cryptography.ECDiffieHellman]::Create([System.Security.Cryptography.ECCurve+NamedCurves]::nistP256); Exiger ($e.KeySize -eq 256) 'clés P-256 indisponibles'
  'SHA-256, AES-256 et P-256 disponibles' + $(if ([System.Security.Cryptography.CryptoConfig]::AllowOnlyFipsAlgorithms) { ' ; mode FIPS imposé' } else { '' })
} 'Nécessaire à la copie chiffrée de la sauvegarde du DPI.'
Essai 'A07' 'Fenêtres et icônes' { Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $f = New-Object System.Windows.Forms.Form; $f.Dispose(); $n = New-Object System.Windows.Forms.NotifyIcon; $n.Dispose(); 'disponibles' } 'Sans elles, le gardien n''a pas de fenêtre.'
Essai 'A08' 'Raccourcis et explorateur' { $w = New-Object -ComObject WScript.Shell; $l = $w.CreateShortcut((Join-Path $script:temp 'essai.lnk')); $l.TargetPath = $POWERSHELL; $l.Save(); Exiger (Test-Path -LiteralPath (Join-Path $script:temp 'essai.lnk')) 'raccourci non créé'; $null = New-Object -ComObject Shell.Application; 'création possible' } 'Raccourcis du bureau et du démarrage impossibles.'
Essai 'A09' 'Outils de Windows' { $l = @('robocopy.exe', 'icacls.exe', 'cmd.exe', 'schtasks.exe', 'notepad.exe' | Where-Object { -not (Get-Command $_ -ErrorAction SilentlyContinue) }); Exiger (-not $l.Count) ('absent(s) : ' + ($l -join ', ')); 'robocopy, icacls, schtasks présents' }
Essai 'A10' 'Session' {
  $adm = 'inconnu'; try { $adm = $(if ((New-Object System.Security.Principal.WindowsPrincipal([System.Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([System.Security.Principal.WindowsBuiltInRole]::Administrator)) { 'administrateur' } else { 'utilisateur' }) } catch { }
  $dist = "$env:SESSIONNAME" -match '^(RDP|ICA)'; $t = $adm + $(if ($env:USERDNSDOMAIN) { ', compte du domaine' } else { ', compte du poste' }) + ", session $($env:SESSIONNAME -replace '#.*', '')"
  if ($dist) { Note 'ATTENTION' $t 'Session à distance (bureau distant ou Citrix) : le disque « local » est celui du serveur, pas celui du poste.' } else { $t }
}
Essai 'A11' 'Profil et bureau' {
  $b = (Dossier-Windows 'Desktop'); $r = $b -like '\\*' -or $b -like '*OneDrive*'; $t = 'bureau ' + $(if ($b -like '\\*') { 'sur le réseau' } elseif ($b -like '*OneDrive*') { 'dans OneDrive' } else { 'sur le poste' }) + ', profil ' + $(if ($env:LOCALAPPDATA -like '\\*') { 'sur le réseau' } else { 'sur le poste' })
  if ($env:LOCALAPPDATA -like '\\*') { Note 'ÉCHEC' $t 'Le profil n''est pas sur le poste : la copie dans le profil ne sert pas en cas de panne du réseau.' } elseif ($r) { Note 'ATTENTION' $t 'Raccourci du bureau indisponible sans réseau.' } else { $t }
}
Essai 'A12' 'Heure et fuseau horaire' { $z = Get-TimeZone; $t = "$($z.Id), $(Get-Date -Format 'dd/MM/yyyy HH:mm:ss')"; $s = Get-Service w32time -ErrorAction SilentlyContinue; if ($s) { $t += ', mise à l''heure ' + $(if ("$($s.Status)" -eq 'Running') { 'active' } else { 'arrêtée' }) }; if ($z.Id -ne 'Romance Standard Time') { Note 'ATTENTION' $t 'Fuseau différent de celui de Paris.' } else { $t } }
Essai 'A13' 'Disque du poste' {
  $d = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$env:SystemDrive'"; $l = (Arrondi ($d.FreeSpace / 1GB) 1); $bl = 'inconnu'
  try { $v = (New-Object -ComObject Shell.Application).Namespace($env:SystemDrive).Self.ExtendedProperty('System.Volume.BitLockerProtection'); if (@(1, 3, 5) -contains $v) { $bl = 'oui' } elseif ($null -ne $v) { $bl = 'non' } } catch { }
  $t = "$l Go libres sur $((Arrondi ($d.Size / 1GB) 0)), $($d.FileSystem), chiffré par BitLocker : $bl"; if ($l -lt 5) { Note 'ATTENTION' $t 'Moins de 5 Go libres.' } else { $t }
}
Essai 'A14' 'Antivirus et protections' {
  $l = @(); $att = $false
  try { $l += @(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction Stop | ForEach-Object { $_.displayName } | Select-Object -Unique) } catch { $l += 'antivirus non lisible' }
  try { $p = Get-MpPreference -ErrorAction Stop; if ($p.EnableControlledFolderAccess -eq 1) { $l += 'accès contrôlé aux dossiers ACTIF'; $att = $true }; $asr = @($p.AttackSurfaceReductionRules_Actions | Where-Object { $_ -eq 1 }).Count; if ($asr) { $l += "$asr règle(s) de réduction de la surface d'attaque" } } catch { }
  try { $a = @((Get-AppLockerPolicy -Effective -ErrorAction Stop).RuleCollections | Where-Object { $_.EnforcementMode -eq 'Enabled' }); if ($a.Count) { $l += 'AppLocker : ' + (($a | ForEach-Object { $_.RuleCollectionType }) -join ', '); $att = $true } } catch { }
  $t = $l -join ' ; '; if ($att) { Note 'ATTENTION' $t 'Peut bloquer les scripts ou les copies : faire autoriser les dossiers de Tessera.' } else { $t }
}
Essai 'A15' 'Chemins longs, écran' { $c = Registre 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' 'LongPathsEnabled'; $s = Registre 'HKCU:\Control Panel\Desktop\WindowMetrics' 'AppliedDPI'; Note 'INFO' ('chemins de plus de 260 caractères : ' + $(if ($c -eq 1) { 'permis' } else { 'non permis' }) + ', échelle de l''écran : ' + $(if ($s) { "$([int]($s / 96 * 100)) %" } else { 'inconnue' })) }
Essai 'A16' 'Notifications de Windows' { $n = Registre 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\PushNotifications' 'ToastEnabled'; $g = Registre 'HKCU:\SOFTWARE\Policies\Microsoft\Windows\Explorer' 'DisableNotificationCenter'; if ($n -eq 0 -or $g -eq 1) { Note 'ATTENTION' 'désactivées' 'Les alertes du gardien ne s''afficheront pas ; son icône et sa fenêtre restent justes.' } else { 'permises' } }

# ------------------------------------------------------------------ B. Dossier réseau
Famille 'B. Dossier réseau'
$data = $(if ($Reseau) { Join-Path $Reseau 'data' } else { '' })
Essai 'B01' 'Accès' {
  if (-not $Reseau) { return (Note 'NON ESSAYÉ' 'dossier réseau non indiqué') }
  $t = Get-Date; Exiger (Test-Path -LiteralPath (Join-Path $app 'index.html')) 'application introuvable dans ce dossier'
  $q = Get-Date; 1..20 | ForEach-Object { $null = Test-Path -LiteralPath (Join-Path $app 'index.html') }; $l = (Arrondi ((Millisecondes $q) / 20) 1)
  $txt = $(if ($Reseau -like '\\*') { 'chemin réseau' } elseif ((Get-PSDrive -Name $Reseau.Substring(0, 1) -ErrorAction SilentlyContinue).DisplayRoot) { 'lecteur réseau' } else { 'dossier du poste' }) + ", ouvert en $(Duree $t), $l ms par question"
  if ($l -gt 80) { Note 'ATTENTION' $txt 'Réseau lent.' } else { $txt }
} 'Vérifier le chemin, le réseau et les droits de lecture.'
if ($data) { $m = $null; try { $h = Get-Content -LiteralPath (Join-Path $app 'index.html') -Raw -Encoding UTF8; $m = [regex]::Match($h, 'name="tessera-donnees"\s+content="([^"]*)"') } catch { }; if ($m -and $m.Success -and $m.Groups[1].Value) { $data = $m.Groups[1].Value -replace '&amp;', '&' } }
Essai 'B02' 'Application du dossier réseau' { Controler-App $app } 'Refaire la mise à jour de Tessera dans le dossier réseau (installer-tessera.cmd).' 'B01'
Essai 'B03' 'Application protégée' { $r = Peut-Modifier (Join-Path $app 'js\version.js'); if ($null -eq $r) { Note 'NON ESSAYÉ' 'PowerShell restreint' } elseif ($r) { Note 'ATTENTION' 'cette session peut modifier l''application' 'Normal pour la personne qui fait les mises à jour ; sinon, mettre « app » en lecture seule.' } else { 'lecture seule pour cette session' } } '' 'B01'
Essai 'B04' 'Scripts du dossier réseau' {
  $f = Join-Path $Reseau 'EMPREINTES-OUTILS.txt'; $n = 0; $ko = @(); $abs = @()
  if (-not (Test-Path -LiteralPath $f)) { return (Note 'ATTENTION' 'liste des empreintes des scripts absente' 'Refaire la mise à jour (installer-tessera.cmd).') }
  foreach ($l in (Get-Content -LiteralPath $f -Encoding UTF8 | Where-Object { $_ -match '^[0-9A-Fa-f]{64}\s+' })) { $nom = Split-Path -Leaf ($l.Substring(64).Trim() -replace '/', '\'); $c = Join-Path $Reseau $nom; if (-not (Test-Path -LiteralPath $c)) { $abs += $nom; continue }; $n++; if ((Get-FileHash -LiteralPath $c -Algorithm SHA256).Hash -ne $l.Substring(0, 64)) { $ko += $nom } }
  $marques = @(Get-ChildItem -LiteralPath $Reseau -File | Where-Object { $_.Extension -match '^\.(ps1|cmd)$' } | Where-Object { Get-Item -LiteralPath $_.FullName -Stream 'Zone.Identifier' -ErrorAction SilentlyContinue }).Count
  $t = "$n script(s) conforme(s), $($abs.Count) absent(s)" + $(if ($marques) { ", $marques marqué(s) « venant d'Internet »" } else { '' })
  Exiger (-not $ko.Count) ('modifié(s) : ' + ($ko -join ', ')); if ($marques) { Note 'ATTENTION' $t 'Windows peut demander une confirmation : clic droit, Propriétés, Débloquer.' } else { $t }
} 'Refaire la mise à jour de Tessera (installer-tessera.cmd).' 'B01'
$communs = $null
Essai 'B05' 'Réglages communs du gardien' {
  $f = Join-Path $Reseau 'gardien\reglages-gardien.json'; if (-not (Test-Path -LiteralPath $f)) { return (Note 'INFO' 'aucun fichier : gardien non activé' 'Paramètres, Sauvegardes et exports, « Enregistrer pour les postes… ».') }
  $o = Lire-Json $f; Exiger ($o.format -eq 'tessera-gardien') 'fichier d''un autre format'; Set-Variable -Name communs -Value $o -Scope Script
  $p = Peut-Modifier $f; $t = 'actif : ' + $(if ($o.actif -eq $true) { 'oui' } else { 'non' }) + ", enregistrés le $("$($o.enregistreLe)")"; if ($p) { Note 'ATTENTION' ($t + ', modifiables par cette session') 'Normal pour l''administrateur ; sinon, mettre le dossier « gardien » en lecture seule.' } else { $t }
} 'Enregistrer de nouveau les réglages depuis Tessera.' 'B01'
Essai 'B06' 'Dossier des données' { Exiger (Test-Path -LiteralPath $data) 'dossier des données introuvable'; if (-not (Test-Path -LiteralPath (Join-Path $data 'coffre.json'))) { return (Note 'ATTENTION' 'dossier présent, sans coffre' 'Données pas encore créées, ou mauvais dossier.') }; $c = Get-Content -LiteralPath (Join-Path $data 'coffre.json') -Raw -Encoding UTF8; Exiger ($c -match '"format"\s*:\s*"SIC-coffre"') 'coffre illisible'; "coffre présent ($((Arrondi ($c.Length / 1KB) 0)) Ko), chemin de $($data.Length) caractères" + $(if ($data.Length -gt 120) { ', long' } else { '' }) } '' 'B01'
$script:essaiReseau = ''
Essai 'B07' 'Écrire dans les données' { $p = Join-Path $data 'tri-copies'; if (-not (Test-Path -LiteralPath $p)) { New-Item -ItemType Directory -Path $p | Out-Null }; $script:essaiReseau = Essayer-Dossier $p; 'créer, relire, remplacer, renommer et effacer : possibles' } 'Droit « Modifier » nécessaire sur le dossier « data » pour cette session Windows.' 'B06'
Essai 'B08' 'Vitesse d''écriture' {
  $t = Get-Date; 1..40 | ForEach-Object { Set-Content -LiteralPath (Join-Path $script:essaiReseau "s$_.enc") -Value ('fictif ' * 90) }; $e = Millisecondes $t; $t = Get-Date; $n = @(Get-ChildItem -LiteralPath $script:essaiReseau -File).Count; $l = Millisecondes $t; $t = Get-Date; 1..40 | ForEach-Object { $null = Get-Content -LiteralPath (Join-Path $script:essaiReseau "s$_.enc") -Raw }
  Exiger ($n -eq 40) "$n fichiers listés sur 40"; $x = "40 petits fichiers écrits en $e ms, listés en $l ms, relus en $(Millisecondes $t) ms"; if ($e -gt 12000) { Note 'ATTENTION' $x 'Écriture lente : réseau ou antivirus du serveur.' } else { $x }
} '' 'B07'
Essai 'B09' 'Verrou entre postes' {
  if ($LIMITE) { return (Note 'NON ESSAYÉ' 'PowerShell restreint') }
  $f = Join-Path $script:essaiReseau 'verrou'; $v = New-Object System.IO.FileStream($f, [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None, 16, [System.IO.FileOptions]::DeleteOnClose); $refus = $false
  try { try { $w = [System.IO.File]::Open($f, 'Open', 'ReadWrite', 'None'); $w.Close() } catch { $refus = $true } } finally { $v.Dispose() }
  Exiger $refus 'verrou non respecté par le serveur'; Exiger (-not (Test-Path -LiteralPath $f)) 'verrou non retiré à la fermeture'; 'respecté, puis retiré seul'
} 'Deux postes pourraient faire la copie de secours en même temps.' 'B07'
Essai 'B10' 'Heure du serveur' { $f = Join-Path $script:essaiReseau 'heure.txt'; Set-Content -LiteralPath $f -Value 'fictif'; $e = [int]((Get-Item -LiteralPath $f).LastWriteTime - (Get-Date)).TotalSeconds; if ($e -gt 120 -or $e -lt -120) { Note 'ATTENTION' "$e secondes d'écart avec ce poste" 'Mettre à l''heure le poste ou le serveur.' } else { "$e seconde(s) d'écart" } } '' 'B07'
Essai 'B11' 'Place sur le serveur' { $d = (New-Object -ComObject Scripting.FileSystemObject).GetDrive((New-Object -ComObject Scripting.FileSystemObject).GetDriveName($data)); $l = (Arrondi ($d.AvailableSpace / 1GB) 1); if ($l -lt 5) { Note 'ATTENTION' "$l Go disponibles" 'Moins de 5 Go : prévenir le service informatique.' } else { "$l Go disponibles" } } '' 'B06'
Essai 'B12' 'Robocopy vers le poste' { $r = Lancer 'robocopy.exe' @($script:essaiReseau, (Join-Path $script:temp 'robocopie'), '*.enc', '/R:1', '/W:1', '/NP', '/NFL', '/NDL') 60; Exiger ($r.code -ge 0 -and $r.code -lt 8) ("code $($r.code) : " + (Fin-De $r.texte)); "$(@(Get-ChildItem -LiteralPath (Join-Path $script:temp 'robocopie') -File).Count) fichiers copiés (code $($r.code))" } '' 'B08'
Essai 'B13' 'Dossier de secours' { $c = "$($communs.secours.chemin)"; if (-not $c) { return (Note 'INFO' 'aucun dans les réglages communs') }; Exiger (Test-Path -LiteralPath $c) 'dossier de secours injoignable'; $e = Lire-Json (Join-Path $c 'miroir-etat.json'); $null = Essayer-Dossier $c; 'accessible et modifiable ; dernière copie : ' + $(if ($e) { "$($e.derniere)" } else { 'aucune' }) } 'Vérifier le chemin et les droits du dossier de secours.' 'B05'
Essai 'B14' 'Fichiers hors connexion de Windows' { $s = Get-Service CscService -ErrorAction SilentlyContinue; if ($s -and "$($s.Status)" -eq 'Running') { Note 'ATTENTION' 'service actif' 'S''il s''applique au dossier des données, Windows peut montrer d''anciennes versions : le faire exclure.' } else { 'inactif' } }
Essai 'B15' 'Partage réseau' { $c = @(Get-SmbConnection -ErrorAction Stop | Where-Object { $Reseau -like ('\\' + $_.ServerName + '\*') }); if ($c.Count) { "protocole $($c[0].Dialect)" + $(if ($c[0].Encrypted) { ', chiffré' } else { '' }) } else { Note 'INFO' 'sans objet, ou non lisible sans administrateur' } } '' 'B01'

# ------------------------------------------------------------------ C. Tessera sur le poste
Famille 'C. Tessera sur ce poste'
Essai 'C01' 'Où installer' {
  $res = @(); $i = 0
  foreach ($p in $places) {
    $i++; $nom = @('disque du poste', 'documents publics', 'profil de l''agent')[$i - 1]; $parent = $(if (Test-Path -LiteralPath $p) { $p } else { Split-Path -Parent $p })
    try { $null = Essayer-Dossier $parent; $res += "$nom : possible" } catch { $res += "$nom : refusé" }
  }
  if ("$($res[2])" -like '*refusé') { Note 'ÉCHEC' ($res -join ' ; ') 'Aucune installation possible dans le profil.' } else { $res -join ' ; ' }
}
Essai 'C02' 'Installation présente' { if (-not $installes.Count) { return (Note 'INFO' 'Tessera n''est pas installé sur ce poste' 'installer-ce-poste.cmd, dans le dossier réseau.') }; $l = @($installes | ForEach-Object { $o = Lire-Json (Join-Path $_ 'poste.json'); (Split-Path -Qualifier $_) + '\…\' + (Split-Path -Leaf $_) + " : $($o.mode), copie des données : $($o.copieDonnees), le $($o.installeLe)" }); if ($installes.Count -gt 1) { Note 'ATTENTION' ($l -join ' ; ') 'Plusieurs installations : relancer installer-ce-poste.cmd.' } else { $l[0] } }
$local = Join-Path $Racine 'app'; $aLocal = Test-Path -LiteralPath (Join-Path $local 'index.html')
Essai 'C03' 'Application du poste' { if (-not $aLocal) { return (Note 'INFO' 'pas de copie sur ce poste') }; $t = Controler-App $local; $r = $(if ($app) { Version-App $app } else { '' }); if ($r -and $r -ne (Version-App $local)) { Note 'ATTENTION' ($t + ", dossier réseau : $r") 'Mise à jour à la prochaine ouverture de session, ou « Tout copier maintenant » dans le gardien.' } else { $t } } 'Copie modifiée ou incomplète : elle sera remplacée à la prochaine mise à jour du poste.'
Essai 'C04' 'Copie des données du poste' {
  $d = Join-Path $Racine 'data'; if (-not (Test-Path -LiteralPath (Join-Path $d 'coffre.json'))) { return (Note 'INFO' 'pas de copie des données') }
  $e = Lire-Json (Join-Path $d 'miroir-etat.json'); $a = [regex]::Match((Get-Content -LiteralPath (Join-Path $d 'coffre.json') -Raw -Encoding UTF8), '"creeLe"\s*:\s*"([^"]+)"').Groups[1].Value; $t = "dernière copie : $(if ($e) { $e.derniere } else { 'inconnue' })"
  if ($data -and (Test-Path -LiteralPath (Join-Path $data 'coffre.json'))) { $b = [regex]::Match((Get-Content -LiteralPath (Join-Path $data 'coffre.json') -Raw -Encoding UTF8), '"creeLe"\s*:\s*"([^"]+)"').Groups[1].Value; Exiger ($a -eq $b) 'la copie du poste vient d''autres données que le dossier réseau' }
  if ($e -and $e.derniere -and ((Get-Date) - [datetime]"$($e.derniere)").TotalHours -gt 24) { Note 'ATTENTION' $t 'Copie de plus de 24 heures.' } else { $t }
}
Essai 'C05' 'Démarrage et raccourcis' {
  $l = @(); foreach ($x in @(@('Startup', 'démarrage de l''agent', '*Tessera*.lnk'), @('CommonStartup', 'démarrage commun', '*Tessera*.lnk'), @('Desktop', 'bureau de l''agent', '*Tessera*.lnk'), @('CommonDesktopDirectory', 'bureau commun', '*Tessera*.lnk'))) { $d = (Dossier-Windows $x[0]); if ($d -and (Test-Path -LiteralPath $d)) { foreach ($f in Get-ChildItem -LiteralPath $d -Filter $x[2] -ErrorAction SilentlyContinue) { $c = (New-Object -ComObject WScript.Shell).CreateShortcut($f.FullName); $l += $x[1] + $(if ($c.TargetPath -and (Test-Path -LiteralPath $c.TargetPath)) { '' } else { ' (cible absente)' }) } } }
  $bloque = 0; foreach ($k in @('HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\StartupFolder')) { try { $o = Get-ItemProperty -LiteralPath $k -ErrorAction Stop; foreach ($p in $o.PSObject.Properties) { if ($p.Name -like '*Tessera*' -and $p.Value[0] % 2 -eq 1) { $bloque++ } } } catch { } }
  if ($bloque) { Note 'ÉCHEC' (($l -join ', ') + ' ; démarrage désactivé dans le gestionnaire des tâches') 'Gestionnaire des tâches, Démarrage : réactiver Tessera.' } elseif ($installes.Count -and -not ($l -match 'démarrage')) { Note 'ATTENTION' ('présents : ' + $(if ($l.Count) { $l -join ', ' } else { 'aucun' })) 'Pas de mise à jour à l''ouverture de session : relancer installer-ce-poste.cmd.' } else { 'présents : ' + $(if ($l.Count) { $l -join ', ' } else { 'aucun' }) }
}
Essai 'C06' 'Tâche planifiée' { $r = Lancer 'schtasks.exe' @('/Query', '/TN', '"TesseraSante - mise a jour du poste"', '/FO', 'LIST', '/V') 30; if ($r.code -ne 0) { Note 'INFO' 'aucune (normal sans installation par un administrateur)' } else { ($r.texte -split "`n" | Where-Object { $_ -match '(?i)derni|last|statut|status' } | Select-Object -First 4 | ForEach-Object { ($_ -replace '\s+', ' ').Trim() }) -join ' ; ' } }
Essai 'C07' 'Scripts gardés pour les pannes du réseau' { $o = Join-Path $env:LOCALAPPDATA 'Tessera\outils'; if (-not (Test-Path -LiteralPath $o)) { return (Note 'INFO' 'aucun (posés à l''ouverture de session)') }; $l = @(Get-ChildItem -LiteralPath $o -Filter '*.ps1'); $vieux = @($l | Where-Object { $Reseau -and (Test-Path -LiteralPath (Join-Path $Reseau $_.Name)) -and (Get-FileHash -LiteralPath $_.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $Reseau $_.Name)).Hash }); if ($vieux.Count) { Note 'ATTENTION' ("$($vieux.Count) sur $($l.Count) plus à jour : " + (($vieux | ForEach-Object { $_.Name }) -join ', ')) 'Mis à jour à la prochaine ouverture de session.' } else { "$($l.Count) à jour" } }
Essai 'C08' 'Copie de l''application, à blanc' {
  if (-not $app -or -not (Test-Path -LiteralPath (Join-Path $scripts 'copie-locale-outil.ps1'))) { return (Note 'NON ESSAYÉ' 'script ou dossier réseau absent') }
  $c = Join-Path $script:temp 'copie\app'; $r = Lancer-Script (Join-Path $scripts 'copie-locale-outil.ps1') @('-Source', $app, '-Local', $c, '-Raccourci', '""', '-Journal', (Join-Path $script:temp 'copie-outil.log')) 240
  Exiger ($r.code -eq 0) ("code $($r.code) : " + (Fin-De $r.texte)); "réussie, version $(Version-App $c)"
} 'La copie de l''application sur ce poste échouera de la même façon.' 'B02'
# Données fictives pour les copies : un coffre et trois saisies sans aucun contenu réel
$fict = Join-Path $script:temp 'fictif'; $fdata = Join-Path $fict 'data'; $fjour = Join-Path $fdata 'modules\agenda\evenements\2026\12'; $fsecours = Join-Path $script:temp 'secours'
Essai 'C09' 'Copie des données, à blanc' {
  if (-not (Test-Path -LiteralPath (Join-Path $scripts 'miroir-robocopy.ps1'))) { return (Note 'NON ESSAYÉ' 'script absent') }
  New-Item -ItemType Directory -Path $fjour, (Join-Path $fdata 'socle\evenements'), $fsecours -Force | Out-Null
  Set-Content -LiteralPath (Join-Path $fdata 'coffre.json') -Value "{`n `"format`": `"SIC-coffre`",`n `"creeLe`": `"2026-01-01T00:00:00.000Z`",`n `"rev`": 1`n}" -Encoding ASCII
  1..3 | ForEach-Object { Set-Content -LiteralPath (Join-Path $fjour "saisie-fictive-$_.enc") -Value "fictif $_" }
  $l = Join-Path $script:temp 'copie-locale'; New-Item -ItemType Directory -Path $l -Force | Out-Null
  $r = Lancer-Script (Join-Path $scripts 'miroir-robocopy.ps1') @('-Principal', $fdata, '-Secours', $l, '-Type', 'local', '-Journal', (Join-Path $script:temp 'miroir.log')) 120
  Exiger ($r.code -eq 0) ("code $($r.code) : " + (Fin-De $r.texte)); $n = @(Get-ChildItem -LiteralPath $l -Recurse -Filter 'saisie-fictive-*.enc').Count; Exiger ($n -eq 3) "$n saisies copiées sur 3"; 'trois saisies fictives copiées'
} 'La copie de secours et la copie du poste échoueront de la même façon.'

# ------------------------------------------------------------------ D. Gardien
Famille 'D. Gardien'
$gardien = Join-Path $scripts 'gardien.ps1'; $moi = Join-Path $env:LOCALAPPDATA 'Tessera\gardien'; $ouvert = $false
Essai 'D01' 'Gardien ouvert' {
  $o = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { "$($_.CommandLine)" -match 'gardien\.ps1' -and "$($_.CommandLine)" -notmatch 'tester-poste' }).Count; Set-Variable -Name ouvert -Value ($o -gt 0) -Scope Script
  if ($o) { 'oui' } elseif ($communs -and $communs.actif -eq $true -and $installes.Count) { Note 'ATTENTION' 'non, alors qu''il est activé' 'Il s''ouvre avec la session : fermer puis rouvrir la session.' } else { Note 'INFO' 'non' }
}
Essai 'D02' 'Derniers résultats' {
  $f = Join-Path $moi 'etat.json'; if (-not (Test-Path -LiteralPath $f)) { return (Note 'INFO' 'jamais ouvert dans cette session Windows') }; $o = Lire-Json $f; $l = @(); $ko = 0
  foreach ($p in $o.PSObject.Properties) { if ([int]$p.Value.code -ge 0) { if (@(2, 3) -contains [int]$p.Value.code) { $ko++ }; $l += "$($p.Name) : code $($p.Value.code), $($p.Value.essai), " + ("$($p.Value.texte)" -replace 'par [A-Za-z0-9_-]{3,}\.', 'par <poste>.') } }
  if ($ko) { Note 'ATTENTION' ($l -join ' ; ') 'Voir la page citée dans le gardien.' } else { $l -join ' ; ' }
}
Essai 'D03' 'Dernières lignes du journal du gardien' { $f = Join-Path $moi 'journal.txt'; if (-not (Test-Path -LiteralPath $f)) { return (Note 'INFO' 'aucun journal') }; Note 'INFO' ("`r`n    " + ((Get-Content -LiteralPath $f -Tail 25 -Encoding UTF8 | ForEach-Object { ($_ -replace "`t", ' | ') -replace 'par [A-Za-z0-9_-]{3,}\.', 'par <poste>.' }) -join "`r`n    ")) }
$frac = Join-Path $script:temp 'poste-fictif'
function Gardien-Fictif([string[]]$parametres, [int]$secondes = 120) {
  # Le gardien réel, sur un dossier réseau et un profil fictifs : rien du poste n'est touché
  $garde = $env:LOCALAPPDATA; $env:LOCALAPPDATA = Join-Path $script:temp 'profil'
  try { return (Lancer-Script $gardien (@('-Reseau', $fict, '-Racine', $frac) + $parametres) $secondes) } finally { $env:LOCALAPPDATA = $garde }
}
Essai 'D04' 'Gardien sur des données fictives' {
  if (-not (Test-Path -LiteralPath $gardien)) { return (Note 'NON ESSAYÉ' 'script absent') }
  New-Item -ItemType Directory -Path (Join-Path $fict 'gardien'), (Join-Path $fict 'app\js'), (Join-Path $script:temp 'profil'), $frac -Force | Out-Null
  Set-Content -LiteralPath (Join-Path $fict 'app\index.html') -Value '<!DOCTYPE html>'; Set-Content -LiteralPath (Join-Path $fict 'app\js\version.js') -Value "SIC.VERSION = '0.0.0';"
  $dpi = Join-Path $script:temp 'dpi'; New-Item -ItemType Directory -Path $dpi -Force | Out-Null; Set-Content -LiteralPath (Join-Path $dpi 'plan-fictif.txt') -Value 'Document fictif'; (Get-Item -LiteralPath (Join-Path $dpi 'plan-fictif.txt')).LastWriteTime = (Get-Date).AddHours(-1)
  $o = @{ format = 'tessera-gardien'; v = 1; enregistreLe = '2026-01-01T00:00:00.000Z'; actif = $true; frequences = @{ locale = 30; secours = 15; integrite = 60 }; secours = @{ chemin = $fsecours; seuil = 20 }; exports = 'exports'
    dpi = @{ actif = $true; frequence = 60; garde = 7; delai = 36; cle = @{ g = 1; publique = 'BLSD8Ps7GjY+DR8ShFdfzKybfkziwzmDQF31Nw6YahDjCm+RPvFl+XcacVXBuhFPTp4iRNLwtIgaMCuY6JV2LMI=' }; sources = @(@{ poste = "$env:COMPUTERNAME"; service = 'U1'; rangement = 'U1'; dossier = $dpi }) } }
  Set-Content -LiteralPath (Join-Path $fict 'gardien\reglages-gardien.json') -Value ($o | ConvertTo-Json -Depth 6) -Encoding UTF8
  $l = @(); $ko = 0; foreach ($a in @('integrite', 'secours', 'dpi')) { $r = Gardien-Fictif @('-Action', $a); $l += "$a : code $($r.code)"; if ($r.code -ne 0) { $ko++; $f = Join-Path $script:temp ('profil\Tessera\gardien\resultat-' + $a + '.json'); $x = $(if (Test-Path -LiteralPath $f) { "$((Lire-Json $f).texte)" } else { $r.texte }); $l[-1] += ' (' + (Fin-De $x) + ')' } }
  Exiger (-not $ko) ($l -join ' ; '); 'intégrité, copie de secours et copie chiffrée du DPI : réussies'
} 'Le gardien échouera de la même façon sur les données réelles.' 'C09'
Essai 'D05' 'Fenêtre du gardien' {
  if ($ouvert) { return (Note 'NON ESSAYÉ' 'gardien déjà ouvert : le quitter pour faire cet essai') }
  $c = Join-Path $script:temp 'pages'; New-Item -ItemType Directory -Path $c -Force | Out-Null; $r = Gardien-Fictif @('-Captures', $c) 90; $n = @(Get-ChildItem -LiteralPath $c -Filter '*.png').Count
  Exiger ($n -ge 9) ("$n page(s) dessinée(s) sur 9, code $($r.code) : " + (Fin-De $r.texte)); "$n pages dessinées"
} '' 'D04'

# ------------------------------------------------------------------ E. Clés USB
Famille 'E. Clés USB'
Essai 'E01' 'Règles de l''établissement' { $l = @(); if ((Registre 'HKLM:\SYSTEM\CurrentControlSet\Services\USBSTOR' 'Start') -eq 4) { $l += 'stockage USB désactivé' }; foreach ($k in @('HKLM', 'HKCU')) { $c = $k + ':\SOFTWARE\Policies\Microsoft\Windows\RemovableStorageDevices'; if ((Registre $c 'Deny_All') -eq 1) { $l += 'tout stockage amovible refusé' }; $d = $c + '\{53f5630d-b6bf-11d0-94f2-00a0c91efb8b}'; if ((Registre $d 'Deny_Write') -eq 1) { $l += 'écriture refusée' }; if ((Registre $d 'Deny_Read') -eq 1) { $l += 'lecture refusée' } }; if ((Registre 'HKLM:\SYSTEM\CurrentControlSet\Policies\Microsoft\FVE' 'RDVDenyWriteAccess') -eq 1) { $l += 'écriture réservée aux clés BitLocker' }; if ($l.Count) { Note 'ATTENTION' ($l -join ', ') 'La copie sur clé USB et la clé navette demandent une autorisation.' } else { 'aucun blocage relevé' } }
Essai 'E02' 'Clés branchées' {
  $d = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | Where-Object { $_.Size }); if (-not $d.Count) { return (Note 'NON ESSAYÉ' 'aucune clé branchée : relancer avec une clé vide pour l''essayer') }; $l = @()
  foreach ($k in $d) {
    $r = $k.DeviceID + '\'; $contenu = @(Get-ChildItem -LiteralPath $r -Force | Where-Object { $_.Name -ne 'System Volume Information' }); $prete = @($contenu | Where-Object { $_.Name -like 'tessera*' }).Count; $t = "$((Arrondi ($k.Size / 1GB) 0)) Go, $($k.FileSystem), " + $(if (-not $contenu.Count) { 'vide' } elseif ($prete) { 'préparée pour Tessera' } else { 'contient d''autres fichiers : non essayée' })
    if (-not $contenu.Count -or $prete) { $e = Nouveau-Dossier $r; $q = Get-Date; Copy-Item -LiteralPath (Join-Path $env:SystemRoot 'explorer.exe') -Destination (Join-Path $e 'essai.bin'); $t += ", $((Arrondi ((Get-Item -LiteralPath (Join-Path $e 'essai.bin')).Length / 1MB) 1)) Mo écrits en $(Duree $q)" }
    $l += $t
  }
  $l -join ' ; '
} 'Écriture refusée sur la clé.'

# ------------------------------------------------------------------ F. Navigateurs
Famille 'F. Navigateurs'
$edge = ''; $chrome = ''
foreach ($b in @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA)) { if (-not $b) { continue }; $f = Join-Path $b 'Microsoft\Edge\Application\msedge.exe'; if (-not $edge -and (Test-Path -LiteralPath $f)) { $edge = $f }; $f = Join-Path $b 'Google\Chrome\Application\chrome.exe'; if (-not $chrome -and (Test-Path -LiteralPath $f)) { $chrome = $f } }
Essai 'F01' 'Versions' { $l = @(); $v = 999; foreach ($x in @(@('Edge', $edge), @('Chrome', $chrome))) { if ($x[1]) { $n = "$((Get-Item -LiteralPath $x[1]).VersionInfo.ProductVersion)"; $l += "$($x[0]) $n"; $m = [int]($n -split '\.')[0]; if ($m -lt $v) { $v = $m } } }; Exiger $l.Count 'ni Edge ni Chrome sur ce poste'; if ($v -lt 86) { Note 'ÉCHEC' ($l -join ', ') 'Version 86 au moins nécessaire.' } elseif ($v -lt 116) { Note 'ATTENTION' ($l -join ', ') 'Clés de sécurité : version 116 nécessaire.' } else { $l -join ', ' } }
Essai 'F02' 'Règles de l''établissement' {
  $l = @(); $grave = $false
  foreach ($n in @('Microsoft\Edge', 'Google\Chrome')) { foreach ($k in @('HKLM', 'HKCU')) { $c = "${k}:\SOFTWARE\Policies\$n"; if (-not (Test-Path -LiteralPath $c)) { continue }
      foreach ($r in @(@('DefaultFileSystemWriteGuardSetting', 2, 'écriture dans les dossiers bloquée'), @('DefaultFileSystemReadGuardSetting', 2, 'lecture des dossiers bloquée'), @('DefaultJavaScriptSetting', 2, 'JavaScript bloqué'), @('DefaultCookiesSetting', 4, 'données effacées à la fermeture'), @('ClearBrowsingDataOnExit', 1, 'données effacées à la fermeture'), @('ForceEphemeralProfiles', 1, 'profil effacé à la fermeture'), @('DownloadRestrictions', 3, 'téléchargements bloqués'), @('AllowFileSelectionDialogs', 0, 'choix de fichier bloqué'), @('InPrivateModeAvailability', 2, 'navigation privée forcée'), @('IncognitoModeAvailability', 2, 'navigation privée forcée'))) { if ((Registre $c $r[0]) -eq $r[1]) { $l += (Split-Path -Leaf $n) + ' : ' + $r[2]; $grave = $true } }
      foreach ($s in @('URLBlocklist', 'FileSystemWriteBlockedForUrls', 'ClearSiteDataOnExit')) { $p = Join-Path $c $s; if (Test-Path -LiteralPath $p) { $v = @((Get-ItemProperty -LiteralPath $p).PSObject.Properties | Where-Object { $_.Name -match '^\d+$' } | ForEach-Object { "$($_.Value)" }); $file = @($v | Where-Object { $_ -match '^(file:|\*$)' }).Count; $l += (Split-Path -Leaf $n) + " : $s ($($v.Count) règle(s)" + $(if ($file) { ', dont les fichiers du poste' } else { '' }) + ')'; if ($file) { $grave = $true } } } } }
  if ($grave) { Note 'ÉCHEC' ($l -join ' ; ') 'Demander une exception pour Tessera au service informatique.' } elseif ($l.Count) { Note 'INFO' ($l -join ' ; ') } else { 'aucune règle gênante' }
}
function Ouvrir-A-Blanc([string]$index) {
  # Page ouverte sans fenêtre, avec un profil de navigateur neuf et provisoire
  $nav = $(if ($edge) { $edge } else { $chrome }); Exiger $nav 'aucun navigateur'
  # Horloge accélérée du navigateur : la lecture des fichiers n'est pas toujours attendue, d'où des budgets croissants
  foreach ($budget in 20000000, 200000000, 2000000000) {
    $r = Lancer $nav @('--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', ('--virtual-time-budget=' + $budget), ('--user-data-dir=' + (Join-Path $script:temp ('nav-' + [guid]::NewGuid().ToString('N').Substring(0, 6)))), '--dump-dom', ($(if ($index -like '\\*') { 'file:' } else { 'file:///' }) + ($index -replace '\\', '/' -replace ' ', '%20'))) 60
    if (-not $r.fini) { throw 'le navigateur n''a pas répondu en 60 secondes' }
    if ($r.texte -match 'Les données restent dans un dossier|Ouvrir le dossier réseau|Se connecter') { return 'écran d''accueil affiché' }
  }
  if ($r.texte -match '(?s)<body[^>]*>(.*)</body>') { throw ('écran d''accueil absent : ' + (Fin-De ($Matches[1] -replace '<[^>]+>', ' ') 200)) }
  throw ('page non rendue (code ' + $r.code + ') : ' + (Fin-De $r.texte 200))
}
Essai 'F03' 'Tessera ouvert depuis le dossier réseau' { if (-not $app) { return (Note 'NON ESSAYÉ' 'dossier réseau non indiqué') }; Ouvrir-A-Blanc (Join-Path $app 'index.html') } 'Ouvrir Tessera à la main et noter le message affiché ; règle du navigateur ou antivirus possible.' 'B01'
Essai 'F04' 'Tessera ouvert depuis ce poste' { $a = $(if ($aLocal) { Join-Path $local 'index.html' } else { Join-Path $script:temp 'copie\app\index.html' }); if (-not (Test-Path -LiteralPath $a)) { return (Note 'NON ESSAYÉ' 'pas de copie sur ce poste') }; Ouvrir-A-Blanc $a } 'Ouvrir Tessera à la main et noter le message affiché ; règle du navigateur ou antivirus possible.'

# ------------------------------------------------------------------ G. Sauvegarde du DPI : forme seulement
Famille 'G. Sauvegarde du DPI (forme des fichiers, aucun nom ni contenu)'
$dossiersDpi = @(); if ($DossierDpi) { $dossiersDpi = @($DossierDpi) } elseif ($communs -and $communs.dpi.sources) { $dossiersDpi = @($communs.dpi.sources | Where-Object { "$($_.poste)" -eq $env:COMPUTERNAME } | ForEach-Object { "$($_.dossier)" }) }
if (-not $dossiersDpi.Count -and -not $SansQuestion) { $x = "$(Read-Host 'Dossier où le DPI dépose sa sauvegarde sur ce poste, ou Entrée s''il n''y en a pas')".Trim('" '); if ($x) { $dossiersDpi = @($x) } }
function Forme([string]$nom) { return ([regex]::Replace(($nom -replace '\p{L}+', 'A'), '\d+', { param($m) '9' * [math]::Min($m.Value.Length, 14) })) }
$k = 0
foreach ($dpiIci in $dossiersDpi) {
  $k++
  Essai ('G0' + $k) 'Structure de la sauvegarde' {
    Exiger (Test-Path -LiteralPath $dpiIci) 'dossier introuvable'; $f = @(Get-ChildItem -LiteralPath $dpiIci -Recurse -File -Force -ErrorAction SilentlyContinue | Select-Object -First 20000); if (-not $f.Count) { return (Note 'ATTENTION' 'dossier vide' 'Aucune sauvegarde reçue, ou droit de lecture absent.') }
    $ext = ($f | Group-Object { "$($_.Extension)".ToLower() } | Sort-Object Count -Descending | Select-Object -First 12 | ForEach-Object { "$(if ($_.Name) { $_.Name } else { 'sans extension' }) : $($_.Count), $((Arrondi (($_.Group | Measure-Object Length -Sum).Sum / 1MB) 1)) Mo" }) -join ' ; '
    $niveaux = ($f | Group-Object { ($_.FullName.Substring($dpiIci.TrimEnd('\').Length).TrimStart('\') -split '\\').Count - 1 } | Sort-Object Name | ForEach-Object { "$($_.Count) à $($_.Name) sous-dossier(s)" }) -join ', '
    $formes = ($f | Group-Object { $n = $_.FullName.Substring($dpiIci.TrimEnd('\').Length).TrimStart('\'); $e = "$($_.Extension)"; (Forme $n.Substring(0, $n.Length - $e.Length)) + $e.ToLower() } | Sort-Object Count -Descending | Select-Object -First 15 | ForEach-Object { "$($_.Count) × $($_.Name)" }) -join "`r`n    "
    $r = $f | Sort-Object LastWriteTime; $illisibles = 0; foreach ($y in ($f | Select-Object -First 5)) { if ($LIMITE) { break }; try { $s = [System.IO.File]::Open($y.FullName, 'Open', 'Read', 'ReadWrite'); $s.Close() } catch { $illisibles++ } }
    $t = "$($f.Count) fichiers ; $ext`r`n    $niveaux ; du $($r[0].LastWriteTime.ToString('dd/MM/yyyy HH:mm')) au $($r[-1].LastWriteTime.ToString('dd/MM/yyyy HH:mm')) ; plus gros : $((Arrondi (($f | Measure-Object Length -Maximum).Maximum / 1MB) 1)) Mo`r`n    Formes (A : lettres, 9 : chiffres) :`r`n    $formes"
    if ($illisibles) { Note 'ÉCHEC' ("$illisibles fichier(s) sur 5 refusés à la lecture ; " + $t) 'Le gardien ne pourra pas les copier : droit de lecture à donner.' } elseif (((Get-Date) - $r[-1].LastWriteTime).TotalHours -gt 36) { Note 'ATTENTION' $t 'Aucun fichier de moins de 36 heures.' } else { $t }
  }
}
if (-not $k) { Essai 'G01' 'Structure de la sauvegarde' { Note 'NON ESSAYÉ' 'aucun dossier indiqué' } }

# ------------------------------------------------------------------ Fin : ménage et rapport
Famille 'Z. Ménage'
Essai 'Z01' 'Fichiers d''essai effacés' { $r = Effacer-Essais; if ($r) { Note 'ATTENTION' "$r dossier(s) « essai-tessera-… » encore en place" 'Les effacer à la main : ils ne contiennent que des fichiers fictifs.' } else { 'tous' } }
function Ligne($x) { return ('[' + $x.etat + '] ' + $x.code + ' ' + $x.titre + $(if ($x.detail) { ' | ' + $x.detail } else { '' }) + $(if ($x.conseil -and $x.etat -ne 'OK') { ' | ' + $x.conseil } else { '' }) + ' (' + $x.duree + ')') }
$n = @{}; foreach ($e in @('OK', 'ATTENTION', 'ÉCHEC', 'INFO', 'NON ESSAYÉ')) { $n[$e] = @($script:lignes | Where-Object { $_.etat -eq $e }).Count }
$r = @('Tessera Santé : essais d''un poste', "Script $VERSION, Tessera $(if ($app) { Version-App $app }), $(Get-Date -Format 'dd/MM/yyyy HH:mm'), durée $(Duree $debutTotal)", "$($n['OK']) réussi(s), $($n['ATTENTION']) à surveiller, $($n['ÉCHEC']) échec(s), $($n['NON ESSAYÉ']) non essayé(s)", 'Sans nom de patient, d''agent, de poste ni de serveur. Relisez avant d''envoyer.', '')
$ko = @($script:lignes | Where-Object { $_.etat -eq 'ÉCHEC' }) + @($script:lignes | Where-Object { $_.etat -eq 'ATTENTION' })
$r += $(if ($ko.Count) { 'À REGARDER D''ABORD' } else { 'AUCUN ÉCHEC' }); foreach ($x in $ko) { $r += (Ligne $x) }
$r += @('', 'DÉTAIL'); $f = ''; foreach ($x in $script:lignes) { if ($x.famille -ne $f) { $f = $x.famille; $r += @('', $f) }; $r += (Ligne $x) }
$r += @('', 'À ESSAYER À LA MAIN', '1. Ouvrir Tessera par le raccourci du bureau et choisir le dossier des données : une seule demande d''autorisation ?', '2. Paramètres, « Options pour les développeurs » : lancer les essais de Tessera, en cochant le dossier des données.', '3. Une saisie fictive faite ici apparaît-elle sur un autre poste, et l''inverse ?', '4. Fermer puis rouvrir la session Windows : le gardien s''ouvre-t-il seul ?', '5. Débrancher le réseau : Tessera s''ouvre-t-il encore depuis le raccourci ?')
$nom = 'essais-poste-' + (Get-Date -Format 'yyyyMMdd-HHmm') + '.txt'; $sortie = ''
foreach ($d in @($Rapport, (Dossier-Windows 'Desktop'), $env:TEMP)) { if (-not $d) { continue }; try { $sortie = Join-Path $d $nom; Set-Content -LiteralPath $sortie -Value $r -Encoding UTF8; break } catch { $sortie = '' } }
Write-Host ''; Write-Host "$($n['OK']) réussi(s), $($n['ATTENTION']) à surveiller, $($n['ÉCHEC']) échec(s), $($n['NON ESSAYÉ']) non essayé(s)."
if ($sortie) { Write-Host ('Rapport : ' + $sortie); Write-Host 'Relisez-le avant de l''envoyer.'; if (-not $SansQuestion) { try { Start-Process notepad.exe -ArgumentList ('"' + $sortie + '"') } catch { } } } else { Write-Host 'Rapport impossible à écrire : copiez le texte ci-dessous.'; $r | ForEach-Object { Write-Host $_ } }
if ($n['ÉCHEC']) { exit 2 }
if ($n['ATTENTION']) { exit 3 }
exit 0
