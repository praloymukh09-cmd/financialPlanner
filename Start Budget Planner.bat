@echo off
title Budget Planner
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo First run: setting things up...
  call setup.bat || exit /b 1
)
".venv\Scripts\python.exe" backend\run.py
if errorlevel 1 pause
