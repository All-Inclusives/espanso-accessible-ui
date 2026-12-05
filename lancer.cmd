@echo off
REM Mes raccourcis - lance l'interface avec un petit serveur local,
REM seul moyen d'ecrire directement dans le dossier espanso.
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serveur.ps1" %*
if errorlevel 1 pause
