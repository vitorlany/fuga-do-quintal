@echo off
rem PROTOTYPE - NOT FOR PRODUCTION
rem Question: Jogar um perigo no rival e divertido? A tela dividida e legivel? 3 voltas tem a duracao certa?
rem Date: 2026-12-30
setlocal
chcp 65001 >nul
title Fuga do quintal
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto play
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" goto play
echo.
echo   O jogo precisa do Node.js, que não foi encontrado neste computador.
echo.
echo   1. Abra o site nodejs.org e instale a versão LTS.
echo   2. Depois, clique duas vezes em jogar.bat de novo.
echo.
pause
exit /b 1

:play
"%NODE%" "%~dp0server.js" --abrir %*
echo.
echo   O servidor do jogo parou. Pode fechar esta janela.
echo.
pause
