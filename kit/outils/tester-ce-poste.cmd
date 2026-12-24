@echo off
rem SPDX-License-Identifier: EUPL-1.2
rem Tessera Sante : essais de ce poste en un double-clic (24 decembre 2026), depuis le dossier reseau de Tessera.
rem Rien n'est installe ni modifie. Un rapport sans aucun nom est cree sur le bureau.
chcp 65001 >nul
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tester-poste.ps1"
if %errorlevel% EQU 1 echo Le script n'a pas pu demarrer : photographiez ce message et envoyez-le.
echo.
pause
