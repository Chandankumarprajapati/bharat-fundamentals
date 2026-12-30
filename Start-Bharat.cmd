@echo off
setlocal
pushd "%~dp0" || exit /b 1
echo Bharat Fundamentals - private local dashboard
echo Python 3.10 or newer is required. Never share your Analytics Token.
where py >nul 2>nul
if not errorlevel 1 (
  py -3 -c "import sys; sys.exit(not sys.version_info >= (3,10))" >nul 2>nul
  if not errorlevel 1 goto use_py
)
where python >nul 2>nul
if not errorlevel 1 (
  python -c "import sys; sys.exit(not sys.version_info >= (3,10))" >nul 2>nul
  if not errorlevel 1 goto use_python
)
echo Install Python 3.10 or newer from https://www.python.org/downloads/
goto failed
:use_py
py -3 -m tools.market_server --open-browser %*
goto done
:use_python
python -m tools.market_server --open-browser %*
goto done
:failed
popd
pause
exit /b 1
:done
set "RESULT=%ERRORLEVEL%"
popd
if not "%RESULT%"=="0" pause
exit /b %RESULT%
