@echo off
setlocal
cd /d "%~dp0"
title Meselo

rem --- Python keresese (py launcher, majd python) ---
set "PY="
where py >nul 2>nul && py -3 -c "import sys" >nul 2>nul && set "PY=py -3"
if not defined PY (
  python -c "import sys" >nul 2>nul && set "PY=python"
)

if not defined PY (
  echo.
  echo   [!] Nem talalom a Pythont, ez kell a Meselo futtatasahoz.
  echo.
  echo       Telepites:  winget install -e --id Python.Python.3.12
  echo       vagy:       https://www.python.org/downloads/
  echo                   ^(telepiteskor pipald be: "Add python.exe to PATH"^)
  echo.
  choice /c IN /m "  Telepitsem most automatikusan (winget)? I = igen, N = nem"
  if errorlevel 2 exit /b 1
  winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements
  echo.
  echo   Kesz. Zard be ezt az ablakot, es inditsd ujra a start.bat-ot.
  pause
  exit /b 0
)

%PY% server.py %*
if errorlevel 1 pause
