@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.5 or newer is required. Please install it from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
echo.
echo Starting Kexiaobao PWA at http://localhost:4173 ...
echo Your browser will open in a moment. Press Ctrl+C here to stop the server.
echo Other computers on the SAME Wi-Fi can open the LAN URL printed below to log in.
echo If Windows Firewall asks, allow Node.js on Private networks.
echo.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:4173'"
node server.js
if errorlevel 1 pause
