@echo off
setlocal
cd /d "%~dp0"
where npm >nul 2>&1
if errorlevel 1 (
  echo Node.js and npm are required. Install Node.js, then run this file again.
  pause
  exit /b 1
)
echo Installing project dependencies...
call npm install
if errorlevel 1 (
  echo Installation failed. See the message above.
  pause
  exit /b 1
)
echo.
echo When Wrangler is ready, open http://localhost:8787 in your browser.
echo Keep this window open while testing. Press Ctrl+C to stop.
call npx wrangler dev --local --port 8787
pause
