@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  if exist "%LocalAppData%\Programs\Python\Python311\python.exe" (
    "%LocalAppData%\Programs\Python\Python311\python.exe" -m venv .venv
  ) else (
    py -3.11 -m venv .venv
  )
  if errorlevel 1 goto failed
)
set "PY=.venv\Scripts\python.exe"
if not exist ".venv\seatsync.ready" (
  "%PY%" -m pip install --upgrade pip
  if errorlevel 1 goto failed
  "%PY%" -m pip install -r requirements.txt
  if errorlevel 1 goto failed
  type nul > .venv\seatsync.ready
)
"%PY%" scripts\setup.py || goto failed
"%PY%" -m alembic upgrade head || goto failed
if not exist "web\dist\index.html" (
  pushd web
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto failed
  call npm.cmd run build
  if errorlevel 1 goto failed
  popd
)
echo Open http://127.0.0.1:8090 in your browser. Press Ctrl+C to stop.
"%PY%" -m app.serve
if errorlevel 1 goto failed
exit /b 0
:failed
echo SeatSync could not start. Check the message above and install Python 3.11 and Node.js 24.
pause
exit /b 1
