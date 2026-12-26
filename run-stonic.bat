@echo off
title Stonic AI Desktop Agent (Reborn)
cd /d "%~dp0"
echo ==================================================
echo   Starting Stonic AI Desktop Agent
echo ==================================================

if exist "bin\electron\electron.exe" (
  echo Launching via native Electron...
  start "" "bin\electron\electron.exe" .
) else (
  echo Launching server and standalone App window...
  start /B node scripts\serve-ui.cjs
  timeout /t 2 /nobreak >nul
  node scripts\start-app.cjs
)
