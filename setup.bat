@echo off
title Budget Planner - one-time setup
cd /d "%~dp0"
echo.
echo  Setting up Budget Planner...
echo.
where py >nul 2>nul
if %errorlevel%==0 (set PY=py -3) else (set PY=python)
%PY% --version >nul 2>nul
if errorlevel 1 (
  echo  Python was not found.
  echo  Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH",
  echo  then run this file again.
  echo.
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  echo  Creating a private Python environment...
  %PY% -m venv .venv || goto :fail
)
echo  Installing what the app needs (this takes a minute the first time)...
".venv\Scripts\python.exe" -m pip install --quiet --upgrade pip
".venv\Scripts\python.exe" -m pip install --quiet -r requirements.txt || goto :fail

echo  Adding a "Budget Planner" shortcut to your desktop...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Budget Planner.lnk');" ^
  "$s.TargetPath='%~dp0Start Budget Planner.bat'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7;" ^
  "$s.IconLocation='%SystemRoot%\System32\imageres.dll,109'; $s.Save()" >nul 2>nul

echo.
echo  All done! Double-click "Budget Planner" on your desktop
echo  (or "Start Budget Planner.bat" in this folder) to open the app.
echo.
pause
exit /b 0

:fail
echo.
echo  Setup did not finish. Check your internet connection and try again.
pause
exit /b 1
