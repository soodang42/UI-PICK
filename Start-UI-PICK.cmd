@echo off
setlocal
cd /d "%~dp0"
if not exist ".local\day3env\Scripts\python.exe" (
  echo UI PICK - Follow docs\day3.md to set up Python once.
  echo You can also open demo\UI-PICK.html offline.
  pause
  exit /b 1
)
".local\day3env\Scripts\python.exe" -B -m server --open
if errorlevel 1 pause
