@echo off
rem ================================================================
rem  Tomy, Ayudante de Santa - abre el juego listo para jugar:
rem  pantalla completa, con sonido y voz desde el primer momento.
rem  Para cerrar el juego: Alt + F4
rem ================================================================
set "JUEGO=%~dp0index.html"
set "PERFIL=%LOCALAPPDATA%\TomyAyudanteDeSanta"

set "NAVEGADOR=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%NAVEGADOR%" set "NAVEGADOR=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%NAVEGADOR%" set "NAVEGADOR=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not exist "%NAVEGADOR%" set "NAVEGADOR=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%NAVEGADOR%" set "NAVEGADOR=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

start "" "%NAVEGADOR%" --kiosk --user-data-dir="%PERFIL%" --autoplay-policy=no-user-gesture-required --no-first-run --no-default-browser-check --disable-features=Translate "%JUEGO%"
