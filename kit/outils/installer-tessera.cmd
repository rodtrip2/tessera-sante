@echo off
rem SPDX-License-Identifier: EUPL-1.2
rem Tessera Sante : installation du dossier reseau en un double-clic (24 decembre 2026).
rem A poser seul dans le dossier « Tessera » du reseau : il telecharge et controle Tessera dans « app », ajoute les
rem outils, cree le dossier « data », indique qui peut modifier ces dossiers, puis fige « data » des que les donnees y
rem ont ete creees (relancer ce fichier apres la creation). Il sert ensuite a chaque mise a jour.
rem A lancer avec le compte de mise a jour. Mode d'emploi : kit/03-guide-installation.md, § 3 bis.
rem Parametres facultatifs : les memes que mettre-a-jour-tessera.cmd, par exemple -Proxy http://proxy:8080 ou
rem -Archive "C:\...\tessera.zip" si le telechargement est bloque.
chcp 65001 >nul
setlocal
set "ADRESSE=https://tessera-sante.github.io/tessera-sante/kit/outils/"
set "SCRIPT=%~dp0mettre-a-jour-outil.ps1"
echo.
echo === Tessera Santé : installation du dossier réseau, téléchargement du script ===
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }; $b='%ADRESSE%'; $r='%~dp0'; $t=Join-Path ([IO.Path]::GetTempPath()) ('tessera-amorce-' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory -Path $t | Out-Null; try { Invoke-WebRequest -UseBasicParsing -Uri ($b + 'EMPREINTES-OUTILS.txt') -OutFile (Join-Path $t 'liste.txt'); Invoke-WebRequest -UseBasicParsing -Uri ($b + 'mettre-a-jour-outil.ps1') -OutFile (Join-Path $t 'script.ps1'); $l = @(Get-Content -LiteralPath (Join-Path $t 'liste.txt') | Where-Object { $_ -match '^[0-9A-Fa-f]{64}\s+mettre-a-jour-outil\.ps1$' }); if ($l.Count -ne 1) { throw 'script absent de la liste des empreintes' }; $h = ($l[0] -split '\s+')[0].ToUpperInvariant(); if ((Get-FileHash -LiteralPath (Join-Path $t 'script.ps1') -Algorithm SHA256).Hash -ne $h) { throw 'empreinte differente' }; Copy-Item -LiteralPath (Join-Path $t 'script.ps1') -Destination (Join-Path $r 'mettre-a-jour-outil.ps1') -Force; Write-Host 'Script telecharge et controle.'; exit 0 } catch { Write-Host ('Telechargement du script impossible : ' + $_.Exception.Message); exit 1 } finally { Remove-Item -LiteralPath $t -Recurse -Force -ErrorAction SilentlyContinue }"
if errorlevel 1 (
  if exist "%SCRIPT%" (
    echo Le script déjà présent dans ce dossier est utilisé.
  ) else (
    echo Impossible de continuer sans le script : vérifier l'accès à Internet ou au proxy, ou déposer
    echo mettre-a-jour-outil.ps1 à côté de ce fichier ^(kit/outils^).
    goto fin
  )
)
echo.
echo === Tessera Santé : vérification de la nouvelle version (rien n'est remplacé) ===
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Installer -Lanceur installer-tessera.cmd -Simulation %*
if errorlevel 1 (
  echo.
  echo Vérification refusée ou impossible : la version en place n'a pas été modifiée.
  goto fin
)
echo.
choice /C ON /M "Installer cette version maintenant"
if errorlevel 2 (
  echo Rien n'a été modifié.
  goto fin
)
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" -Installer -Lanceur installer-tessera.cmd -SansConfirmation %*
if errorlevel 1 (
  echo.
  echo L'installation ou la mise à jour n'a pas été faite : la version en place reste utilisée.
) else (
  echo.
  echo Terminé. Si Tessera était déjà utilisé, les agents rechargent la page ^(F5^).
)
:fin
echo.
pause
rem Nouvelle version de ce fichier déposée par le script : elle le remplace en dernier (bloc lu en entier avant la copie)
if exist "%~dp0installer-tessera.cmd.nouveau" (move /y "%~dp0installer-tessera.cmd.nouveau" "%~f0" >nul & goto :eof)
