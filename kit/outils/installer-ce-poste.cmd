@echo off
rem SPDX-License-Identifier: EUPL-1.2
rem Tessera Sante : installation sur ce poste en un double-clic (24 decembre 2026), depuis le dossier reseau de Tessera.
rem Mode d'emploi : kit/10-travail-hors-reseau.md. Deploiement sans question : installer-poste.ps1 -Installer
rem -Administrateur -SansQuestion [-CopieDonnees] [-GroupeAgents DOMAINE\groupe].
chcp 65001 >nul
setlocal
echo.
echo === Tessera Santé : installation sur ce poste ===
echo.
echo   1. Sans administrateur
echo   2. Avec un administrateur du poste ^(plus sûr ; convertit une installation existante^)
echo   3. Retirer Tessera de ce poste ^(les données sont laissées en place^)
echo   4. Annuler
echo.
choice /C 1234 /N /M "Votre choix (1, 2, 3 ou 4) : "
if errorlevel 4 goto fin
if errorlevel 3 (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer-poste.ps1" -Retirer
  goto fin
)
if errorlevel 2 (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer-poste.ps1" -Installer -Administrateur
  goto fin
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer-poste.ps1" -Installer
:fin
echo.
pause
