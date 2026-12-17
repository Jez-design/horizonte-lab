@echo off
setlocal
title HORIZONTE LAB - Servidor Cientifico (Windows Ryzen / GPU)
cd /d "%~dp0"

echo ============================================================
echo   HORIZONTE LAB - Laboratorio de Astrofisica Relativista
echo   Motor Hibrido: WebGL2 3D + Python + C11 FP64 + FFmpeg
echo ============================================================
echo.

where python >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] No se encontro Python 3 en PATH.
  echo Instalalo facilmente con: winget install Python.Python.3.12
  pause
  exit /b 1
)

where ffmpeg >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [AVISO] FFmpeg no esta instalado (solo necesario para exportar videos MP4/4K).
  echo         Para instalarlo: winget install Gyan.FFmpeg
  echo.
)

where clang >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  where gcc >nul 2>nul
  if %ERRORLEVEL% NEQ 0 (
    echo [AVISO] Compilador C (clang/gcc) no detectado (necesario para Estudio 4K).
    echo         Para instalar LLVM Clang: winget install LLVM.LLVM
    echo.
  )
)

echo Iniciando servidor cientifico en http://localhost:8765 ...
echo Consejo GPU Windows: en Observatorio 3D selecciona Calidad "Cine 2x" para exprimir tu GPU dedicada.
start "" http://localhost:8765
python engine\server.py
pause
