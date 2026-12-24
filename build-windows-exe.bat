@echo off
setlocal
title HBL ScereenRecorder - Windows EXE Builder

echo ========================================================
echo   Building HBL ScereenRecorder Windows Installer (.exe)
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Please install Node.js 20+ from https://nodejs.org
  pause
  exit /b 1
)

echo [1/3] Installing app dependencies...
call npm install
if errorlevel 1 goto :fail

echo [2/3] Installing Electron packager (one-time)...
call npm install --no-save electron electron-builder
if errorlevel 1 goto :fail

echo [3/3] Building production app and packaging Windows .exe...
call npm run dist:win
if errorlevel 1 goto :fail

echo.
echo ========================================================
echo   SUCCESS! Your .exe files are ready in the "release" folder:
echo     - HBL ScereenRecorder Setup 1.0.0.exe
echo     - HBL ScereenRecorder Portable 1.0.0.exe
echo ========================================================
if exist release explorer release
pause
exit /b 0

:fail
echo.
echo [ERROR] Build failed. Check the messages above.
pause
exit /b 1
