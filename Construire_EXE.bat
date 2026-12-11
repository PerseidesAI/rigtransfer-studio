@echo off
REM Necessite Node.js (https://nodejs.org). Produit release\RigTransferStudio-win32-x64\RigTransferStudio.exe
call npm install
if errorlevel 1 goto err
node build.js
if errorlevel 1 goto err
call npx electron-packager . RigTransferStudio --platform=win32 --arch=x64 --out=release --overwrite --asar --ignore="^/(src|release|tests|node_modules|README\.md)"
if errorlevel 1 goto err
echo.
echo TERMINE : release\RigTransferStudio-win32-x64\RigTransferStudio.exe
pause
exit /b 0
:err
echo ERREUR
pause
