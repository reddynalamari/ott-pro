@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if errorlevel 1 (
  set "PY=python"
) else (
  set "PY=py -3"
)
%PY% tools\config.py || goto :failure
%PY% tools\windows.py || goto :failure
%PY% tools\android.py || goto :failure
%PY% tools\checksums.py || goto :failure
echo OTT-Pro.exe and both APKs are ready.
exit /b 0
:failure
echo See README.md for the required compilers.
exit /b 1

